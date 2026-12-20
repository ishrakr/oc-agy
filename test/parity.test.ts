import { afterEach, describe, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { Effect } from "effect"
import {
  FALLBACK_MODELS,
  UnavailableModelError,
  buildModelCatalog,
  isLegacyAcpModel,
  resolveAcpModelTarget,
} from "../src/acp-client.js"
import { buildThinAcpPromptBlocks, MAX_TEXT_ATTACHMENT_BYTES } from "../src/history-sanitizer.js"
import {
  buildKeptConversation,
  historyDiverged,
  isDeliveredTurns,
  readTurnHistory,
  recordDelivery,
} from "../src/rewind-guard.js"
import { CompactionRequests } from "../src/compaction.js"
import { Delegation, delegationGuard } from "../src/delegation.js"
import {
  ANTIGRAVITY_WARNING_METADATA_KEY,
  REWIND_NOTICE,
  SessionBridgeManager,
  antigravitySecurityWarning,
  resetSharedCatalogForTests,
} from "../src/session-bridge.js"

const tmpRoots: string[] = []
function tmpDir(): string {
  const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), "agy-parity-"))
  tmpRoots.push(dir)
  return dir
}

afterEach(() => {
  resetSharedCatalogForTests()
  for (const dir of tmpRoots.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

function makeCtx(assertImpl?: (input: any) => Effect.Effect<void, any>) {
  const store = new Map<string, unknown>()
  const asserts: any[] = []
  const ctx = {
    location: { directory: "/tmp/acp-test-dir" },
    storage: {
      get: (k: string) => Effect.succeed(store.get(k)),
      set: (k: string, v: unknown) => Effect.sync(() => void store.set(k, v)),
      remove: (k: string) => Effect.sync(() => void store.delete(k)),
    },
    session: {
      get: () => Effect.succeed({ location: { directory: "/tmp/acp-test-dir" } }),
      update: () => Effect.void,
    },
    permission: {
      assert: (input: any) => {
        asserts.push(input)
        return assertImpl ? assertImpl(input) : Effect.void
      },
    },
  } as any
  return { ctx, store, asserts }
}

async function readAllParts(stream: ReadableStream<any>) {
  const reader = stream.getReader()
  const parts: any[] = []
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value)
  }
  return parts
}

function textOf(parts: any[]): string {
  return parts.filter((p) => p.type === "text-delta").map((p) => p.delta).join("")
}

interface FakeProc {
  readonly prompts: Array<{ sessionId: string; blocks: any[] }>
  readonly closed: string[]
  readonly extraDirs: readonly string[]
  readonly models: string[]
}

function makeBridge(options: {
  readonly ctx: any
  readonly attachmentsDir?: string
  readonly onPrompt?: (proc: any, sessionId: string, blocks: any[]) => Promise<any> | any
  readonly setModel?: (id: string) => Promise<void>
}) {
  const procs: FakeProc[] = []
  let sessionSeq = 0
  const bridge = new SessionBridgeManager(options.ctx, "/tmp/acp-test-dir", {
    attachmentsDir: options.attachmentsDir ?? tmpDir(),
    createProc: (procOpts) => {
      const state: FakeProc = { prompts: [], closed: [], extraDirs: procOpts.extraDirs ?? [], models: [] }
      procs.push(state)
      const proc: any = {
        isClosed: false,
        options: procOpts,
        initialize: async () => ({}),
        authenticate: async () => ({}),
        newSession: async () => ({ sessionId: `acp-${++sessionSeq}` }),
        resumeSession: async (p: any) => ({ sessionId: p.sessionId }),
        setModel: async (_sid: string, id: string) => {
          state.models.push(id)
          if (options.setModel) await options.setModel(id)
        },
        setMode: async () => {},
        setConfigOption: async () => {
          if (options.setModel) throw new Error("rejected")
        },
        closeSession: async (sid: string) => void state.closed.push(sid),
        notifyCancel: () => {},
        cancel: async () => {},
        dispose: async () => {
          proc.isClosed = true
        },
        killImmediate: () => {},
        prompt: async (sessionId: string, blocks: any[]) => {
          state.prompts.push({ sessionId, blocks })
          if (options.onPrompt) return options.onPrompt(proc, sessionId, blocks)
          return { stopReason: "end_turn" }
        },
      }
      return proc
    },
  })
  return { bridge, procs }
}

async function turn(bridge: SessionBridgeManager, sid: string, prompt: any[], model = "gemini-4-neon", variant = "") {
  const lm = bridge.createLanguageModel(model)
  const res = await lm.doStream({
    prompt,
    headers: { "x-opencode-session-id": sid, "x-opencode-request-kind": "primary", "x-opencode-variant": variant },
  } as any)
  return readAllParts(res.stream)
}

const user = (text: string, extra: any[] = []) => ({ role: "user", content: [{ type: "text", text }, ...extra] })
const assistant = (text: string) => ({
  role: "assistant",
  content: [{ type: "text", text, providerOptions: { "antigravity-acp": { acp: true } } }],
})

describe("OpenCode subagents", () => {
  const task = { agent: "general", description: "Check routing", prompt: "Review routes", model: "fs-cortex/gpt-sol-latest#max" }

  test("a split request dispatches host tools and receives only matching receipts once", async () => {
    const { bridge, procs } = makeBridge({ ctx: makeCtx().ctx, onPrompt(proc, sid, blocks) {
      const prefix = blocks[0].text.match(/OC_DELEGATE_[a-f0-9]+:/)[0]
      const chunks = blocks.at(-1).text === "delegate" ? [prefix.slice(0, 4), prefix.slice(4), JSON.stringify([task, { ...task, agent: "explore" }])] : ["Received"]
      for (const text of chunks) proc.options.onUpdate(sid, { sessionUpdate: "agent_message_chunk", content: { type: "text", text } })
      return { stopReason: "end_turn" }
    } })
    const sid = "ses_delegate"
    bridge.updateContextSnapshot(sid, { agent: "build", hasQuestionTool: true, hasSubagentTool: true })
    const parts = await turn(bridge, sid, [user("delegate")])
    const calls = parts.filter(p => p.type === "tool-call")
    expect(calls).toHaveLength(2)
    expect(calls[0]).toMatchObject({ toolName: "subagent", providerExecuted: false, input: JSON.stringify(task) })
    expect(textOf(parts)).toBe("")
    expect(parts.at(-1).finishReason.unified).toBe("tool-calls")
    const result = (id: string, value: string) => ({ type: "tool-result", toolName: "subagent", toolCallId: id, output: { type: "text", value } })
    const history = [user("delegate"), assistant("task"), { role: "tool", content: [result("other", "unrelated"), result(calls[0].toolCallId, "ses_worker"), result(calls[1].toolCallId, "ses_second")] }]
    expect(textOf(await turn(bridge, sid, history))).toBe("Received")
    const receipt = procs[0].prompts[1].blocks.at(-1).text
    expect(receipt).toContain("ses_worker")
    expect(receipt).toContain("ses_second")
    expect(receipt).not.toContain("unrelated")
    await turn(bridge, sid, history)
    expect(procs[0].prompts).toHaveLength(2)
    await bridge.disposeAll()
  })

  test("prose, stale prefixes and malformed batches cannot launch tools", () => {
    const d = new Delegation()
    const quoted = `example ${d.prefix}${JSON.stringify([task])}`
    expect(d.consume(quoted)).toBe(quoted)
    expect(d.requests()).toBeUndefined()
    for (const value of [[task, task, task, task], [{ ...task, agent: "build" }], [{ ...task, sessionID: "invalid" }], [{ ...task, extra: true }], [null]]) {
      const next = new Delegation()
      next.consume(next.prefix + JSON.stringify(value))
      expect(next.requests()).toEqual([])
    }
    const fresh = new Delegation()
    expect(fresh.consume(d.prefix + "[]")).toBe(d.prefix + "[]")
  })

  test("the private guard denies internal launches and refuses modified hooks", () => {
    const root = tmpDir()
    const file = path.join(delegationGuard(root), ".agents", "hooks.json")
    const policy = JSON.parse(fs.readFileSync(file, "utf8"))["opencode-delegation"].PreToolUse[0]
    expect(new RegExp(policy.matcher).test("invoke_subagent")).toBe(true)
    expect(new RegExp(policy.matcher).test("run_command")).toBe(false)
    expect(policy.hooks[0].command).toContain('"decision":"deny"')
    fs.writeFileSync(file, "{}")
    expect(() => delegationGuard(root)).toThrow("Invalid OpenCode delegation guard")
  })

  test("no internal fallback when OpenCode withholds delegation", async () => {
    const { bridge } = makeBridge({ ctx: makeCtx().ctx, onPrompt(proc, sid, blocks) {
      expect(blocks[0].text).not.toContain("OC_DELEGATE_")
      proc.options.onUpdate(sid, { sessionUpdate: "tool_call", name: "invoke_subagent", toolCallId: "forbidden" })
      return { stopReason: "end_turn" }
    } })
    bridge.updateContextSnapshot("ses_deny", { agent: "plan", hasQuestionTool: true, hasSubagentTool: false })
    const parts = await turn(bridge, "ses_deny", [user("delegate")])
    expect(parts.some(p => p.type === "tool-call")).toBe(false)
    expect(parts.at(-1).finishReason.raw).toBe("internal_delegation")
    await bridge.disposeAll()
  })
})

describe("attachments (T3 Code parity)", () => {
  const pdfBytes = Buffer.from("%PDF-1.4\n% a small test document for the attachment path\n%%EOF\n")

  test("embeds text files, links stored PDFs, inlines images and names audio", () => {
    const stored: any[] = []
    const blocks = buildThinAcpPromptBlocks(
      [
        user("read these", [
          { type: "file", mediaType: "text/markdown", filename: "notes.md", data: Buffer.from("# hi") },
          { type: "file", mediaType: "application/pdf", filename: "../doc.pdf", data: pdfBytes.toString("base64") },
          { type: "file", mediaType: "image/png", filename: "a.png", data: new Uint8Array([1, 2, 3]) },
          { type: "file", mediaType: "audio/mpeg", filename: "a.mp3", data: new Uint8Array([1]) },
        ]),
      ] as any,
      {
        storeAttachment: (file) => {
          stored.push(file)
          return "file:///store/doc.pdf"
        },
      },
    )
    expect(blocks[0]).toEqual({ type: "text", text: "read these" })
    expect(blocks[1]).toEqual({
      type: "resource",
      resource: { uri: "attachment:///notes.md", mimeType: "text/markdown", text: "# hi" },
    })
    expect(blocks[2]).toEqual({ type: "resource_link", uri: "file:///store/doc.pdf", name: "doc.pdf", mimeType: "application/pdf" })
    expect(Buffer.from(stored[0].bytes).equals(pdfBytes)).toBe(true)
    expect(blocks[3]).toMatchObject({ type: "image", mimeType: "image/png" })
    expect(blocks[4]).toEqual({ type: "text", text: "[Attached file: a.mp3 (audio/mpeg): Antigravity does not accept audio]" })
  })

  test("names oversized, binary and unstorable files instead of sending them", () => {
    const blocks = buildThinAcpPromptBlocks([
      user("x", [
        { type: "file", mediaType: "text/plain", filename: "big.txt", data: new Uint8Array(MAX_TEXT_ATTACHMENT_BYTES + 1).fill(65) },
        { type: "file", mediaType: "text/plain", filename: "bin.txt", data: new Uint8Array([104, 0, 105]) },
        { type: "file", mediaType: "application/pdf", filename: "doc.pdf", data: new Uint8Array([1]) },
      ]),
    ] as any)
    expect(blocks.slice(1).map((b: any) => b.text)).toEqual([
      "[Attached file: big.txt (text/plain): larger than 1 MiB]",
      "[Attached file: bin.txt (text/plain): not a text file]",
      "[Attached file: doc.pdf (application/pdf): could not be stored for Antigravity]",
    ])
  })

  test("the bridge stores PDFs in a per-session folder agy may read, removed on reset", async () => {
    const { ctx } = makeCtx()
    const root = tmpDir()
    const { bridge, procs } = makeBridge({ ctx, attachmentsDir: root })
    try {
      await turn(bridge, "ses_pdf", [
        user("summarize", [{ type: "file", mediaType: "application/pdf", filename: "r.pdf", data: pdfBytes }]),
      ])
      expect(procs[0].extraDirs).toEqual([path.join(root, "ses_pdf")])
      const link = procs[0].prompts[0].blocks.find((b: any) => b.type === "resource_link")
      const file = fileURLToPath(link.uri)
      expect(path.dirname(file)).toBe(path.join(root, "ses_pdf"))
      expect(fs.readFileSync(file).equals(pdfBytes)).toBe(true)
      if (process.platform !== "win32") expect(fs.statSync(file).mode & 0o777).toBe(0o600)
      await bridge.resetSession("ses_pdf")
      expect(fs.existsSync(path.join(root, "ses_pdf"))).toBe(false)
    } finally {
      await bridge.disposeAll()
    }
  })

  test("a first PDF after a text turn resumes in a scoped process; cold deletion removes its data", async () => {
    const { ctx, store } = makeCtx()
    const root = tmpDir()
    const { bridge, procs } = makeBridge({ ctx, attachmentsDir: root })
    const first = user("hello")
    await turn(bridge, "ses_pdf2", [first])
    await turn(bridge, "ses_pdf2", [first, assistant("hi"), user("read", [
      { type: "file", mediaType: "application/pdf", filename: "r.pdf", data: pdfBytes },
    ])])
    expect(procs[0].extraDirs).toEqual([])
    expect(procs[1].extraDirs).toEqual([path.join(root, "ses_pdf2")])
    expect(procs[1].prompts[0].sessionId).toBe(procs[0].prompts[0].sessionId)
    await bridge.disposeAll()
    const cold = makeBridge({ ctx, attachmentsDir: root })
    await cold.bridge.deleteSession("ses_pdf2")
    expect(fs.existsSync(path.join(root, "ses_pdf2"))).toBe(false)
    expect(store.has("antigravity-acp:session:ses_pdf2")).toBe(false)
    expect(cold.procs).toHaveLength(0)
    await cold.bridge.disposeAll()
  })
})

describe("rewind and edit guard", () => {
  test("changing an attachment without renaming it is an edit", () => {
    const history = (text: string) => readTurnHistory([user("read", [
      { type: "file", filename: "same.txt", mediaType: "text/plain", data: Buffer.from(text) },
    ])] as any)
    const record = recordDelivery(history("before"), "acp-1")!
    expect(historyDiverged(record, history("after"))).toBe(true)
    expect(historyDiverged({ ...record, filesHashed: undefined }, history("after"))).toBe(false)
  })
  test("detects a removed or edited message, not added ones", () => {
    const first = readTurnHistory([user("one")] as any)
    const rec = recordDelivery(first, "acp-1")!
    expect(historyDiverged(rec, readTurnHistory([user("one"), assistant("a"), user("two")] as any))).toBe(false)
    // Retry of the same message is not a rewind.
    expect(historyDiverged(rec, readTurnHistory([user("one")] as any))).toBe(false)
    const rec2 = recordDelivery(readTurnHistory([user("one"), assistant("a"), user("two")] as any), "acp-1")!
    // Reverted to before "two", then sent something else.
    expect(historyDiverged(rec2, readTurnHistory([user("one"), assistant("a"), user("three")] as any))).toBe(true)
    // Edited "one", then sent the same "two" again.
    expect(historyDiverged(rec2, readTurnHistory([user("uno"), assistant("a"), user("two"), user("x")] as any))).toBe(true)
    // Reverted everything.
    expect(historyDiverged(rec2, readTurnHistory([user("fresh")] as any))).toBe(true)
    // After a compaction the history is not comparable.
    const compacted = [{ role: "user", content: [{ type: "text", text: "[Prior conversation summary]\nsum" }] }, user("y")]
    expect(historyDiverged(rec2, readTurnHistory(compacted as any))).toBe(false)
  })

  test("an OpenCode 2.4 checkpoint is a compaction, not a rewind", () => {
    const checkpoint = (summary: string) => user(`<conversation-checkpoint>\nThe following is a summary.\n\n<summary>\n${summary}\n</summary>\n</conversation-checkpoint>`)
    const before = [user("one"), assistant("a"), user("two")]
    const rec = recordDelivery(readTurnHistory(before as any), "acp-1")!
    // Compacted: earlier messages replaced by the checkpoint, recent turn kept.
    const compacted = [checkpoint("s1"), user("two"), assistant("b"), user("three")]
    expect(historyDiverged(rec, readTurnHistory(compacted as any))).toBe(false)
    // Later turns compare against the compacted history again.
    const rec2 = recordDelivery(readTurnHistory(compacted as any), "acp-1")!
    expect(historyDiverged(rec2, readTurnHistory([...compacted, assistant("c"), user("four")] as any))).toBe(false)
    expect(historyDiverged(rec2, readTurnHistory([checkpoint("s1"), user("two"), assistant("b"), user("other")] as any))).toBe(true)
    // A second compaction replaces the checkpoint, keeping the count the same.
    expect(historyDiverged(rec2, readTurnHistory([checkpoint("s2"), user("three"), assistant("c"), user("four")] as any))).toBe(false)
  })

  test("records saved before checkpoints were tracked skip one check", () => {
    const old = { acpSessionId: "acp-1", index: 0, hash: "stale", compactions: 0 }
    expect(isDeliveredTurns(old)).toBe(true)
    expect(historyDiverged(old as any, readTurnHistory([user("x")] as any))).toBe(false)
  })

  test("the kept conversation excludes the latest message", () => {
    const kept = buildKeptConversation([
      { role: "system", content: "sys" },
      user("one"),
      assistant("answer one"),
      user("new question"),
    ] as any)!
    expect(kept).toContain("User:\none")
    expect(kept).toContain("Assistant:\nanswer one")
    expect(kept).not.toContain("new question")
    expect(kept).not.toContain("sys")
    expect(buildKeptConversation([user("only")] as any)).toBeUndefined()
  })

  test("a rewound session starts a fresh agy session seeded with the kept turns", async () => {
    const { ctx } = makeCtx()
    const { bridge, procs } = makeBridge({ ctx })
    try {
      await turn(bridge, "ses-rw", [user("one")])
      await turn(bridge, "ses-rw", [user("one"), assistant("a1"), user("two")])
      expect(procs[0].prompts.map((p) => p.sessionId)).toEqual(["acp-1", "acp-1"])

      // The user reverted "two" and sent "three".
      const parts = await turn(bridge, "ses-rw", [user("one"), assistant("a1"), user("three")])
      expect(textOf(parts).startsWith(REWIND_NOTICE)).toBe(true)
      const last = procs.at(-1)!.prompts.at(-1)!
      expect(last.sessionId).toBe("acp-2")
      expect(last.blocks[0].text).toContain("<earlier_conversation>")
      expect(last.blocks[0].text).toContain("User:\none")
      expect(last.blocks[0].text).not.toContain("two")
      expect(last.blocks.at(-1)).toEqual({ type: "text", text: "three" })
      expect(procs[0].closed).toEqual(["acp-1"])

      // Continuing normally keeps the new session.
      await turn(bridge, "ses-rw", [user("one"), assistant("a1"), user("three"), assistant("a3"), user("four")])
      const next = procs.at(-1)!.prompts.at(-1)!
      expect(next.sessionId).toBe("acp-2")
      expect(next.blocks).toEqual([{ type: "text", text: "four" }])
    } finally {
      await bridge.disposeAll()
    }
  })
})

describe("model availability and defaults", () => {
  test("aborting while setting a model never dispatches the pending prompt", async () => {
    const { ctx } = makeCtx()
    const controller = new AbortController()
    const { bridge, procs } = makeBridge({ ctx, setModel: async () => controller.abort() })
    try {
      const { stream } = await bridge.createLanguageModel("gemini-4-neon").doStream({
        headers: { "x-opencode-session-id": "ses_abort", "x-opencode-request-kind": "primary" },
        prompt: [user("cancel this")] as any,
        abortSignal: controller.signal,
      })
      expect((await readAllParts(stream)).at(-1).finishReason.raw).toBe("cancelled")
      expect(procs[0].prompts).toHaveLength(0)
    } finally {
      await bridge.disposeAll()
    }
  })

  test("model selection stops on ACP quota errors rather than trying a config fallback", async () => {
    const { ctx } = makeCtx()
    const { bridge, procs } = makeBridge({ ctx, setModel: async () => { throw new Error("blocked (ACP code 429)") } })
    try {
      expect((await turn(bridge, "ses_quota", [user("hi")])).at(-1).finishReason.raw).toBe("setup_failed")
      expect((await turn(bridge, "ses_quota", [user("again")])).at(-1).finishReason.raw).toBe("circuit_open")
      expect(procs[0].prompts).toHaveLength(0)
    } finally {
      await bridge.disposeAll()
    }
  })
  test("an unknown model or thinking level is an error, not a substitute", () => {
    expect(() => resolveAcpModelTarget(FALLBACK_MODELS, "gemini-9")).toThrow(UnavailableModelError)
    expect(() => resolveAcpModelTarget(FALLBACK_MODELS, "gemini-4-argon", "xhigh")).toThrow(/low, medium, high/)
    expect(resolveAcpModelTarget(FALLBACK_MODELS, "gemini-3.8-flash").acpModelId).toBe("gemini-3.8-flash-high")
    // OpenCode's "default" variant means no level was picked.
    expect(resolveAcpModelTarget(FALLBACK_MODELS, "gemini-4-hydrogen", "default").acpModelId).toBe(
      "gemini-4-hydrogen-high",
    )
  })

  test("the default thinking level is agy's current one", () => {
    const catalog = buildModelCatalog({
      models: { availableModels: ["a-low", "a-medium", "a-high"].map((modelId) => ({ modelId })) },
      configOptions: [
        { id: "model", options: [{ value: "a", name: "A" }] },
        { id: "thought_level", currentValue: "low", options: [{ value: "low" }, { value: "medium" }, { value: "high" }] },
      ],
    })
    expect(catalog[0].defaultAcpModelId).toBe("a-low")
  })

  test("legacy families are recognized", () => {
    expect(isLegacyAcpModel("gemini-3.7-flash")).toBe(true)
    expect(isLegacyAcpModel("gemini-3.6-flash-high")).toBe(true)
    expect(isLegacyAcpModel("gemini-3.8-flash")).toBe(false)
    expect(isLegacyAcpModel("gemini-pro-orchestrator")).toBe(false)
  })

  test("a turn on an unavailable model reports it without prompting", async () => {
    const { ctx } = makeCtx()
    const { bridge, procs } = makeBridge({ ctx })
    try {
      const parts = await turn(bridge, "ses-model", [user("hi")], "gemini-9")
      expect(textOf(parts)).toContain('no longer offers the model "gemini-9"')
      expect(parts.at(-1)?.finishReason?.raw).toBe("model_unavailable")
      expect(procs).toHaveLength(0)
    } finally {
      await bridge.disposeAll()
    }
  })

  test("agy rejecting the model is reported instead of keeping another model", async () => {
    const { ctx } = makeCtx()
    const { bridge, procs } = makeBridge({ ctx, setModel: async () => Promise.reject(new Error("unknown model")) })
    try {
      const parts = await turn(bridge, "ses-reject", [user("hi")], "gemini-4-neon", "low")
      expect(textOf(parts)).toContain('did not accept the model "gemini-4-neon-low"')
      expect(procs[0].prompts).toHaveLength(0)
    } finally {
      await bridge.disposeAll()
    }
  })
})

describe("Allow for this thread", () => {
  test("reads agy's bounded security warning", () => {
    expect(antigravitySecurityWarning({ _meta: { "agy.security.warning": { title: "T", message: " M " } } })).toBe("M")
    expect(antigravitySecurityWarning({ _meta: { "agy.security.warning": { title: "T" } } })).toBe("T")
    expect(antigravitySecurityWarning({})).toBeUndefined()
    const long = antigravitySecurityWarning({ _meta: { "agy.security.warning": { message: "x".repeat(600) } } })!
    expect(long.length).toBe(512)
    expect(long.endsWith("...")).toBe(true)
  })

  async function requestPermission(options: any[], auto = false) {
    const { ctx, asserts } = makeCtx(auto ? () => Effect.fail("deny") : undefined)
    let outcome: any
    const { bridge } = makeBridge({
      ctx,
      onPrompt: async (proc) => {
        outcome = await proc.options.onPermissionRequest({
          sessionId: "acp-1",
          toolCall: { toolCallId: "t1", kind: "execute", title: "ls" },
          options,
        })
        return { stopReason: "end_turn" }
      },
    })
    try {
      if (!auto) await bridge.setMode("ses-perm", "default")
      await turn(bridge, "ses-perm", [user("run ls")])
    } finally {
      await bridge.disposeAll()
    }
    return { assert: asserts[0], outcome }
  }

  test("offers Allow always only when agy offers allow_always, with its warning", async () => {
    const { assert, outcome } = await requestPermission([
      { optionId: "allow", name: "Allow", kind: "allow_once" },
      {
        optionId: "always",
        name: "Allow for this conversation",
        kind: "allow_always",
        _meta: { "agy.security.warning": { message: "Commands may read untrusted content." } },
      },
      { optionId: "deny", name: "Deny", kind: "reject_once" },
    ])
    expect(assert.save).toEqual(["ls"])
    expect(assert.metadata[ANTIGRAVITY_WARNING_METADATA_KEY]).toBe("Commands may read untrusted content.")
    expect(outcome).toEqual({ outcome: "selected", optionId: "allow" })
  })

  test("without allow_always only a one-time approval is asked", async () => {
    const { assert } = await requestPermission([
      { optionId: "allow", name: "Allow", kind: "allow_once" },
      { optionId: "deny", name: "Deny", kind: "reject_once" },
    ])
    expect(assert.save).toBeUndefined()
    expect(assert.metadata[ANTIGRAVITY_WARNING_METADATA_KEY]).toBeUndefined()
  })

  test("Auto honors explicit permission denials and never guesses at unknown options", async () => {
    const { assert, outcome } = await requestPermission([
      { kind: "allow_once", optionId: "yes" }, { kind: "reject_once", optionId: "no" },
    ], true)
    expect(assert.action).toBe("antigravity.execute")
    expect(outcome).toEqual({ outcome: "selected", optionId: "no" })
    expect((await requestPermission([{ optionId: "allow-forever" }])).outcome).toEqual({ outcome: "cancelled" })
  })
})

describe("compaction", () => {
  test("a manual compaction runs agy's own /compact in the session's conversation", async () => {
    const { ctx } = makeCtx()
    const { bridge, procs } = makeBridge({
      ctx,
      onPrompt: (proc, _sid, blocks) => {
        if (blocks[0]?.text === "/compact") {
          proc.options.onUpdate?.(_sid, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Compacted 40k tokens." } })
        }
        return { stopReason: "end_turn" }
      },
    })
    try {
      await turn(bridge, "ses-c", [user("hello")])
      const res = await bridge.compactSession("ses-c", "gemini-4-neon")
      expect(res.ok).toBe(true)
      expect(res.text).toContain("Compacted 40k tokens.")
      expect(procs).toHaveLength(1)
      expect(procs[0].prompts.map((p) => p.blocks[0].text)).toEqual(["hello", "/compact"])
      expect(procs[0].prompts[1].sessionId).toBe(procs[0].prompts[0].sessionId)
      // The next turn continues the same agy session, without a rewind notice.
      const parts = await turn(bridge, "ses-c", [user("hello"), assistant("hi"), user("next")])
      expect(textOf(parts)).not.toContain("rewound")
      expect(procs[0].prompts[2].sessionId).toBe(procs[0].prompts[0].sessionId)
    } finally {
      await bridge.disposeAll()
    }
  })

  test("a session without an agy conversation is not started for /compact", async () => {
    const { ctx } = makeCtx()
    const { bridge, procs } = makeBridge({ ctx })
    try {
      const res = await bridge.compactSession("ses-empty", "gemini-4-neon")
      expect(res.ok).toBe(false)
      expect(procs).toHaveLength(0)
    } finally {
      await bridge.disposeAll()
    }
  })

  test("a quota reply during /compact trips the breaker instead of passing as success", async () => {
    const { ctx } = makeCtx()
    const { bridge } = makeBridge({
      ctx,
      onPrompt: (proc, _sid, blocks) => {
        if (blocks[0]?.text === "/compact") {
          proc.options.onUpdate?.(_sid, {
            sessionUpdate: "agent_message_chunk",
            content: { type: "text", text: "⚠ Individual quota reached. Resets in 2h." },
          })
        }
        return { stopReason: "end_turn" }
      },
    })
    try {
      await turn(bridge, "ses-q", [user("hello")])
      const res = await bridge.compactSession("ses-q", "gemini-4-neon")
      expect(res.ok).toBe(false)
      expect(bridge.getState("ses-q").cooldownUntil).not.toBeNull()
    } finally {
      await bridge.disposeAll()
    }
  })
})

describe("compaction requests", () => {
  test("one event cannot authorize competing hooks or a later precompute", async () => {
    const reqs = new CompactionRequests()
    const waiting = [reqs.take("ses"), reqs.take("ses")]
    reqs.note("ses", "manual")
    expect(await Promise.all(waiting)).toEqual([undefined, undefined])
    reqs.note("ses", "manual")
    reqs.end("ses")
    expect(await reqs.take("ses", 1)).toBeUndefined()
  })
  test("pairs the started event with the hook, in either order", async () => {
    const reqs = new CompactionRequests()
    reqs.note("a", "manual")
    expect(await reqs.take("a")).toBe("manual")
    const waiting = reqs.take("b")
    reqs.note("b", "auto")
    expect(await waiting).toBe("auto")
    expect(await reqs.take("c", 20)).toBeUndefined()
  })

  test("an old event is not used for a later compaction", async () => {
    let now = 0
    const reqs = new CompactionRequests(() => now)
    reqs.note("a", "manual")
    now = 60_000
    expect(await reqs.take("a", 20)).toBeUndefined()
  })
})
