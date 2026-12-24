import { afterEach, describe, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { Effect } from "effect"
import {
  AgyNotFoundError,
  FALLBACK_MODELS,
  AcpAuthConfigError,
  buildAgySpawnEnv,
  buildModelCatalog,
  discoverAcpModels,
  resolveAcpAuthConfig,
  resolveAgyBinary,
  type AcpDiscoveredModel,
  type AcpSessionUpdate,
} from "../src/acp-client.js"
import {
  API_ERROR_ABORT_PATTERN,
  buildThinAcpPromptBlocks,
  hasNonAcpAssistantHistory,
  isApiErrorReply,
  isSyntheticRestartAfterError,
  sanitizeForAcpModel,
  sanitizeForNonAcpModel,
} from "../src/history-sanitizer.js"
import {
  elicitationToQuestions,
  isAcpUserInputRequest,
  parseQuestionToolAnswers,
  permissionToQuestion,
} from "../src/question-bridge.js"
import {
  describeAcpToolCall,
  describeAcpToolResult,
  isAcpToolName,
  unifiedDiff,
} from "../src/tool-display.js"
import {
  RESUME_LOST_NOTICE,
  SessionBridgeManager,
  quotaBucketForModel,
  resetSharedCatalogForTests,
} from "../src/session-bridge.js"

function makeMockCtx(initialStorage?: Record<string, unknown>) {
  const store = new Map<string, unknown>(Object.entries(initialStorage ?? {}))
  return {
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
      assert: () => Effect.void,
    },
  } as any
}

async function readAllParts(stream: ReadableStream<any>) {
  const reader = stream.getReader()
  const parts: any[] = []
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value)
  }
  return parts
}

async function waitFor(cond: () => boolean, ms = 5000): Promise<void> {
  const t0 = Date.now()
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error("timed out waiting for background warm")
    await new Promise((r) => setTimeout(r, 10))
  }
}

describe("resolveAgyBinary & missing binary handling", () => {
  test("respects AGY_BIN env override", () => {
    const binary = path.resolve("custom path", process.platform === "win32" ? "agy.exe" : "agy")
    expect(resolveAgyBinary({ AGY_BIN: ` ${binary} ` })).toBe(binary)
  })

  test("finds executable agy on PATH when present", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-bin-test-"))
    try {
      const fakeBin = path.join(tmpDir, process.platform === "win32" ? "agy.exe" : "agy")
      fs.writeFileSync(fakeBin, "#!/bin/sh\nexit 0\n")
      fs.chmodSync(fakeBin, 0o755)
      expect(resolveAgyBinary({ PATH: tmpDir })).toBe(fakeBin)
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  })

  test("finds the official Windows install ahead of batch wrappers", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "agy path "))
    try {
      const bin = path.join(root, "agy", "bin")
      fs.mkdirSync(bin, { recursive: true })
      fs.writeFileSync(path.join(root, "agy.cmd"), "")
      const native = path.join(bin, "agy.exe")
      fs.writeFileSync(native, "", { mode: 0o755 })
      expect(resolveAgyBinary({ Path: root, LOCALAPPDATA: root }, "win32")).toBe(native)
      expect(resolveAgyBinary({ Path: `${root};"${bin}"` }, "win32")).toBe(native)
      expect(() => resolveAgyBinary({ AGY_BIN: "agy.cmd" }, "win32")).toThrow(/agy.exe/)
    } finally {
      fs.rmSync(root, { recursive: true, force: true })
    }
  })

  test("discoverAcpModels throws AgyNotFoundError on missing binary", async () => {
    await expect(
      discoverAcpModels(os.tmpdir(), { binaryPath: path.join(os.tmpdir(), "agy-missing-bin") }),
    ).rejects.toBeInstanceOf(AgyNotFoundError)
  })
})

describe("SessionBridgeManager native ACP tool results", () => {
  async function streamToolUpdates(updates: readonly AcpSessionUpdate[]) {
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: ({ onUpdate }) => ({
        isClosed: false,
        initialize: async () => ({}),
        authenticate: async () => ({}),
        newSession: async () => ({ sessionId: "acp-native-tools" }),
        setModel: async () => {},
        setMode: async () => {},
        notifyCancel: () => {},
        dispose: async () => {},
        prompt: async (sessionId: string) => {
          for (const update of updates) onUpdate?.(sessionId, update)
          return { stopReason: "end_turn" }
        },
      } as any),
    })
    try {
      const lm = bridge.createLanguageModel("gemini-4-neon")
      const { stream } = await lm.doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "Check the tool result" }] }],
        headers: { "x-opencode-session-id": "ses-native-tools", "x-opencode-request-kind": "primary" },
      })
      return await readAllParts(stream)
    } finally {
      await bridge.disposeAll()
    }
  }

  test("keeps the announced tool name on terminal updates with an omitted or changed name", async () => {
    const parts = await streamToolUpdates([
      { sessionUpdate: "tool_call", toolCallId: "read", name: "read_file", status: "pending" },
      { sessionUpdate: "tool_call", toolCallId: "run", name: "run_command", status: "in_progress" },
      { sessionUpdate: "tool_call_update", toolCallId: "read", status: "completed", rawOutput: "file text" },
      { sessionUpdate: "tool_call_update", toolCallId: "run", name: "execute", status: "failed", rawOutput: "command failed" },
    ])

    const calls = parts.filter((p) => p.type === "tool-call")
    expect(calls.map((p) => [p.toolCallId, p.toolName])).toEqual([
      ["read", "read"],
      ["run", "antigravity.shell"],
    ])
    const results = parts.filter((p) => p.type === "tool-result")
    expect(results.map((p) => [p.toolCallId, p.toolName, p.result, p.isError])).toEqual([
      ["read", "read", "file text", false],
      ["run", "antigravity.shell", "command failed", true],
    ])
  })

  test("marks an unfinished tool as unknown with its original name when the turn ends", async () => {
    const parts = await streamToolUpdates([
      { sessionUpdate: "tool_call", toolCallId: "run", name: "run_command", status: "pending" },
      { sessionUpdate: "tool_call_update", toolCallId: "run", status: "in_progress", kind: "execute" },
    ])

    const results = parts.filter((p) => p.type === "tool-result")
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      toolCallId: "run",
      toolName: "antigravity.shell",
      result: { status: "unknown" },
      isError: true,
    })
    expect(parts.at(-1)?.finishReason?.unified).toBe("stop")
  })

  test("uses the result when the initial tool call already reports a terminal status", async () => {
    const parts = await streamToolUpdates([
      { sessionUpdate: "tool_call", toolCallId: "read", kind: "read", status: "completed", rawOutput: "file text" },
    ])

    const results = parts.filter((p) => p.type === "tool-result")
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      toolCallId: "read",
      toolName: "read",
      result: "file text",
      isError: false,
    })
  })
})

describe("Antigravity tool display (shapes recorded from agy 1.5.14)", () => {
  const file = "/tmp/acp-test-dir/hello.txt"

  test("maps agy tools to OpenCode-style names and inputs", () => {
    expect(
      describeAcpToolCall({
        sessionUpdate: "tool_call",
        toolCallId: "c1",
        name: "read_file",
        kind: "read",
        rawInput: { Path: file, StartLine: 10, EndLine: 19 },
        locations: [{ path: file }],
      }),
    ).toEqual({ name: "read", input: { path: file, offset: 10, limit: 10 } })
    expect(
      describeAcpToolCall({
        sessionUpdate: "tool_call",
        toolCallId: "c2",
        name: "edit_file",
        kind: "edit",
        rawInput: { Path: file, Target: "beta", Replacement: "BETA" },
      }),
    ).toEqual({ name: "antigravity.edit", input: { path: file, oldString: "beta", newString: "BETA" } })
    expect(
      describeAcpToolCall({
        sessionUpdate: "tool_call",
        toolCallId: "c3",
        name: "run_command",
        kind: "execute",
        rawInput: { CommandLine: "ls -la", WaitMsBeforeAsync: 5000, toolSummary: "List files" },
      }),
    ).toEqual({ name: "antigravity.shell", input: { command: "ls -la", description: "List files" } })
    expect(
      describeAcpToolCall({
        sessionUpdate: "tool_call",
        toolCallId: "c4",
        name: "write_file",
        rawInput: { Path: file, Content: "hi", Overwrite: true },
      }),
    ).toEqual({ name: "antigravity.write", input: { path: file, content: "hi" } })
    expect(
      describeAcpToolCall({
        sessionUpdate: "tool_call",
        toolCallId: "c5",
        name: "manage_task",
        rawInput: { Action: "list" },
      }),
    ).toEqual({ name: "antigravity.manage_task", input: { Action: "list" } })
  })

  test("turns an edit's diff content into a unified diff and ignores the empty rawOutput", () => {
    const result = describeAcpToolResult(
      {
        sessionUpdate: "tool_call_update",
        toolCallId: "c2",
        name: "edit_file",
        status: "completed",
        rawOutput: {},
        locations: [{ path: file }],
        content: [{ type: "diff", path: file, oldText: "alpha\nbeta\ngamma\n", newText: "alpha\nBETA\ngamma\n" }],
      },
      "/tmp/acp-test-dir",
    )
    expect(result).toBe(
      "Index: hello.txt\n===================================================================\n--- hello.txt\n+++ hello.txt\n@@ -1,3 +1,3 @@\n alpha\n-beta\n+BETA\n gamma\n",
    )
  })

  test("returns command output without agy's header, and the exit code when it failed", () => {
    const update = (exit_code: number) => ({
      sessionUpdate: "tool_call_update",
      toolCallId: "c3",
      name: "run_command",
      kind: "execute",
      status: "completed",
      rawOutput: {
        output:
          "Created At: 2026-11-23T14:39:43-06:00\nCompleted At: 2026-11-23T14:39:44-06:00\nCommand exited with code 0.\n\nCommand output:\nalpha\r\nBETA\r\n",
        exit_code,
      },
    })
    expect(describeAcpToolResult(update(0))).toBe("alpha\nBETA")
    expect(describeAcpToolResult(update(2))).toBe("alpha\nBETA\n\nExit code 2")
  })

  test("describes a read that returns no content by its path", () => {
    expect(
      describeAcpToolResult(
        {
          sessionUpdate: "tool_call_update",
          toolCallId: "c1",
          name: "read_file",
          kind: "read",
          status: "completed",
          title: "File hello.txt",
          locations: [{ path: file }],
        },
        "/tmp/acp-test-dir",
      ),
    ).toBe("Read hello.txt")
  })

  test("unified diff keeps far-apart changes in separate hunks", () => {
    const before = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`).join("\n") + "\n"
    const after = before.replace("line 2\n", "LINE 2\n").replace("line 18\n", "LINE 18\n")
    const diff = unifiedDiff("f.txt", before, after)
    expect(diff).toContain("@@ -1,5 +1,5 @@\n line 1\n-line 2\n+LINE 2\n")
    expect(diff).toContain("@@ -15,6 +15,6 @@\n line 15\n line 16\n line 17\n-line 18\n+LINE 18\n")
  })

  test("renders Windows drive and UNC paths with relative, CRLF-free diff headers", () => {
    for (const root of ["C:\\My Project", "\\\\server\\share\\repo"]) {
      const diff = describeAcpToolResult({
        sessionUpdate: "tool_call_update",
        content: [{ type: "diff", path: `${root}\\src\\app.ts`, oldText: "a\r\n", newText: "b\r\n" }],
      }, root.toLowerCase())
      expect(diff).toContain("Index: src/app.ts\n")
      expect(diff).toContain("-a\n+b\n")
    }
  })

  test("history sanitizer flattens Antigravity tools, also without the marker OpenCode drops for other providers", () => {
    for (const name of ["antigravity.shell", "antigravity.read", "read"]) {
      const msgs: any[] = [
        { role: "assistant", content: [{ type: "tool-call", name, input: { command: "ls" }, providerExecuted: true }] },
      ]
      sanitizeForNonAcpModel(msgs)
      expect(msgs[0].content[0].type).toBe("text")
      expect(isAcpToolName(name)).toBe(true)
    }
    expect(isAcpToolName("shell")).toBe(false)
    expect(isAcpToolName("acp_run_command")).toBe(false)
    // OpenCode's own read runs locally: never provider-executed, never flattened.
    const own: any[] = [
      { role: "assistant", content: [{ type: "tool-call", name: "read", input: { path: "a" }, providerExecuted: false }] },
    ]
    sanitizeForNonAcpModel(own)
    expect(own[0].content[0].type).toBe("tool-call")
  })

  test("streams the readable tool call and result through doStream", async () => {
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: ({ onUpdate }) =>
        ({
          isClosed: false,
          initialize: async () => ({}),
          authenticate: async () => ({}),
          newSession: async () => ({ sessionId: "acp-display" }),
          setModel: async () => {},
          setMode: async () => {},
          notifyCancel: () => {},
          dispose: async () => {},
          prompt: async (sid: string) => {
            onUpdate?.(sid, {
              sessionUpdate: "tool_call",
              toolCallId: "e1",
              name: "edit_file",
              kind: "edit",
              status: "in_progress",
              rawInput: { Path: file, Target: "beta", Replacement: "BETA" },
              locations: [{ path: file }],
            })
            onUpdate?.(sid, {
              sessionUpdate: "tool_call_update",
              toolCallId: "e1",
              name: "edit_file",
              kind: "edit",
              status: "completed",
              rawOutput: {},
              content: [{ type: "diff", path: file, oldText: "beta\n", newText: "BETA\n" }],
            })
            return { stopReason: "end_turn" }
          },
        }) as any,
    })
    try {
      const { stream } = await bridge.createLanguageModel("gemini-4-neon").doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "edit" }] }],
        headers: { "x-opencode-session-id": "ses-display", "x-opencode-request-kind": "primary" },
      } as any)
      const parts = await readAllParts(stream)
      const call = parts.find((p) => p.type === "tool-call")
      expect(call.toolName).toBe("antigravity.edit")
      expect(JSON.parse(call.input)).toEqual({ path: file, oldString: "beta", newString: "BETA" })
      const result = parts.find((p) => p.type === "tool-result")
      expect(result.toolName).toBe("antigravity.edit")
      expect(result.result).toContain("-beta\n+BETA")
    } finally {
      await bridge.disposeAll()
    }
  })
})

describe("Antigravity native choice questions and prompt outcomes", () => {
  test("bridges interaction_ permission requests to OpenCode questions, not approvals", () => {
    const params = {
      toolCall: { toolCallId: "interaction_1", title: "Which database?" },
      options: [
        { optionId: "opt_pg", name: "Postgres", kind: "allow_once" },
        { optionId: "opt_sqlite", name: "SQLite", kind: "allow_once" },
      ],
    }
    expect(isAcpUserInputRequest(params)).toBe(true)
    expect(isAcpUserInputRequest({ toolCall: { toolCallId: "call_1" } })).toBe(false)
    const bridged = permissionToQuestion(params)!
    expect(bridged.question).toEqual({
      header: "Question",
      question: "Which database?",
      options: [
        { label: "Postgres", description: "" },
        { label: "SQLite", description: "" },
      ],
    })
    expect(bridged.respond(["SQLite"])).toBe("opt_sqlite")
    expect(bridged.respond(["something typed"])).toBeUndefined()
    expect(bridged.respond(undefined)).toBeUndefined()
  })

  test("an unavailable question cancels instead of approving", async () => {
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir")
    const s = (bridge as any).getOrCreateSession("ses-interaction")
    const outcome = await (bridge as any).handlePermissionRequest(s, {
      toolCall: { toolCallId: "interaction_2", title: "Pick" },
      options: [{ optionId: "a", name: "A", kind: "allow_once" }],
    })
    expect(outcome).toEqual({ outcome: "cancelled" })
    await bridge.disposeAll()
  })

  test("counts agy's cached tokens into the input total", async () => {
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () =>
        ({
          isClosed: false,
          initialize: async () => ({}),
          authenticate: async () => ({}),
          newSession: async () => ({ sessionId: "acp-usage-agy" }),
          setModel: async () => {},
          setMode: async () => {},
          notifyCancel: () => {},
          dispose: async () => {},
          prompt: async () => ({
            stopReason: "end_turn",
            usage: {
              inputTokens: 16513,
              outputTokens: 442,
              cachedReadTokens: 23081,
              cachedWriteTokens: 0,
              thoughtTokens: 300,
              totalTokens: 40036,
            },
          }),
        }) as any,
    })
    try {
      const { stream } = await bridge.createLanguageModel("gemini-4-neon").doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
        headers: { "x-opencode-session-id": "ses-usage-agy", "x-opencode-request-kind": "primary" },
      } as any)
      const finish = (await readAllParts(stream)).find((p) => p.type === "finish")
      expect(finish.usage.inputTokens).toEqual({ total: 39594, noCache: 16513, cacheRead: 23081, cacheWrite: 0 })
      expect(finish.usage.outputTokens).toEqual({ total: 442, text: 142, reasoning: 300 })
    } finally {
      await bridge.disposeAll()
    }
  })

  test("a refusal stop reason trips only that model pool's cooldown", async () => {
    resetSharedCatalogForTests()
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () =>
        ({
          isClosed: false,
          initialize: async () => ({}),
          authenticate: async () => ({}),
          newSession: async () => ({ sessionId: "acp-refusal" }),
          setModel: async () => {},
          setMode: async () => {},
          notifyCancel: () => {},
          dispose: async () => {},
          prompt: async () => ({ stopReason: "refusal" }),
        }) as any,
    })
    try {
      const { stream } = await bridge.createLanguageModel("gemini-4-neon").doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
        headers: { "x-opencode-session-id": "ses-refusal", "x-opencode-request-kind": "primary" },
      } as any)
      const parts = await readAllParts(stream)
      expect(parts.some((p) => p.type === "error")).toBe(false)
      expect(parts.find((p) => p.type === "finish")?.finishReason?.raw).toBe("quota_cooldown")
      expect((bridge as any).cooldownForModel("gemini-4-neon")).toBeDefined()
      expect((bridge as any).cooldownForModel("claude-sonnet-5-5")).toBeUndefined()
    } finally {
      await bridge.disposeAll()
    }
  })

  test("syncs the mode when agy reports a mode change", () => {
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir")
    const s = (bridge as any).getOrCreateSession("ses-mode")
    ;(bridge as any).handleAcpUpdate(s, { sessionUpdate: "current_mode_update", currentModeId: "plan" })
    expect(bridge.getState("ses-mode").mode).toBe("plan")
    ;(bridge as any).handleAcpUpdate(s, { sessionUpdate: "current_mode_update", currentModeId: "bogus" })
    expect(bridge.getState("ses-mode").mode).toBe("plan")
  })
})

describe("SessionBridgeManager lifecycle & cached discovery", () => {
  afterEach(() => {
    resetSharedCatalogForTests()
  })

  test("post-dispose cached LanguageModelV3 returns non-retryable plugin_disposed stop stream", async () => {
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir")
    const cachedLm = bridge.createLanguageModel("gemini-4-neon")
    expect(bridge.getState("sess-1").cooldownUntil).toBeNull()

    await bridge.disposeAll()

    const res = await cachedLm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
      headers: { "x-opencode-session-id": "sess-1", "x-opencode-request-kind": "primary" },
    } as any)
    const parts = await readAllParts(res.stream)
    expect(parts.some((p) => p.type === "error")).toBe(false)
    const finish = parts.find((p) => p.type === "finish")
    expect(finish?.finishReason?.unified).toBe("stop")
    expect(finish?.finishReason?.raw).toBe("plugin_disposed")
  })

  test("mid-turn disposeAll() cleanly terminates stream with plugin_unloaded", async () => {
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir")
    const sessionObj = (bridge as any).getOrCreateSession("sess-active")
    let resolveQuestion!: (res: any) => void
    const questionPromise = new Promise((resolve) => {
      resolveQuestion = resolve
    })
    const turnObj: any = {
      bufferedParts: [],
      partSeq: 0,
      activeNativeTools: new Map(),
      relayedUpdateIds: new Set(),
      pendingQuestions: new Map([
        [
          "call-1",
          {
            toolCallId: "call-1",
            openCodeToolName: "question",
            args: {},
            emittedToOpenCode: false,
            resolved: false,
            resolve: resolveQuestion,
          },
        ],
      ]),
      dispatchedCallIds: new Set(),
      promptSettled: false,
    }
    const activeStream = (bridge as any).createBoundStream(sessionObj, turnObj, undefined, () => {})
    sessionObj.activeTurn = turnObj
    ;(bridge as any).handleAcpUpdate(sessionObj, {
      sessionUpdate: "tool_call",
      toolCallId: "native-1",
      name: "run_command",
      status: "in_progress",
    })

    const streamReaderPromise = readAllParts(activeStream)
    await bridge.disposeAll()
    const midTurnParts = await streamReaderPromise
    const questionResult = (await questionPromise) as any
    expect(questionResult.isError).toBe(true)
    expect(midTurnParts.some((p) => p.type === "error")).toBe(false)
    expect(midTurnParts.find((p) => p.type === "tool-result")).toMatchObject({
      toolCallId: "native-1",
      toolName: "antigravity.shell",
      result: { status: "unknown" },
      isError: true,
    })
    const midFinish = midTurnParts.find((p) => p.type === "finish")
    expect(midFinish?.finishReason?.unified).toBe("stop")
    expect(midFinish?.finishReason?.raw).toBe("plugin_unloaded")
  })

  test("surfaces AgyNotFoundError as non-retryable agy_unavailable stream", async () => {
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir")
    ;(bridge as any).ensureAcpSession = async () => {
      throw new AgyNotFoundError("/missing/agy")
    }
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const res = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
      headers: { "x-opencode-session-id": "sess-missing", "x-opencode-request-kind": "primary" },
    } as any)
    const parts = await readAllParts(res.stream)
    expect(parts.some((p) => p.type === "error")).toBe(false)
    const text = parts
      .filter((p) => p.type === "text-delta")
      .map((p) => p.delta)
      .join("")
    expect(text).toContain("Antigravity CLI")
    const finish = parts.find((p) => p.type === "finish")
    expect(finish?.finishReason?.raw).toBe("agy_unavailable")
    await bridge.disposeAll()
  })

  test("exposes cooldownUntil when circuit breaker is tripped", async () => {
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir")
    ;(bridge as any).tripCircuitBreaker("RESOURCE_EXHAUSTED (code 429)")
    const st = bridge.getState("s3")
    expect(typeof st.cooldownUntil).toBe("number")
    expect(st.cooldownUntil!).toBeGreaterThan(Date.now())
    await bridge.disposeAll()
  })

  test("deduplicates live discovery and loads fresh catalog from storage cache", async () => {
    const liveModels: AcpDiscoveredModel[] = [
      {
        id: "gemini-4-carbon",
        name: "Gemini 4 Carbon",
        family: "gemini-4-carbon",
        defaultAcpModelId: "gemini-4-carbon-high",
        variants: [{ id: "high", acpModelId: "gemini-4-carbon-high", thoughtLevel: "high" }],
      },
    ]

    let discoverCalls = 0
    let reloadNotifications = 0
    const ctx = makeMockCtx()
    const discoverModels = async () => {
      discoverCalls++
      await new Promise((r) => setTimeout(r, 15))
      return liveModels
    }

    const b1 = new SessionBridgeManager(ctx, "/tmp/w1", {
      onCatalogChanged: () => reloadNotifications++,
      discoverModels,
    })
    const b2 = new SessionBridgeManager(ctx, "/tmp/w2", {
      onCatalogChanged: () => reloadNotifications++,
      discoverModels,
    })

    const c1 = await b1.loadCachedModels()
    const c2 = await b2.loadCachedModels()
    expect(c1.stale).toBe(true)
    expect(c2.stale).toBe(true)

    const [changed1, changed2] = await Promise.all([
      b1.refreshModelsInBackground(),
      b2.refreshModelsInBackground(),
    ])
    expect(discoverCalls).toBe(1)
    expect(changed1).toBe(true)
    expect(changed2).toBe(true)
    expect(reloadNotifications).toBe(2)
    expect(b1.getModels().map((m) => m.id)).toEqual(["gemini-4-carbon"])

    // Simulate fresh server restart where memory cache is cleared but storage persists
    resetSharedCatalogForTests()
    let warmDiscoverCalls = 0
    const b3 = new SessionBridgeManager(ctx, "/tmp/w1", {
      discoverModels: async () => {
        warmDiscoverCalls++
        return liveModels
      },
    })
    const c3 = await b3.loadCachedModels()
    expect(c3.stale).toBe(false)
    expect(c3.changed).toBe(true)
    expect(b3.getModels().map((m) => m.id)).toEqual(["gemini-4-carbon"])
    expect(warmDiscoverCalls).toBe(0)

    await Promise.all([b1.disposeAll(), b2.disposeAll(), b3.disposeAll()])
  })
})

describe("Model catalog & family visibility", () => {
  test("FALLBACK_MODELS has 9 distinct families and all 23 (model, variant) targets", () => {
    expect(FALLBACK_MODELS).toHaveLength(9)
    const families = new Set<string>()
    let totalTargets = 0
    for (const m of FALLBACK_MODELS) {
      expect(m.name).not.toContain("(ACP)")
      expect(m.family).toBe(m.id)
      expect(families.has(m.family!)).toBe(false)
      families.add(m.family!)
      totalTargets += m.variants.length > 0 ? m.variants.length : 1
    }
    expect(totalTargets).toBe(23)
    expect(FALLBACK_MODELS.find((m) => m.id === "gemini-pro-orchestrator-neon")?.name).toBe(
      "Orchestrator (Neon)",
    )
    expect(FALLBACK_MODELS.find((m) => m.id === "gemini-pro-orchestrator-g1-pro")?.name).toBe(
      "Orchestrator (Argon)",
    )
  })

  test("buildModelCatalog strips (ACP), discovers extra suffixes and standalone models", () => {
    const cat1 = buildModelCatalog({
      models: {
        availableModels: [{ modelId: "gpt-oss-120b-medium", name: "GPT-OSS 120B (Medium) (ACP)" }],
      },
      configOptions: [
        { id: "model", options: [{ value: "gpt-oss-120b-medium", name: "GPT-OSS 120B (Medium) (ACP)" }] },
      ],
    })
    expect(cat1[0].name).toBe("GPT-OSS 120B (Medium)")
    expect(cat1[0].family).toBe("gpt-oss-120b-medium")

    const cat2 = buildModelCatalog({
      models: {
        availableModels: [
          { modelId: "gemini-4-neon-low", name: "Gemini 4 Neon (Low)" },
          { modelId: "gemini-4-neon-minimal", name: "Gemini 4 Neon (Minimal)" },
          { modelId: "gemini-4-carbon", name: "Gemini 4 Carbon" },
        ],
      },
      configOptions: [
        { id: "model", options: [{ value: "gemini-4-neon", name: "Gemini 4 Neon" }] },
        { id: "thought_level", options: [{ value: "low" }, { value: "high" }] },
      ],
    })
    expect(cat2).toHaveLength(2)
    expect(cat2[0].variants.map((v) => v.id)).toEqual(["low", "minimal"])
    expect(cat2[0].family).toBe("gemini-4-neon")
    expect(cat2[1].id).toBe("gemini-4-carbon")
    expect(cat2[1].family).toBe("gemini-4-carbon")
  })
})

describe("History sanitizer & single-provider sessions", () => {
  test("API error pattern matches upstream quota errors only", () => {
    expect(API_ERROR_ABORT_PATTERN.test("⚠ API error (attempt 1): RESOURCE_EXHAUSTED (code 429)")).toBe(
      true,
    )
    expect(API_ERROR_ABORT_PATTERN.test("Normal response chunk")).toBe(false)
    expect(isApiErrorReply("⚠ API error (attempt 1): RESOURCE_EXHAUSTED (code 429)")).toBe(true)
    expect(isApiErrorReply("⚠ 5-hour third-party usage limit reached. Resets in 4h57m8s.")).toBe(true)
    expect(isApiErrorReply("gRPC returns PERMISSION_DENIED (code 403) here")).toBe(false)
  })

  test("thin prompt blocks send ONLY the raw latest human prompt (zero replay)", () => {
    const thinBlocks = buildThinAcpPromptBlocks(
      [
        { role: "user", content: [{ type: "text", text: "Secret codeword is ALPHA_9" }] },
        { role: "assistant", content: [{ type: "text", text: "Noted codeword ALPHA_9." }] },
        { role: "user", content: [{ type: "text", text: "Now switch to Antigravity and repeat it" }] },
      ] as any,
    )
    expect(thinBlocks).toHaveLength(1)
    expect((thinBlocks[0] as any).text).toBe("Now switch to Antigravity and repeat it")
    expect(JSON.stringify(thinBlocks)).not.toContain("ALPHA_9")
    expect(JSON.stringify(thinBlocks)).not.toContain("conversation_context_from_other_models")
    expect(JSON.stringify(thinBlocks)).not.toContain("workspace_tools_bridge")
    expect(JSON.stringify(thinBlocks)).not.toContain("workspace_context")

    const thinAfterAcp = buildThinAcpPromptBlocks(
      [
        { role: "user", content: [{ type: "text", text: "First ACP prompt" }] },
        {
          role: "assistant",
          content: [{ type: "text", text: "ACP already knows this" }],
          providerOptions: { "antigravity-acp": { acp: true } },
        },
        { role: "user", content: [{ type: "text", text: "Back to ACP now" }] },
      ] as any,
    )
    expect(thinAfterAcp).toHaveLength(1)
    expect((thinAfterAcp[0] as any).text).toBe("Back to ACP now")

    const thinImages = buildThinAcpPromptBlocks(
      [
        {
          role: "user",
          content: [
            { type: "text", text: "Look at this" },
            { type: "file", data: `data:image/png;charset=utf-8;base64,${Buffer.from("imgbytes").toString("base64")}`, mediaType: "image/png", filename: "shot.png" },
          ],
        },
      ] as any,
    )
    expect(thinImages).toHaveLength(2)
    expect((thinImages[0] as any).text).toBe("Look at this")
    expect((thinImages[1] as any).type).toBe("image")

    // Non-data: strings are NOT inline base64 — they fall back to a placeholder.
    const thinPlainStringFile = buildThinAcpPromptBlocks(
      [
        {
          role: "user",
          content: [
            { type: "text", text: "Look at this" },
            { type: "file", data: Buffer.from("imgbytes").toString("base64"), mediaType: "image/png", filename: "shot.png" },
          ],
        },
      ] as any,
    )
    expect(thinPlainStringFile).toHaveLength(2)
    expect((thinPlainStringFile[1] as any).type).toBe("text")
    expect((thinPlainStringFile[1] as any).text).toContain("[Attached file: shot.png (image/png)]")
  })

  test("hasNonAcpAssistantHistory locks threads with foreign model turns", () => {
    expect(hasNonAcpAssistantHistory([{ role: "user", content: [{ type: "text", text: "hi" }] }] as any)).toBe(false)
    expect(
      hasNonAcpAssistantHistory([
        { role: "user", content: [{ type: "text", text: "hi" }] },
        { role: "assistant", content: [{ type: "text", text: "foreign model reply" }] },
      ] as any),
    ).toBe(true)
    expect(
      hasNonAcpAssistantHistory([
        { role: "user", content: [{ type: "text", text: "hi" }] },
        {
          role: "assistant",
          content: [{ type: "text", text: "ACP reply" }],
          providerOptions: { "antigravity-acp": { acp: true } },
        },
        { role: "user", content: [{ type: "text", text: "follow-up" }] },
      ] as any),
    ).toBe(false)
  })

  test("resolveAcpAuthConfig uses the selected method and never falls back", () => {
    // Default: personal Google account, even with ambient keys around.
    expect(resolveAcpAuthConfig({}, {} as any)).toEqual({ method: "oauth-personal" })
    expect(
      resolveAcpAuthConfig({}, { GEMINI_API_KEY: "k", GOOGLE_API_KEY: "g", GOOGLE_CLOUD_PROJECT: "p" } as any),
    ).toEqual({ method: "oauth-personal" })
    // Plugin option wins over the plugin's env variable.
    expect(
      resolveAcpAuthConfig(
        { authMethod: "gemini-api-key", apiKey: "opt-key" },
        { ANTIGRAVITY_ACP_AUTH_METHOD: "oauth-business" } as any,
      ),
    ).toEqual({ method: "gemini-api-key", apiKey: "opt-key" })
    // gemini-api-key takes its key only from the plugin, never GEMINI_API_KEY.
    expect(() =>
      resolveAcpAuthConfig({ authMethod: "gemini-api-key" }, { GEMINI_API_KEY: "ambient" } as any),
    ).toThrow(AcpAuthConfigError)
    expect(
      resolveAcpAuthConfig({}, {
        ANTIGRAVITY_ACP_AUTH_METHOD: "gemini-api-key",
        ANTIGRAVITY_ACP_API_KEY: "env-key",
      } as any),
    ).toEqual({ method: "gemini-api-key", apiKey: "env-key" })
    // agent-platform needs an API key or a project and location.
    expect(() => resolveAcpAuthConfig({ authMethod: "agent-platform" }, {} as any)).toThrow(AcpAuthConfigError)
    expect(
      resolveAcpAuthConfig({ authMethod: "agent-platform", gcpProject: "proj", gcpLocation: "us-central1" }, {} as any),
    ).toEqual({ method: "agent-platform", apiKey: undefined, gcpProject: "proj", gcpLocation: "us-central1" })
    // Unknown methods are an error, not a silent default.
    expect(() => resolveAcpAuthConfig({ authMethod: "oauth" }, {} as any)).toThrow(/Unknown Antigravity sign-in method/)
  })

  test("OpenCode's auxiliary requests never reach agy", async () => {
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir")
    let ensureCalls = 0
    ;(bridge as any).ensureAcpSession = async () => {
      ensureCalls++
      throw new Error("must not start agy")
    }
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const prompt = [{ role: "user", content: [{ type: "text", text: "Summarize the conversation" }] }]
    for (const kind of ["compaction", "generate", "title"]) {
      const res = await lm.doStream({
        prompt,
        headers: { "x-opencode-session-id": "aux-sess", "x-opencode-request-kind": kind },
      } as any)
      const parts = await readAllParts(res.stream)
      expect(parts.some((p) => p.type === "error")).toBe(false)
      expect(parts.find((p) => p.type === "finish")?.providerMetadata?.["oc-agy"]?.localStatus).toBe(true)
    }
    expect(ensureCalls).toBe(0)
    const primary = { "x-opencode-session-id": "aux-sess", "x-opencode-request-kind": "primary" }
    for (const input of [
      { prompt, headers: { "x-opencode-session-id": "aux-sess" } },
      { prompt, headers: { "x-opencode-request-kind": "primary" } },
      { prompt: [], headers: primary },
      { prompt: [...prompt, { role: "tool", content: [] }], headers: primary },
      { prompt: [{ role: "user", content: [{ type: "text", text: "The server restarted while you were working. Continue." }] }], headers: primary },
      { prompt, headers: primary, abortSignal: AbortSignal.abort() },
    ]) {
      const parts = await readAllParts((await lm.doStream(input as any)).stream)
      expect(parts.at(-1).providerMetadata["oc-agy"].localStatus).toBe(true)
    }
    expect(ensureCalls).toBe(0)
    await bridge.disposeAll()
  })

  test("the bridge spawns agy with its own sign-in method", async () => {
    const seen: any[] = []
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      auth: { method: "gemini-api-key", apiKey: "k" },
      createProc: (opts) => {
        seen.push(opts.auth)
        return {
          initialize: async () => ({}),
          authenticate: async () => ({}),
          newSession: async () => ({ sessionId: "acp-auth" }),
          resumeSession: async () => undefined,
          setModel: async () => {},
          setMode: async () => {},
          setConfigOption: async () => {},
          closeSession: async () => {},
          notifyCancel: () => {},
          cancel: async () => {},
          prompt: async () => ({ stopReason: "end_turn" }),
          dispose: async () => {},
          isClosed: false,
        } as any
      },
    })
    expect(bridge.getState("auth-sess").authMethod).toBe("Gemini API key")
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const res = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
      headers: { "x-opencode-session-id": "auth-sess", "x-opencode-request-kind": "primary" },
    } as any)
    await readAllParts(res.stream)
    expect(seen).toEqual([{ method: "gemini-api-key", apiKey: "k" }])
    await bridge.disposeAll()
  })

  test("a session with another model's replies previews locally before anything reaches agy", async () => {
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir")
    const state = bridge.getState("locked-sess")
    expect(state.authMethod).toBe("Google account")
    expect("codeModeEnabled" in state).toBe(false)

    let ensureCalls = 0
    let promptCalls = 0
    ;(bridge as any).ensureAcpSession = async () => {
      ensureCalls++
      return {
        proc: {
          setModel: async () => {},
          setConfigOption: async () => {},
          prompt: async () => {
            promptCalls++
            return { stopReason: "end_turn" }
          },
        },
        acpSessionId: "acp-x",
        resumeLost: false,
      }
    }

    const lm = bridge.createLanguageModel("gemini-4-neon")
    const res = await lm.doStream({
      prompt: [
        { role: "user", content: [{ type: "text", text: "hello" }] },
        { role: "assistant", content: [{ type: "text", text: "foreign reply" }] },
        { role: "user", content: [{ type: "text", text: "continue in ACP" }] },
      ],
      headers: { "x-opencode-session-id": "locked-sess", "x-opencode-request-kind": "primary" },
    } as any)
    const parts = await readAllParts(res.stream)
    const finish = parts.find((p) => p.type === "finish")
    expect(finish?.finishReason?.raw).toBe("foreign_history")
    const text = parts.filter((p) => p.type === "text-delta").map((p) => p.delta).join("")
    expect(text).toContain("Review before sending to **oc-agy**")
    expect(text).toContain("Next request: continue in ACP")
    expect(ensureCalls).toBe(0)
    expect(promptCalls).toBe(0)
    await bridge.disposeAll()
  })

  test("lock ignores plugin notices and compaction placeholders, not other models", () => {
    const user = (text: string) => ({ role: "user", content: [{ type: "text", text }] })
    const local = {
      role: "assistant",
      content: [
        { type: "text", text: "cooldown 12s", providerMetadata: { "antigravity-acp": { localStatus: true } } },
      ],
    }
    const compacted = { role: "assistant", content: [{ type: "text", text: "[Prior assistant step]" }] }
    const summary = {
      role: "assistant",
      content: [{ type: "text", text: "[Prior conversation summary]\nsummary text" }],
    }
    expect(hasNonAcpAssistantHistory([user("a"), local, user("b")] as any)).toBe(false)
    expect(hasNonAcpAssistantHistory([user("a"), compacted, summary, user("b")] as any)).toBe(false)
    // Text that merely starts like a placeholder is still another model's reply.
    expect(
      hasNonAcpAssistantHistory([
        user("a"),
        { role: "assistant", content: [{ type: "text", text: "[Prior assistant step] and more" }] },
        user("b"),
      ] as any),
    ).toBe(true)
  })

  test("buildAgySpawnEnv drops ambient credentials and sets only the selected method's", () => {
    const ambient = {
      GEMINI_API_KEY: "ambient-gemini",
      GOOGLE_API_KEY: "ambient-google",
      GOOGLE_APPLICATION_CREDENTIALS: "/creds.json",
      GOOGLE_CLOUD_PROJECT: "ambient-proj",
      GOOGLE_CLOUD_LOCATION: "ambient-loc",
      GOOGLE_GENAI_USE_VERTEXAI: "true",
      ANTIGRAVITY_ACP_API_KEY: "plugin-key",
      OTHER: "keep",
    } as any

    const personal = buildAgySpawnEnv({ method: "oauth-personal" }, ambient, "linux")
    for (const k of [
      "GEMINI_API_KEY",
      "GOOGLE_API_KEY",
      "GOOGLE_APPLICATION_CREDENTIALS",
      "GOOGLE_CLOUD_PROJECT",
      "GOOGLE_CLOUD_LOCATION",
      "GOOGLE_GENAI_USE_VERTEXAI",
      "ANTIGRAVITY_ACP_API_KEY",
    ]) {
      expect(personal[k]).toBeUndefined()
    }
    expect(personal.OTHER).toBe("keep")

    const key = buildAgySpawnEnv({ method: "gemini-api-key", apiKey: "selected" }, ambient, "linux")
    expect(key.GEMINI_API_KEY).toBe("selected")
    expect(key.GOOGLE_API_KEY).toBeUndefined()

    const adc = buildAgySpawnEnv(
      { method: "agent-platform", gcpProject: "proj", gcpLocation: "us-central1" },
      ambient,
      "linux",
    )
    expect(adc.GOOGLE_APPLICATION_CREDENTIALS).toBe("/creds.json")
    expect(adc.GOOGLE_CLOUD_PROJECT).toBe("proj")
    expect(adc.GOOGLE_CLOUD_LOCATION).toBe("us-central1")
    expect(adc.GEMINI_API_KEY).toBeUndefined()

    const platformKey = buildAgySpawnEnv({ method: "agent-platform", apiKey: "vertex-key" }, ambient, "linux")
    expect(platformKey.GOOGLE_API_KEY).toBe("vertex-key")
    expect(platformKey.GOOGLE_APPLICATION_CREDENTIALS).toBeUndefined()
    expect(platformKey.GOOGLE_CLOUD_PROJECT).toBeUndefined()

    const business = buildAgySpawnEnv(
      { method: "oauth-business", gcpProject: "biz", gcpLocation: "global" },
      ambient,
      "linux",
    )
    expect(business.GOOGLE_CLOUD_PROJECT).toBe("biz")
    expect(business.GEMINI_API_KEY).toBeUndefined()
  })

  test("a lost resume sends only the latest prompt and tells the user once", async () => {
    const acpPrompt = [
      { role: "user", content: [{ type: "text", text: "First ACP question" }] },
      {
        role: "assistant",
        content: [{ type: "text", text: "ACP answer one" }],
        providerOptions: { "antigravity-acp": { acp: true } },
      },
      { role: "user", content: [{ type: "text", text: "Follow-up in ACP" }] },
    ] as any

    async function run(prompt: any, resumeLost: boolean) {
      const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir")
      let capturedPrompt: any[] | undefined
      ;(bridge as any).ensureAcpSession = async () => ({
        proc: {
          setModel: async () => {},
          setConfigOption: async () => {},
          prompt: async (_sid: string, p: any[]) => {
            capturedPrompt = p
            return { stopReason: "end_turn" }
          },
        },
        acpSessionId: "acp-new",
        resumeLost,
      })
      const lm = bridge.createLanguageModel("gemini-4-neon")
      const res = await lm.doStream({ prompt, headers: { "x-opencode-session-id": "resume-sess", "x-opencode-request-kind": "primary" } } as any)
      const parts = await readAllParts(res.stream)
      await bridge.disposeAll()
      return { capturedPrompt, parts }
    }

    const lost = await run(acpPrompt, true)
    expect(lost.capturedPrompt).toEqual([{ type: "text", text: "Follow-up in ACP" }])
    expect(JSON.stringify(lost.capturedPrompt)).not.toContain("ACP answer one")
    const notice = lost.parts.filter((p) => p.type === "text-delta").map((p) => p.delta).join("")
    expect(notice).toContain(RESUME_LOST_NOTICE.trim())
    const noticeStart = lost.parts.find((p) => p.type === "text-start")
    expect(noticeStart?.providerMetadata?.["oc-agy"]?.localStatus).toBe(true)

    // A brand-new conversation has nothing to lose: no notice.
    const fresh = await run([{ role: "user", content: [{ type: "text", text: "Hello fresh thread" }] }], true)
    expect(fresh.capturedPrompt).toEqual([{ type: "text", text: "Hello fresh thread" }])
    expect(fresh.parts.some((p) => p.type === "text-delta")).toBe(false)

    // A resumed session gets no notice either.
    const resumed = await run(acpPrompt, false)
    expect(resumed.parts.some((p) => p.type === "text-delta")).toBe(false)
  })

  test("concurrent starters join one in-flight start; invalidation yields exactly one retry install", async () => {
    const factoryCalls: any[] = []
    let openFirstInit!: () => void
    const makeFakeProc = () => {
      const callIndex = factoryCalls.length
      const state = { disposed: false, closed: false }
      let resolveFirstInit!: () => void
      const firstGate = new Promise<void>((r) => {
        resolveFirstInit = r
      })
      if (callIndex === 0) openFirstInit = () => resolveFirstInit()
      const fake: any = {
        get disposed() {
          return state.disposed
        },
        get isClosed() {
          return state.closed
        },
        initialize: () => (callIndex === 0 ? firstGate : Promise.resolve()),
        authenticate: async () => ({}),
        newSession: async () => ({ sessionId: `acp-fan-${callIndex}` }),
        resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
        setMode: async () => {},
        setConfigOption: async () => {},
        closeSession: async () => {},
        notifyCancel: () => {},
        cancel: async () => {},
        dispose: async () => {
          state.disposed = true
          state.closed = true
        },
      }
      factoryCalls.push(fake)
      return fake
    }
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => makeFakeProc(),
    })
    const s = (bridge as any).getOrCreateSession("fan-sess")

    // Two concurrent starters while the first initialize is gated: single spawn.
    const p1 = (bridge as any).ensureAcpSession(s)
    const p2 = (bridge as any).ensureAcpSession(s)
    await new Promise((r) => setTimeout(r, 20))
    expect(factoryCalls.length).toBe(1)

    // Invalidate mid-flight via a real reset (bumps generation, awaits the lock).
    const pr = bridge.resetSession("fan-sess")
    expect((bridge as any).getOrCreateSession("fan-sess").startGeneration).toBe(1)
    openFirstInit()
    await pr
    const [r1, r2] = await Promise.all([p1, p2])

    // Exactly one retry install; the stale proc was disposed, never installed.
    expect(factoryCalls.length).toBe(2)
    expect(factoryCalls[0].disposed).toBe(true)
    expect(factoryCalls[1].disposed).toBe(false)
    expect(r1.proc).toBe(factoryCalls[1])
    expect(r2.proc).toBe(factoryCalls[1])
    expect(r1.acpSessionId).toBe("acp-fan-1")
    expect((bridge as any).getOrCreateSession("fan-sess").proc).toBe(factoryCalls[1])
    // No orphan procs: only the installed one remains tracked.
    expect((bridge as any).activeProcs.size).toBe(1)
    expect((bridge as any).activeProcs.has(factoryCalls[1])).toBe(true)
    await bridge.disposeAll()
  })

  test("warmSession(sessionID) pre-warms so the first turn reuses it without a second spawn", async () => {
    const factoryCalls: any[] = []
    const makeFakeProc = () => {
      const state = { disposed: false, closed: false, prompts: [] as any[] }
      const fake: any = {
        get disposed() {
          return state.disposed
        },
        get isClosed() {
          return state.closed
        },
        initialize: async () => ({}),
        authenticate: async () => ({}),
        newSession: async () => ({ sessionId: "acp-warm-1" }),
        resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
        setModel: async () => {},
        setMode: async () => {},
        setConfigOption: async () => {},
        closeSession: async () => {},
        notifyCancel: () => {},
        cancel: async () => {},
        prompt: async (_sid: string, prompt: any[]) => {
          state.prompts.push(prompt)
          return { stopReason: "end_turn" }
        },
        dispose: async () => {
          state.disposed = true
          state.closed = true
        },
        _prompts: state.prompts,
      }
      factoryCalls.push(fake)
      return fake
    }
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => makeFakeProc(),
    })

    const st = await bridge.warmSession("ses-warm-1")
    expect(st.sessionID).toBe("ses-warm-1")
    await waitFor(() => (bridge as any).getOrCreateSession("ses-warm-1").proc !== undefined)
    expect(factoryCalls.length).toBe(1)
    expect(bridge.getState("ses-warm-1").connected).toBe(true)

    // First real turn must reuse the warmed session — no second spawn.
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const res = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hello warmed ACP" }] }],
      headers: { "x-opencode-session-id": "ses-warm-1", "x-opencode-request-kind": "primary" },
    } as any)
    const parts = await readAllParts(res.stream)
    expect(parts.some((p) => p.type === "error")).toBe(false)
    expect(parts.find((p) => p.type === "finish")?.finishReason?.unified).toBe("stop")
    expect(factoryCalls.length).toBe(1)
    expect(factoryCalls[0]._prompts).toHaveLength(1)
    await bridge.disposeAll()
  })

  test("warmSession('') parks a spare that the first real session claims; disposeAll cleans unclaimed spares", async () => {
    const factoryCalls: any[] = []
    const makeFakeProc = () => {
      const state = { disposed: false, closed: false, prompts: [] as any[] }
      const fake: any = {
        get disposed() {
          return state.disposed
        },
        get isClosed() {
          return state.closed
        },
        initialize: async () => ({}),
        authenticate: async () => ({}),
        newSession: async () => ({ sessionId: "acp-claimed-1" }),
        resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
        setMode: async () => {},
        setConfigOption: async () => {},
        closeSession: async () => {},
        notifyCancel: () => {},
        cancel: async () => {},
        prompt: async (_sid: string, prompt: any[]) => {
          state.prompts.push(prompt)
          return { stopReason: "end_turn" }
        },
        dispose: async () => {
          state.disposed = true
          state.closed = true
        },
        _prompts: state.prompts,
      }
      factoryCalls.push(fake)
      return fake
    }
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => makeFakeProc(),
    })

    await bridge.warmSession("")
    await waitFor(() => (bridge as any).warmSpare?.proc !== undefined)
    expect(factoryCalls.length).toBe(1)
    const spare = factoryCalls[0]
    expect(spare.disposed).toBe(false)

    // First real turn with a fresh ses_... id claims the spare — no new spawn.
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const res = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "first message in new tab" }] }],
      headers: { "x-opencode-session-id": "ses-claim-1", "x-opencode-request-kind": "primary" },
    } as any)
    const parts = await readAllParts(res.stream)
    expect(parts.some((p) => p.type === "error")).toBe(false)
    expect(parts.find((p) => p.type === "finish")?.finishReason?.unified).toBe("stop")
    expect(factoryCalls.length).toBe(1)
    expect((bridge as any).warmSpare).toBeUndefined()
    expect((bridge as any).getOrCreateSession("ses-claim-1").proc).toBe(spare)
    expect(spare._prompts).toHaveLength(1)

    // Park another spare, then dispose: the unclaimed spare must be disposed, zero leaks.
    await bridge.warmSession("")
    await waitFor(() => (bridge as any).warmSpare?.proc !== undefined)
    expect(factoryCalls.length).toBe(2)
    const spare2 = factoryCalls[1]
    await bridge.disposeAll()
    expect(spare2.disposed).toBe(true)
    expect((bridge as any).warmSpare).toBeUndefined()
    expect((bridge as any).activeProcs.size).toBe(0)
  })

  test("warmSession stays quiet during circuit-breaker cooldown", async () => {
    let spawns = 0
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => {
        spawns++
        throw new Error("must not spawn during cooldown")
      },
    })
    ;(bridge as any).tripCircuitBreaker("RESOURCE_EXHAUSTED (code 429)")
    expect(bridge.isCircuitOpen()).toBe(true)
    await bridge.warmSession("ses-cool-1")
    await bridge.warmSession("")
    expect(spawns).toBe(0)
    await bridge.disposeAll()
  })

  test("warmSession does not reinstall after a reset invalidates it", async () => {
    const factoryCalls: any[] = []
    let openInit!: () => void
    const makeFakeProc = () => {
      const callIndex = factoryCalls.length
      const state = { disposed: false, closed: false }
      let resolveInit!: () => void
      const gate = new Promise<void>((r) => {
        resolveInit = r
      })
      if (callIndex === 0) openInit = () => resolveInit()
      const fake: any = {
        get disposed() {
          return state.disposed
        },
        get isClosed() {
          return state.closed
        },
        initialize: () => (callIndex === 0 ? gate : Promise.resolve()),
        authenticate: async () => ({}),
        newSession: async () => ({ sessionId: `acp-warm-${callIndex}` }),
        resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
        setMode: async () => {},
        setConfigOption: async () => {},
        closeSession: async () => {},
        notifyCancel: () => {},
        cancel: async () => {},
        dispose: async () => {
          state.disposed = true
          state.closed = true
        },
      }
      factoryCalls.push(fake)
      return fake
    }
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => makeFakeProc(),
    })

    // Kick off a background warm, then reset while it is still starting.
    const warmP = bridge.warmSession("ses-quiet-1")
    await waitFor(() => factoryCalls.length === 1)
    const resetP = bridge.resetSession("ses-quiet-1")
    expect((bridge as any).getOrCreateSession("ses-quiet-1").startGeneration).toBe(1)
    // Let the stale warm proceed: it must dispose itself and NOT reinstall.
    openInit()
    await resetP
    await warmP
    await new Promise((r) => setTimeout(r, 50))
    expect(factoryCalls.length).toBe(1)
    expect(factoryCalls[0].disposed).toBe(true)
    expect((bridge as any).getOrCreateSession("ses-quiet-1").proc).toBeUndefined()
    expect(bridge.getState("ses-quiet-1").connected).toBe(false)
    await bridge.disposeAll()
  })

  test("quotaBucketForModel maps models to their upstream quota pools", () => {
    expect(quotaBucketForModel("claude-opus-5-5")).toBe("claude-gpt")
    expect(quotaBucketForModel("claude-sonnet-5-5")).toBe("claude-gpt")
    expect(quotaBucketForModel("claude-opus-5-5-medium")).toBe("claude-gpt")
    expect(quotaBucketForModel("gpt-oss-120b-medium")).toBe("claude-gpt")
    expect(quotaBucketForModel("gemini-4-neon")).toBe("gemini")
    expect(quotaBucketForModel("gemini-4-hydrogen-high")).toBe("gemini")
    expect(quotaBucketForModel("gemini-pro-orchestrator-neon")).toBe("gemini")
    expect(quotaBucketForModel("gemini-3.8-flash")).toBe("gemini")
    expect(quotaBucketForModel("some-future-model")).toBe("other")
    expect(quotaBucketForModel("")).toBe("other")
  })

  test("quota trip on claude blocks its pool but preserves the session; gemini proceeds immediately", async () => {
    const factoryCalls: any[] = []
    let failNextPrompt: Error | undefined = new Error(
      "API error (attempt 1): RESOURCE_EXHAUSTED (code 429): Individual quota reached",
    )
    const makeFakeProc = () => {
      const state = { disposed: false, closed: false, prompts: [] as any[], setModels: [] as string[] }
      const fake: any = {
        get disposed() {
          return state.disposed
        },
        get isClosed() {
          return state.closed
        },
        initialize: async () => ({}),
        authenticate: async () => ({}),
        newSession: async () => ({ sessionId: "acp-quota-1" }),
        resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
        setModel: async (sid: string, modelId: string) => {
          state.setModels.push(modelId)
        },
        setMode: async () => {},
        setConfigOption: async () => {},
        closeSession: async () => {},
        notifyCancel: () => {},
        cancel: async () => {},
        prompt: async (_sid: string, prompt: any[]) => {
          state.prompts.push(prompt)
          if (failNextPrompt) {
            const err = failNextPrompt
            failNextPrompt = undefined
            throw err
          }
          return { stopReason: "end_turn" }
        },
        dispose: async () => {
          state.disposed = true
          state.closed = true
        },
        _state: state,
      }
      factoryCalls.push(fake)
      return fake
    }
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => makeFakeProc(),
    })

    // Turn 1 on claude-opus-5-5 hits pool quota.
    const lmClaude = bridge.createLanguageModel("claude-opus-5-5")
    const res1 = await lmClaude.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hello claude" }] }],
      headers: { "x-opencode-session-id": "ses-quota-1", "x-opencode-request-kind": "primary" },
    } as any)
    const parts1 = await readAllParts(res1.stream)
    expect(parts1.some((p) => p.type === "error")).toBe(false)
    expect(parts1.find((p) => p.type === "finish")?.finishReason?.unified).toBe("stop")
    const text1 = parts1.filter((p) => p.type === "text-delta").map((p) => p.delta).join("")
    expect(text1).toContain("quota")
    expect(factoryCalls.length).toBe(1)

    // Proc, session id, and storage all survive a pool-quota halt.
    const s = (bridge as any).getOrCreateSession("ses-quota-1")
    expect(s.proc).toBe(factoryCalls[0])
    expect(s.proc.isClosed).toBe(false)
    expect(s.acpSessionId).toBe("acp-quota-1")
    expect(factoryCalls[0].disposed).toBe(false)
    expect(await (bridge as any).runStorageGet("ses-quota-1")).toBe("acp-quota-1")

    // Same-pool retry is gated without spawning or prompting.
    const promptsBefore = factoryCalls[0]._state.prompts.length
    const lmSonnet = bridge.createLanguageModel("claude-sonnet-5-5")
    const resBlocked = await lmSonnet.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hello sonnet" }] }],
      headers: { "x-opencode-session-id": "ses-quota-1", "x-opencode-request-kind": "primary" },
    } as any)
    const blockedParts = await readAllParts(resBlocked.stream)
    expect(blockedParts.find((p) => p.type === "finish")?.finishReason?.raw).toBe("circuit_open")
    expect(factoryCalls.length).toBe(1)
    expect(factoryCalls[0]._state.prompts.length).toBe(promptsBefore)
    // Session-bucket cooldown is exposed for the GUI banner.
    expect(bridge.getState("ses-quota-1").cooldownUntil).toBeGreaterThan(Date.now())

    // Other pool proceeds immediately on the SAME live session.
    const lmGemini = bridge.createLanguageModel("gemini-4-hydrogen")
    // OpenCode sends the accumulated history; the earlier messages are kept.
    const resOk = await lmGemini.doStream({
      prompt: [
        { role: "user", content: [{ type: "text", text: "hello claude" }] },
        { role: "user", content: [{ type: "text", text: "hello sonnet" }] },
        { role: "user", content: [{ type: "text", text: "hello gemini" }] },
      ],
      headers: { "x-opencode-session-id": "ses-quota-1", "x-opencode-request-kind": "primary" },
    } as any)
    const okParts = await readAllParts(resOk.stream)
    expect(okParts.some((p) => p.type === "error")).toBe(false)
    expect(okParts.find((p) => p.type === "finish")?.finishReason?.unified).toBe("stop")
    expect(factoryCalls.length).toBe(1)
    expect((bridge as any).getOrCreateSession("ses-quota-1").proc).toBe(factoryCalls[0])
    expect(factoryCalls[0]._state.prompts.length).toBe(promptsBefore + 1)
    expect(factoryCalls[0]._state.setModels).toContain("gemini-4-hydrogen-high")
    await bridge.disposeAll()
  })

  test("fatal 403 trips the global breaker and tears the session down", async () => {
    const factoryCalls: any[] = []
    const makeFakeProc = () => {
      const state = { disposed: false, closed: false, prompts: [] as any[] }
      const fake: any = {
        get disposed() {
          return state.disposed
        },
        get isClosed() {
          return state.closed
        },
        initialize: async () => ({}),
        authenticate: async () => ({}),
        newSession: async () => ({ sessionId: "acp-fatal-1" }),
        resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
        setModel: async () => {},
        setMode: async () => {},
        setConfigOption: async () => {},
        closeSession: async () => {},
        notifyCancel: () => {},
        cancel: async () => {},
        killImmediate: () => {
          state.closed = true
        },
        prompt: async () => {
          throw new Error("API error (attempt 1): PERMISSION_DENIED (code 403): access denied")
        },
        dispose: async () => {
          state.disposed = true
          state.closed = true
        },
      }
      factoryCalls.push(fake)
      return fake
    }
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => makeFakeProc(),
    })

    const lm = bridge.createLanguageModel("gemini-4-neon")
    const res = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
      headers: { "x-opencode-session-id": "ses-fatal-1", "x-opencode-request-kind": "primary" },
    } as any)
    const parts = await readAllParts(res.stream)
    expect(parts.some((p) => p.type === "error")).toBe(false)
    expect(parts.find((p) => p.type === "finish")?.finishReason?.raw).toBe("api_error_halted")

    // Global path kills the proc and keeps the stored conversation for a later resume.
    const s = (bridge as any).getOrCreateSession("ses-fatal-1")
    expect(s.proc).toBeUndefined()
    expect(s.acpSessionId).toBeUndefined()
    expect(factoryCalls[0].isClosed).toBe(true)
    expect(await (bridge as any).runStorageGet("ses-fatal-1")).toBe("acp-fatal-1")
    expect(bridge.getState("ses-fatal-1").cooldownUntil).toBeGreaterThan(Date.now())

    // Global cooldown blocks every pool — the turn never reaches prompt.
    const resBlocked = await bridge.createLanguageModel("claude-opus-5-5").doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hello again" }] }],
      headers: { "x-opencode-session-id": "ses-fatal-1", "x-opencode-request-kind": "primary" },
    } as any)
    const blockedParts = await readAllParts(resBlocked.stream)
    expect(blockedParts.find((p) => p.type === "finish")?.finishReason?.raw).toBe("circuit_open")
    expect(factoryCalls.length).toBe(1)
    await bridge.disposeAll()
  })

  test("sanitizes synthetic restart and cross-provider parts safely", () => {
    expect(
      isSyntheticRestartAfterError([
        {
          role: "assistant",
          content: [{ type: "text", text: "Antigravity ACP halted immediately after 1st upstream error" }],
        },
        {
          role: "user",
          content: [{ type: "text", text: "The server restarted while you were working. Continue." }],
        },
      ] as any),
    ).toBe(true)

    const nonAcpMsgs = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            name: "acp_bash",
            input: { command: "ls" },
            providerExecuted: true,
            providerMetadata: { "antigravity-acp": { acp: true } },
          },
        ],
      },
    ]
    sanitizeForNonAcpModel(nonAcpMsgs)
    expect(nonAcpMsgs[0].content[0].type).toBe("text")

    const acpMsgs = [
      {
        role: "assistant",
        content: [
          { type: "compaction", text: "Summary" },
          { type: "effort", value: "high" },
        ],
      },
    ]
    sanitizeForAcpModel(acpMsgs)
    expect(acpMsgs[0].content).toHaveLength(1)
    expect(acpMsgs[0].content[0].type).toBe("text")
  })
})

describe("Session start races, resume and settling prompts", () => {
  const SESSION_KEY_PREFIX = "antigravity-acp:session:"

  function makeIdleFakeProc(onPrompt?: (prompt: any[]) => Promise<any>) {
    const state = {
      disposed: false,
      closed: false,
      prompts: [] as any[],
      setModels: [] as string[],
    }
    const fake: any = {
      get disposed() {
        return state.disposed
      },
      get isClosed() {
        return state.closed
      },
      initialize: async () => ({}),
      authenticate: async () => ({}),
      newSession: async () => ({ sessionId: `acp-test-${Math.random().toString(36).slice(2, 8)}` }),
      resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
      setModel: async (_sid: string, modelId: string) => {
        state.setModels.push(modelId)
      },
      setMode: async () => {},
      setConfigOption: async () => {},
      closeSession: async () => {},
      notifyCancel: () => {},
      cancel: async () => {},
      prompt: async (_sid: string, prompt: any[]) => {
        state.prompts.push(prompt)
        if (onPrompt) return onPrompt(prompt)
        return { stopReason: "end_turn" }
      },
      dispose: async () => {
        state.disposed = true
        state.closed = true
      },
      _state: state,
    }
    return fake
  }

  test("stale-start retry waits for reset cleanup before reading storage", async () => {
    const events: string[] = []
    const SESSION_ID = "ses-race-barrier"
    const SESSION_KEY = `${SESSION_KEY_PREFIX}${SESSION_ID}`
    let releaseRemove!: () => void
    const removeGate = new Promise<void>((r) => {
      releaseRemove = r
    })
    const ctx = makeMockCtx({ [SESSION_KEY]: "acp-stale" })
    const rawGet = ctx.storage.get.bind(ctx.storage)
    const rawRemove = ctx.storage.remove.bind(ctx.storage)
    ctx.storage.get = ((key: string) => {
      if (String(key) === SESSION_KEY) events.push(`get:${key}`)
      return rawGet(key)
    }) as any
    ctx.storage.remove = ((key: string) => {
      if (String(key) !== SESSION_KEY) return rawRemove(key)
      return Effect.promise(async () => {
        events.push(`remove-start:${key}`)
        await removeGate
        events.push(`remove-end:${key}`)
        await Effect.runPromise(rawRemove(key) as Effect.Effect<unknown>)
      }) as any
    }) as any

    const factoryCalls: any[] = []
    let openInit!: () => void
    const bridge = new SessionBridgeManager(ctx, "/tmp/acp-test-dir", {
      createProc: () => {
        const callIndex = factoryCalls.length
        const state = { disposed: false, closed: false }
        let resolveInit!: () => void
        const gate = new Promise<void>((r) => {
          resolveInit = r
        })
        if (callIndex === 0) openInit = () => resolveInit()
        const fake: any = {
          get disposed() {
            return state.disposed
          },
          get isClosed() {
            return state.closed
          },
          initialize: () => (callIndex === 0 ? gate : Promise.resolve()),
          authenticate: async () => ({}),
          newSession: async () => ({ sessionId: `acp-race-${callIndex}` }),
          resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
          setMode: async () => {},
          setConfigOption: async () => {},
          closeSession: async () => {},
          notifyCancel: () => {},
          cancel: async () => {},
          prompt: async () => ({ stopReason: "end_turn" }),
          dispose: async () => {
            state.disposed = true
            state.closed = true
          },
        }
        factoryCalls.push(fake)
        return fake
      },
    })

    // Start 1 parks at initialize; a reset invalidates it mid-flight.
    const s = (bridge as any).getOrCreateSession(SESSION_ID)
    const startP = (bridge as any).ensureAcpSession(s)
    await waitFor(() => factoryCalls.length === 1)
    const resetP = bridge.resetSession(SESSION_ID)
    expect((bridge as any).getOrCreateSession(SESSION_ID).startGeneration).toBe(1)
    openInit()
    await new Promise((r) => setTimeout(r, 50))
    // The stale start disposed itself; the retry is parked on the reset
    // barrier — no second spawn, and storage hasn't been read yet.
    expect(factoryCalls.length).toBe(1)
    expect(factoryCalls[0].disposed).toBe(true)
    expect(events.filter((e) => e === `get:${SESSION_KEY}`).length).toBe(0)
    expect(events).toContain(`remove-start:${SESSION_KEY}`)
    // Release cleanup; the retry may now read storage and spawn fresh.
    releaseRemove()
    const ensured = await startP
    await resetP
    expect(factoryCalls.length).toBe(2)
    expect(ensured.proc).toBe(factoryCalls[1])
    expect((bridge as any).getOrCreateSession(SESSION_ID).proc).toBe(factoryCalls[1])
    const readIdx = events.findIndex((e) => e === `get:${SESSION_KEY}`)
    const removeEndIdx = events.indexOf(`remove-end:${SESSION_KEY}`)
    expect(removeEndIdx).toBeGreaterThanOrEqual(0)
    expect(readIdx).toBeGreaterThan(removeEndIdx)
    await bridge.disposeAll()
  })

  test("concurrent cooldown loads share one in-flight read", async () => {
    const getCalls: string[] = []
    let releaseReads!: () => void
    const readGate = new Promise<void>((r) => {
      releaseReads = r
    })
    const ctx = makeMockCtx({
      "antigravity-acp:cooldown:global": { until: Date.now() + 60_000, reason: "test-quota" },
    })
    const rawGet = ctx.storage.get.bind(ctx.storage)
    ctx.storage.get = ((key: string) => {
      getCalls.push(String(key))
      return Effect.promise(async () => {
        await readGate
        return await Effect.runPromise(rawGet(key))
      }) as any
    }) as any
    let spawns = 0
    const bridge = new SessionBridgeManager(ctx, "/tmp/acp-test-dir", {
      createProc: (() => {
        spawns++
        throw new Error("must not spawn during cooldown")
      }) as any,
    })
    const p1 = bridge.warmSession("ses-shared-a")
    const p2 = bridge.warmSession("ses-shared-b")
    await new Promise((r) => setTimeout(r, 50))
    // Both wait on the same in-flight load: no proc spawned while hydrating.
    expect(spawns).toBe(0)
    releaseReads()
    const [s1, s2] = await Promise.all([p1, p2])
    expect(s1.cooldownUntil).not.toBeNull()
    expect(s2.cooldownUntil).not.toBeNull()
    // Exactly one read pass over the 4 cooldown buckets.
    expect(getCalls.filter((k) => k.startsWith("antigravity-acp:cooldown")).length).toBe(4)
    await bridge.disposeAll()
  })

  test("idle warmed sessions are LRU-capped; active turns are never evicted", async () => {
    const factoryCalls: any[] = []
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => {
        const fake = makeIdleFakeProc()
        factoryCalls.push(fake)
        return fake as any
      },
    })
    for (const sid of ["w1", "w2", "w3"]) {
      await bridge.warmSession(sid)
      await waitFor(() => bridge.getState(sid).connected)
    }
    // Cap is 2: the oldest idle session was torn down.
    await waitFor(() => factoryCalls[0].disposed)
    expect(bridge.getState("w1").connected).toBe(false)
    expect(bridge.getState("w2").connected).toBe(true)
    expect(bridge.getState("w3").connected).toBe(true)
    // Pin w2 with an active turn: eviction must skip it.
    ;(bridge as any).getOrCreateSession("w2").activeTurn = { bufferedParts: [] } as any
    for (const sid of ["w4", "w5"]) {
      await bridge.warmSession(sid)
      await waitFor(() => bridge.getState(sid).connected)
    }
    await waitFor(() => factoryCalls[3].disposed)
    expect(bridge.getState("w2").connected).toBe(true)
    expect(factoryCalls[1].disposed).toBe(false)
    expect(bridge.getState("w5").connected).toBe(true)
    expect(bridge.getState("w4").connected).toBe(false)
    expect(factoryCalls[3].disposed).toBe(true)
    expect(factoryCalls[2].disposed).toBe(true)
    ;(bridge as any).getOrCreateSession("w2").activeTurn = undefined
    await bridge.disposeAll()
  })

  test("unused processes stop after the idle timeout and resume the same conversation", async () => {
    const SESSION_ID = "ses-idle-stop"
    const procs: any[] = []
    const resumed: string[] = []
    let releaseDispose!: () => void
    const disposeGate = new Promise<void>((resolve) => { releaseDispose = resolve })
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => {
        const fake = makeIdleFakeProc()
        const dispose = fake.dispose
        if (procs.length === 0) fake.dispose = async () => { await dispose(); await disposeGate }
        fake.resumeSession = async (params: any) => {
          resumed.push(params.sessionId)
          return { sessionId: params.sessionId }
        }
        procs.push(fake)
        return fake as any
      },
    })
    const b = bridge as any
    const s = b.getOrCreateSession(SESSION_ID)
    const { acpSessionId } = await b.ensureAcpSession(s)
    const minute = 60_000

    await b.stopIdleProcesses(0)
    await b.stopIdleProcesses(4 * minute)
    expect(procs[0].disposed).toBe(false)

    // Work in progress is never stopped and restarts the countdown.
    for (const busy of [
      { activeTurn: { bufferedParts: [] } }, { foregroundCount: 1 },
      { compactOutput: [] }, { settlingPrompt: Promise.resolve() },
    ]) {
      Object.assign(s, busy)
      await b.stopIdleProcesses(60 * minute)
      expect(procs[0].disposed).toBe(false)
      for (const key of Object.keys(busy)) s[key] = undefined
    }
    await b.stopIdleProcesses(61 * minute)
    expect(procs[0].disposed).toBe(false)

    const stopping = b.stopIdleProcesses(66 * minute)
    expect(procs[0].disposed).toBe(true)
    const next = b.ensureAcpSession(s)
    await new Promise((r) => setTimeout(r, 10))
    expect(procs).toHaveLength(1)
    releaseDispose()
    await stopping
    expect((await next).acpSessionId).toBe(acpSessionId)
    expect(resumed).toEqual([acpSessionId])
    expect(procs[1].disposed).toBe(false)
    await bridge.disposeAll()
  })

  test("a resume error that isn't about the session keeps the conversation", async () => {
    const SESSION_ID = "ses-resume-timeout"
    const ctx = makeMockCtx({ [`antigravity-acp:session:${SESSION_ID}`]: "acp-kept" })
    let fail = true
    const procs: any[] = []
    const bridge = new SessionBridgeManager(ctx, "/tmp/acp-test-dir", {
      createProc: () => {
        const fake = makeIdleFakeProc()
        fake.resumeSession = async (params: any) => {
          if (fail) throw new Error("ACP request session/resume timed out after 20000ms")
          return { sessionId: params.sessionId }
        }
        procs.push(fake)
        return fake as any
      },
    })
    const send = async () => {
      const res = await bridge.createLanguageModel("gemini-4-neon").doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
        headers: { "x-opencode-session-id": SESSION_ID, "x-opencode-request-kind": "primary" },
      } as any)
      return readAllParts(res.stream)
    }
    const failed = await send()
    expect(failed.at(-1).finishReason.raw).toBe("setup_failed")
    expect(failed.find((p) => p.type === "text-delta").delta).toContain("/agy-reset")
    expect(procs[0].disposed).toBe(true)
    expect(await (bridge as any).runStorageGet(SESSION_ID)).toBe("acp-kept")
    fail = false
    expect((await send()).at(-1).finishReason.raw).toBe("end_turn")
    expect(bridge.getState(SESSION_ID).acpSessionId).toBe("acp-kept")
    await bridge.disposeAll()
  })

  test("agy's title replaces automatic titles, never the user's", async () => {
    let title: string | undefined = "New session - 2026-12-23T09:00:00.000Z"
    const ctx = makeMockCtx()
    ctx.session.get = () => Effect.succeed({ title })
    ctx.session.update = (input: any) => Effect.sync(() => { title = input.title })
    const bridge = new SessionBridgeManager(ctx, "/tmp/acp-test-dir") as any
    const s = bridge.getOrCreateSession("ses-title")
    await bridge.applyTitle(s, "From agy")
    expect(title).toBe("From agy")
    title = "First message"
    bridge.noteAutoTitle("ses-title", title)
    await bridge.applyTitle(s, "Better title")
    expect(title).toBe("Better title")
    title = "My name"
    await bridge.applyTitle(s, "Another")
    expect(title).toBe("My name")
    await bridge.disposeAll()
  })

  test("a warm that loses the resume shows the notice on the first turn only", async () => {
    const SESSION_ID = "ses-resume-warm"
    const ctx = makeMockCtx({ [`antigravity-acp:session:${SESSION_ID}`]: "acp-stale" })
    let captured: any[] | undefined
    const bridge = new SessionBridgeManager(ctx, "/tmp/acp-test-dir", {
      createProc: () => {
        const fake = makeIdleFakeProc((prompt) => {
          captured = prompt
          return Promise.resolve({ stopReason: "end_turn" })
        })
        fake.resumeSession = async () => {
          throw new Error("Failed to read session acp-stale; retry, or load it with session/load (ACP code -32603)")
        }
        return fake as any
      },
    })
    await bridge.warmSession(SESSION_ID)
    await waitFor(() => bridge.getState(SESSION_ID).connected)
    expect((bridge as any).getOrCreateSession(SESSION_ID).pendingResumeLost).toBe(true)

    const acpPrompt = [
      { role: "user", content: [{ type: "text", text: "First ACP question" }] },
      {
        role: "assistant",
        content: [{ type: "text", text: "ACP answer one" }],
        providerOptions: { "antigravity-acp": { acp: true } },
      },
      { role: "user", content: [{ type: "text", text: "Back to ACP now" }] },
    ] as any
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const res = await lm.doStream({ prompt: acpPrompt, headers: { "x-opencode-session-id": SESSION_ID, "x-opencode-request-kind": "primary" } } as any)
    const parts = await readAllParts(res.stream)
    expect(parts.find((p) => p.type === "finish")?.finishReason?.unified).toBe("stop")
    expect(captured).toEqual([{ type: "text", text: "Back to ACP now" }])
    expect(parts.filter((p) => p.type === "text-delta").map((p) => p.delta).join("")).toContain(
      RESUME_LOST_NOTICE.trim(),
    )
    expect((bridge as any).getOrCreateSession(SESSION_ID).pendingResumeLost).toBeFalsy()

    // The second turn on the same session gets no notice.
    const res2 = await lm.doStream({ prompt: acpPrompt, headers: { "x-opencode-session-id": SESSION_ID, "x-opencode-request-kind": "primary" } } as any)
    const parts2 = await readAllParts(res2.stream)
    expect(parts2.some((p) => p.type === "text-delta")).toBe(false)
    await bridge.disposeAll()

    // Control: resume succeeds, so there is no flag.
    const ctx2 = makeMockCtx({ "antigravity-acp:session:ses-resume-ok": "acp-live" })
    const bridge2 = new SessionBridgeManager(ctx2, "/tmp/acp-test-dir", {
      createProc: () => makeIdleFakeProc(() => Promise.resolve({ stopReason: "end_turn" })) as any,
    })
    await bridge2.warmSession("ses-resume-ok")
    await waitFor(() => bridge2.getState("ses-resume-ok").connected)
    expect((bridge2 as any).getOrCreateSession("ses-resume-ok").pendingResumeLost).toBeFalsy()
    await bridge2.disposeAll()
  })

  test("file parts accept data URIs and raw inline base64, reject URLs/paths/plain text", () => {
    const rawB64 = Buffer.from("x".repeat(48)).toString("base64")
    expect(rawB64.length % 4).toBe(0)
    const paddedB64 = Buffer.from("y".repeat(47)).toString("base64")
    expect(paddedB64).toContain("=")
    const blocks = buildThinAcpPromptBlocks(
      [
        {
          role: "user",
          content: [
            { type: "text", text: "look" },
            { type: "file", data: `data:image/png;base64,${rawB64}`, mediaType: "image/png", filename: "a.png" },
            { type: "file", data: rawB64, mediaType: "image/png", filename: "b.png" },
            { type: "file", data: paddedB64, mediaType: "image/png", filename: "b2.png" },
            { type: "file", data: "https://example.com/i.png", mediaType: "image/png", filename: "c.png" },
            { type: "file", data: "http://example.com/i.png", mediaType: "image/png", filename: "c2.png" },
            { type: "file", data: "/tmp/i.png", mediaType: "image/png", filename: "d.png" },
            { type: "file", data: "hello", mediaType: "text/plain", filename: "e.txt" },
          ],
        },
      ] as any,
    )
    const images = blocks.filter((b) => b.type === "image")
    expect(images).toHaveLength(3)
    expect(images.map((b: any) => b.mimeType)).toEqual(["image/png", "image/png", "image/png"])
    const texts = blocks
      .filter((b) => b.type === "text")
      .map((b) => (b as any).text)
      .join("\n")
    expect(texts).toContain("[Attached file: c.png")
    expect(texts).toContain("[Attached file: c2.png")
    expect(texts).toContain("[Attached file: d.png")
    expect(texts).toContain("[Attached file: e.txt")
    expect(JSON.stringify(blocks)).not.toContain("https://example.com")
  })

  test("follow-up turn waits for a cancelled prompt to settle before sending a new prompt", async () => {
    const order: string[] = []
    let resolveFirst!: (v: any) => void
    const factoryCalls: any[] = []
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => {
        const fake: any = {
          get isClosed() {
            return false
          },
          initialize: async () => ({}),
          authenticate: async () => ({}),
          newSession: async () => ({ sessionId: "acp-settle-1" }),
          resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
          setModel: async () => {},
          setMode: async () => {},
          setConfigOption: async () => {},
          closeSession: async () => {},
          notifyCancel: () => {},
          cancel: async () => {},
          prompt: async () => {
            if (order.length === 0) {
              order.push("p1-sent")
              const v = await new Promise<any>((r) => {
                resolveFirst = r
              })
              order.push("p1-settled")
              return v
            }
            order.push("p2-sent")
            return { stopReason: "end_turn" }
          },
          dispose: async () => {},
        }
        factoryCalls.push(fake)
        return fake
      },
    })
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const sid = "ses-settle-order"
    const r1 = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "one" }] }],
      headers: { "x-opencode-session-id": sid, "x-opencode-request-kind": "primary" },
    } as any)
    await waitFor(() => order.length === 1)
    // Turn 2 starts while turn 1's prompt is still unsettled server-side.
    const p2 = lm.doStream({
      prompt: [
        { role: "user", content: [{ type: "text", text: "one" }] },
        { role: "user", content: [{ type: "text", text: "two" }] },
      ],
      headers: { "x-opencode-session-id": sid, "x-opencode-request-kind": "primary" },
    } as any)
    await new Promise((r) => setTimeout(r, 100))
    expect(order).toEqual(["p1-sent"])
    expect(factoryCalls.length).toBe(1)
    resolveFirst({ stopReason: "end_turn" })
    const r2 = await p2
    const parts2 = await readAllParts(r2.stream)
    expect(parts2.find((p) => p.type === "finish")?.finishReason?.unified).toBe("stop")
    expect(order).toEqual(["p1-sent", "p1-settled", "p2-sent"])
    expect(factoryCalls.length).toBe(1)
    // The superseded turn's stream terminates with an error part instead of
    // hanging forever (regression: interrupt used to orphan the controller).
    const r1parts = await readAllParts(r1.stream)
    expect(r1parts.some((p) => p.type === "error")).toBe(true)
    await bridge.disposeAll()
  })

  test("wedged prompt is torn down after the settle timeout so the next turn starts fresh", async () => {
    const factoryCalls: any[] = []
    let promptCalls = 0
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => {
        const state = { disposed: false, closed: false }
        const fake: any = {
          get disposed() {
            return state.disposed
          },
          get isClosed() {
            return state.closed
          },
          initialize: async () => ({}),
          authenticate: async () => ({}),
          newSession: async () => ({ sessionId: `acp-hang-${factoryCalls.length}` }),
          resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
          setModel: async () => {},
          setMode: async () => {},
          setConfigOption: async () => {},
          closeSession: async () => {},
          notifyCancel: () => {},
          cancel: async () => {},
          prompt: async () => {
            promptCalls++
            if (promptCalls === 1) {
              // Only the very first prompt wedges forever: the replacement
              // proc must answer normally so the follow-up turn can finish.
              await new Promise(() => {})
            }
            return { stopReason: "end_turn" }
          },
          dispose: async () => {
            state.disposed = true
            state.closed = true
          },
        }
        factoryCalls.push(fake)
        return fake
      },
    })
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const sid = "ses-settle-hang"
    const r1 = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "one" }] }],
      headers: { "x-opencode-session-id": sid, "x-opencode-request-kind": "primary" },
    } as any)
    void readAllParts(r1.stream).catch(() => {})
    const t0 = Date.now()
    const r2 = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "two" }] }],
      headers: { "x-opencode-session-id": sid, "x-opencode-request-kind": "primary" },
    } as any)
    const parts2 = await readAllParts(r2.stream)
    // Bounded wait (not forever): the wedged proc is torn down and replaced.
    expect(Date.now() - t0).toBeLessThan(10000)
    expect(parts2.find((p) => p.type === "finish")?.finishReason?.unified).toBe("stop")
    expect(factoryCalls.length).toBe(2)
    expect(factoryCalls[0].disposed).toBe(true)
    expect((bridge as any).getOrCreateSession(sid).proc).toBe(factoryCalls[1])
    expect(bridge.getState(sid).connected).toBe(true)
    await bridge.disposeAll()
  }, 15000)

  test("local status streams carry localStatus marker and don't lock the session", async () => {
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir")
    ;(bridge as any).tripCircuitBreaker("RESOURCE_EXHAUSTED (code 429)", "gemini")
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const res = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
      headers: { "x-opencode-session-id": "ses-local-marker", "x-opencode-request-kind": "primary" },
    } as any)
    const parts = await readAllParts(res.stream)
    expect(parts.find((p) => p.type === "finish")?.finishReason?.raw).toBe("circuit_open")
    for (const p of parts) {
      if (p.type === "text-start" || p.type === "text-end" || p.type === "finish") {
        expect((p as any).providerMetadata?.["oc-agy"]?.localStatus).toBe(true)
      }
    }
    await bridge.disposeAll()
    expect(
      hasNonAcpAssistantHistory([
        { role: "user", content: [{ type: "text", text: "hello" }] },
        {
          role: "assistant",
          content: [
            {
              type: "text",
              text: "Antigravity ACP cooldown active (12s remaining)",
              providerMetadata: { "antigravity-acp": { localStatus: true } },
            },
          ],
        },
        { role: "user", content: [{ type: "text", text: "now?" }] },
      ] as any),
    ).toBe(false)
  })

  test("buildAgySpawnEnv scrubs case-insensitively on win32 only", () => {
    const src = { gemini_api_key: "a", Google_Api_Key: "b", GOOGLE_APPLICATION_CREDENTIALS: "c", OTHER: "keep" } as any
    const win = buildAgySpawnEnv({ method: "oauth-personal" }, src, "win32")
    expect(win.gemini_api_key).toBeUndefined()
    expect(win.Google_Api_Key).toBeUndefined()
    expect(win.GOOGLE_APPLICATION_CREDENTIALS).toBeUndefined()
    expect(win.OTHER).toBe("keep")
    const nix = buildAgySpawnEnv({ method: "oauth-personal" }, src, "linux")
    expect(nix.gemini_api_key).toBe("a")
    expect(nix.Google_Api_Key).toBe("b")
    expect(nix.GOOGLE_APPLICATION_CREDENTIALS).toBeUndefined()
  })

})

describe("Inline file data, LRU eviction and local notices", () => {
  afterEach(() => {
    resetSharedCatalogForTests()
  })

  test("/9j/ JPEG base64 accepted, filesystem paths rejected", () => {
    // Real JPEG base64 starts with /9j/ — must be accepted as inline image bytes.
    const jpegB64 = "/9j/" + "A".repeat(28)
    expect(jpegB64.length).toBe(32)
    expect(jpegB64.length % 4).toBe(0)
    const blocks = buildThinAcpPromptBlocks(
      [
        {
          role: "user",
          content: [
            { type: "text", text: "look" },
            { type: "file", data: jpegB64, mediaType: "image/png", filename: "photo.jpg" },
            { type: "file", data: "/tmp/foo.png", mediaType: "image/png", filename: "a.png" },
            { type: "file", data: "/Users/a/b.png", mediaType: "image/png", filename: "b.png" },
            { type: "file", data: "./img.png", mediaType: "image/png", filename: "c.png" },
            { type: "file", data: "file:///tmp/x.png", mediaType: "image/png", filename: "d.png" },
            { type: "file", data: "https://example.com/i.png", mediaType: "image/png", filename: "e.png" },
          ],
        },
      ] as any,
    )
    const images = blocks.filter((b) => b.type === "image")
    expect(images).toHaveLength(1)
    expect((images[0] as any).data).toBe(jpegB64)
    const text = blocks
      .filter((b) => b.type === "text")
      .map((b) => (b as any).text)
      .join("\n")
    expect(text).toContain("[Attached file: a.png")
    expect(text).toContain("[Attached file: b.png")
    expect(text).toContain("[Attached file: c.png")
    expect(text).toContain("[Attached file: d.png")
    expect(text).toContain("[Attached file: e.png")
    expect(JSON.stringify(blocks)).not.toContain("/tmp/foo.png")
    expect(JSON.stringify(blocks)).not.toContain("https://example.com")
  })

  test("LRU eviction preserves persisted acpSessionId in storage", async () => {
    const factoryCalls: any[] = []
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => {
        const idx = factoryCalls.length
        const state = { disposed: false, closed: false }
        const fake: any = {
          get disposed() {
            return state.disposed
          },
          get isClosed() {
            return state.closed
          },
          initialize: async () => ({}),
          authenticate: async () => ({}),
          newSession: async () => ({ sessionId: `acp-lru-${idx}` }),
          resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
          setMode: async () => {},
          setConfigOption: async () => {},
          closeSession: async () => {},
          notifyCancel: () => {},
          cancel: async () => {},
          prompt: async () => ({ stopReason: "end_turn" }),
          dispose: async () => {
            state.disposed = true
            state.closed = true
          },
        }
        factoryCalls.push(fake)
        return fake
      },
    })
    for (const sid of ["lr1", "lr2", "lr3"]) {
      await bridge.warmSession(sid)
      await waitFor(() => bridge.getState(sid).connected)
    }
    await waitFor(() => factoryCalls[0].disposed)
    // Oldest proc disposed, session disconnected...
    expect(bridge.getState("lr1").connected).toBe(false)
    // ...but the persisted acpSessionId survives eviction (no resetSession wipe).
    const s1 = (bridge as any).getOrCreateSession("lr1")
    expect(s1.proc).toBeUndefined()
    expect(s1.acpSessionId).toBe("acp-lru-0")
    expect(await (bridge as any).runStorageGet("lr1")).toBe("acp-lru-0")
    expect(bridge.getState("lr2").connected).toBe(true)
    expect(bridge.getState("lr3").connected).toBe(true)
    await bridge.disposeAll()
  })

  test("foreground reservation protects against LRU eviction during setModel", async () => {
    const factoryCalls: any[] = []
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => {
        const idx = factoryCalls.length
        const state = { disposed: false, closed: false }
        const fake: any = {
          get disposed() {
            return state.disposed
          },
          get isClosed() {
            return state.closed
          },
          initialize: async () => ({}),
          authenticate: async () => ({}),
          newSession: async () => ({ sessionId: `acp-fg-${idx}` }),
          resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
          setMode: async () => {},
          setConfigOption: async () => {},
          setModel: async () => {
            await new Promise((r) => setTimeout(r, 50))
          },
          closeSession: async () => {},
          notifyCancel: () => {},
          cancel: async () => {},
          prompt: async () => ({ stopReason: "end_turn" }),
          dispose: async () => {
            state.disposed = true
            state.closed = true
          },
        }
        factoryCalls.push(fake)
        return fake
      },
    })
    await bridge.warmSession("fg1")
    await waitFor(() => bridge.getState("fg1").connected)
    await bridge.warmSession("fg2")
    await waitFor(() => bridge.getState("fg2").connected)
    // Simulate a doStream foreground reservation on the oldest session.
    const s1 = (bridge as any).getOrCreateSession("fg1")
    s1.foregroundCount = 1
    await bridge.warmSession("fg3")
    await waitFor(() => bridge.getState("fg3").connected)
    await new Promise((r) => setTimeout(r, 50))
    // fg1 reserved: eviction must skip it and take fg2 instead.
    expect(bridge.getState("fg1").connected).toBe(true)
    expect(factoryCalls[0].disposed).toBe(false)
    expect(bridge.getState("fg3").connected).toBe(true)
    await waitFor(() => factoryCalls[1].disposed)
    expect(bridge.getState("fg2").connected).toBe(false)
    // Storage for the evicted idle session is still preserved.
    expect(await (bridge as any).runStorageGet("fg2")).toBe("acp-fg-1")
    s1.foregroundCount = 0
    await bridge.disposeAll()
  })

  test("local notices never lock the session; another model's reply does", async () => {
    const local = (text: string) => ({
      role: "assistant",
      content: [
        { type: "text", text, providerMetadata: { "antigravity-acp": { localStatus: true } } },
      ],
    })
    const acpReply = (text: string) => ({
      role: "assistant",
      content: [{ type: "text", text }],
      providerOptions: { "antigravity-acp": { acp: true } },
    })
    const foreign = (text: string) => ({
      role: "assistant",
      content: [{ type: "text", text }],
    })
    const user = (text: string) => ({ role: "user", content: [{ type: "text", text }] })

    expect(hasNonAcpAssistantHistory([user("hi"), local("cooldown 12s"), user("now?")] as any)).toBe(false)
    expect(hasNonAcpAssistantHistory([user("a"), acpReply("acp one"), local("cooldown"), user("b")] as any)).toBe(
      false,
    )
    // A later Antigravity reply doesn't unlock a session another model answered in.
    expect(
      hasNonAcpAssistantHistory([user("a"), foreign("spark reply"), acpReply("acp"), user("b")] as any),
    ).toBe(true)
  })
})

describe("Attachment decoding, cooldown rechecks and warm restarts", () => {
  test("fileData rejects path-shaped and bad data-URI payloads, accepts /9j/ JPEG", () => {
    const blocks = buildThinAcpPromptBlocks(
      [
        {
          role: "user",
          content: [
            { type: "text", text: "look" },
            {
              type: "file",
              data: "/workspace/assets/screenshots/abcdef",
              mediaType: "image/png",
              filename: "path.png",
            },
            {
              type: "file",
              data: "data:image/png;base64,not base64!",
              mediaType: "image/png",
              filename: "bad.png",
            },
            { type: "file", data: `/9j/${"A".repeat(28)}`, mediaType: "image/png", filename: "photo.jpg" },
          ],
        },
      ] as any,
    )
    const images = blocks.filter((b) => b.type === "image")
    expect(images).toHaveLength(1)
    expect((images[0] as any).data).toBe(`/9j/${"A".repeat(28)}`)
    const text = blocks
      .filter((b) => b.type === "text")
      .map((b) => (b as any).text)
      .join("\n")
    expect(text).toContain("[Attached file: path.png")
    expect(text).toContain("[Attached file: bad.png")
    expect(JSON.stringify(blocks)).not.toContain("/workspace/assets/screenshots/abcdef")
    expect(JSON.stringify(blocks)).not.toContain("not base64!")
  })

  test("cooldown recheck after settlingPrompt blocks tripped pool, other pools proceed", async () => {
    const promptCalls: string[] = []
    const makeProc = () => {
      const fake: any = {
        get isClosed() {
          return false
        },
        initialize: async () => ({}),
        authenticate: async () => ({}),
        newSession: async () => ({ sessionId: "acp-recheck-1" }),
        resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
        setModel: async () => {},
        setMode: async () => {},
        setConfigOption: async () => {},
        closeSession: async () => {},
        notifyCancel: () => {},
        cancel: async () => {},
        prompt: async () => {
          promptCalls.push("prompt")
          return { stopReason: "end_turn" }
        },
        dispose: async () => {},
      }
      return fake
    }
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => makeProc() as any,
    })
    const sid = "ses-recheck-1"
    const s = (bridge as any).getOrCreateSession(sid)
    // Install a live proc so ensureAcpSession joins immediately.
    const proc = makeProc()
    s.proc = proc
    s.acpSessionId = "acp-recheck-1"
    ;(bridge as any).activeProcs.add(proc)
    // Controlled settling barrier: the follow-up must wait on it.
    let releaseSettling!: () => void
    const gate = new Promise<void>((r) => {
      releaseSettling = r
    })
    s.settlingPrompt = gate

    const lmGemini = bridge.createLanguageModel("gemini-4-neon")
    const p2 = lmGemini.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "follow-up gemini" }] }],
      headers: { "x-opencode-session-id": sid, "x-opencode-request-kind": "primary" },
    } as any)
    await new Promise((r) => setTimeout(r, 50))
    // Still waiting on the barrier: no prompt yet.
    expect(promptCalls).toHaveLength(0)
    // The settling prompt trips the gemini pool breaker while we wait.
    ;(bridge as any).tripCircuitBreaker("RESOURCE_EXHAUSTED (code 429)", "gemini")
    releaseSettling()
    const r2 = await p2
    const parts2 = await readAllParts(r2.stream)
    expect(parts2.find((p) => p.type === "finish")?.finishReason?.raw).toBe("circuit_open")
    expect(promptCalls).toHaveLength(0)

    // Unrelated pool proceeds on the same live session.
    const lmClaude = bridge.createLanguageModel("claude-opus-5-5")
    const r3 = await lmClaude.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hello claude" }] }],
      headers: { "x-opencode-session-id": sid, "x-opencode-request-kind": "primary" },
    } as any)
    const parts3 = await readAllParts(r3.stream)
    expect(parts3.find((p) => p.type === "finish")?.finishReason?.unified).toBe("stop")
    expect(promptCalls).toHaveLength(1)
    await bridge.disposeAll()
  })

  test("setModel reset revalidation retries setup instead of prompting disposed proc", async () => {
    const promptCalls: string[] = []
    let bridgeRef: any
    const factoryCalls: any[] = []
    const makeProc = (idx: number) => {
      const fake: any = {
        get isClosed() {
          return false
        },
        _idx: idx,
        initialize: async () => ({}),
        authenticate: async () => ({}),
        newSession: async () => ({ sessionId: `acp-reval-${idx}` }),
        resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
        setModel: async () => {
          if (idx === 0) {
            // Simulate a user reset landing mid-setModel: disposes proc0.
            await bridgeRef.resetSession("ses-reval-1")
          }
        },
        setMode: async () => {},
        setConfigOption: async () => {},
        closeSession: async () => {},
        notifyCancel: () => {},
        cancel: async () => {},
        prompt: async () => {
          promptCalls.push(`prompt-${idx}`)
          return { stopReason: "end_turn" }
        },
        dispose: async () => {},
      }
      factoryCalls.push(fake)
      return fake
    }
    let n = 0
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: () => makeProc(n++),
    })
    bridgeRef = bridge
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const res = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
      headers: { "x-opencode-session-id": "ses-reval-1", "x-opencode-request-kind": "primary" },
    } as any)
    const parts = await readAllParts(res.stream)
    expect(parts.find((p) => p.type === "finish")?.finishReason?.unified).toBe("stop")
    // Retried setup: the disposed proc0 was never prompted; proc1 served the turn.
    expect(factoryCalls.length).toBe(2)
    expect(promptCalls).toEqual(["prompt-1"])
    await bridge.disposeAll()
  })

  test("warmup pendingResumeLost survives simulated restart before turn 1", async () => {
    const SESSION_ID = "ses-restart-resume"
    const SESSION_KEY = `antigravity-acp:session:${SESSION_ID}`
    const store = new Map<string, unknown>([[SESSION_KEY, "acp-stale-restart"]])
    const ctx: any = {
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
      permission: { assert: () => Effect.void },
    }
    const failingResume = () => ({
      initialize: async () => ({}),
      authenticate: async () => ({}),
      newSession: async () => ({ sessionId: "acp-fresh-restart" }),
      resumeSession: async () => {
        throw new Error("Failed to read session acp-stale; retry, or load it with session/load (ACP code -32603)")
      },
      setModel: async () => {},
      setMode: async () => {},
      setConfigOption: async () => {},
      closeSession: async () => {},
      notifyCancel: () => {},
      cancel: async () => {},
      prompt: async () => ({ stopReason: "end_turn" }),
      dispose: async () => {},
      get isClosed() {
        return false
      },
    })
    const bridge1 = new SessionBridgeManager(ctx, "/tmp/acp-test-dir", {
      createProc: () => failingResume() as any,
    })
    await bridge1.warmSession(SESSION_ID)
    await waitFor(() => (bridge1 as any).getOrCreateSession(SESSION_ID).proc !== undefined)
    expect((bridge1 as any).getOrCreateSession(SESSION_ID).pendingResumeLost).toBe(true)
    // Deferred persist: storage still holds the prior id, not the fresh one.
    expect(store.get(SESSION_KEY)).toBe("acp-stale-restart")
    await bridge1.disposeAll()

    // Simulated restart: the first real turn retries the prior id, fails to
    // resume again, and still tells the user, sending only the latest prompt.
    let captured: any[] | undefined
    const bridge2 = new SessionBridgeManager(ctx, "/tmp/acp-test-dir", {
      createProc: () => {
        const base: any = failingResume()
        const origPrompt = base.prompt
        base.prompt = async (_sid: string, prompt: any[]) => {
          captured = prompt
          return origPrompt()
        }
        return base
      },
    })
    const lm = bridge2.createLanguageModel("gemini-4-neon")
    const acpPrompt = [
      { role: "user", content: [{ type: "text", text: "First ACP question" }] },
      {
        role: "assistant",
        content: [{ type: "text", text: "ACP answer one" }],
        providerOptions: { "antigravity-acp": { acp: true } },
      },
      { role: "user", content: [{ type: "text", text: "Back to ACP now" }] },
    ] as any
    const res = await lm.doStream({ prompt: acpPrompt, headers: { "x-opencode-session-id": SESSION_ID, "x-opencode-request-kind": "primary" } } as any)
    const parts = await readAllParts(res.stream)
    expect(parts.find((p) => p.type === "finish")?.finishReason?.unified).toBe("stop")
    expect(captured).toEqual([{ type: "text", text: "Back to ACP now" }])
    expect(parts.filter((p) => p.type === "text-delta").map((p) => p.delta).join("")).toContain(
      RESUME_LOST_NOTICE.trim(),
    )
    expect(store.get(SESSION_KEY)).toBe("acp-fresh-restart")
    await bridge2.disposeAll()
  })
})

describe("Token/context window usage reporting", () => {
  afterEach(() => {
    resetSharedCatalogForTests()
  })

  function makeUsageBridge(promptImpl: (onUpdate: any) => (sid: string, prompt: any[]) => Promise<any>) {
    let onUpdateRef: any
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: ({ onUpdate }) => {
        onUpdateRef = onUpdate
        return {
          isClosed: false,
          initialize: async () => ({}),
          authenticate: async () => ({}),
          newSession: async () => ({ sessionId: "acp-usage-1" }),
          resumeSession: async (params: any) => ({ sessionId: params.sessionId }),
          setModel: async () => {},
          setMode: async () => {},
          setConfigOption: async () => {},
          closeSession: async () => {},
          notifyCancel: () => {},
          cancel: async () => {},
          prompt: promptImpl(onUpdate),
          dispose: async () => {},
        } as any
      },
    })
    return { bridge, getOnUpdate: () => onUpdateRef }
  }

  test("session/prompt usage is used when usage_update reports no context (used:0)", async () => {
    const fullUsage = {
      inputTokens: 1000,
      outputTokens: 200,
      cachedReadTokens: 300,
      cachedWriteTokens: 100,
      thoughtTokens: 50,
      totalTokens: 1200,
    }
    for (const used of [0]) {
      const { bridge } = makeUsageBridge((onUpdate) => async (sid: string) => {
        onUpdate?.(sid, { sessionUpdate: "usage_update", used })
        return { stopReason: "end_turn", usage: { ...fullUsage } }
      })
      const lm = bridge.createLanguageModel("gemini-4-neon")
      const res = await lm.doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
        headers: { "x-opencode-session-id": `ses-usage-a-${used}`, "x-opencode-request-kind": "primary" },
      } as any)
      const parts = await readAllParts(res.stream)
      const finish = parts.find((p) => p.type === "finish")
      expect(finish).toBeDefined()
      expect(finish.usage.inputTokens.total).toBe(1000)
      expect(finish.usage.outputTokens.total).toBe(200)
      expect(finish.usage.outputTokens.text).toBe(150)
      expect(finish.usage.outputTokens.reasoning).toBe(50)
      expect(finish.usage.inputTokens.cacheRead).toBe(300)
      expect(finish.usage.inputTokens.cacheWrite).toBe(100)
      expect(finish.usage.inputTokens.noCache).toBe(600)
      await bridge.disposeAll()
    }

    // snake_case variant
    const { bridge } = makeUsageBridge((onUpdate) => async (sid: string) => {
      onUpdate?.(sid, { sessionUpdate: "usage_update", used: 0 })
      return {
        stopReason: "end_turn",
        usage: {
          input_tokens: 1000,
          output_tokens: 200,
          cached_read_tokens: 300,
          cached_write_tokens: 100,
          thought_tokens: 50,
          total_tokens: 1200,
        },
      }
    })
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const res = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
      headers: { "x-opencode-session-id": "ses-usage-a-snake", "x-opencode-request-kind": "primary" },
    } as any)
    const parts = await readAllParts(res.stream)
    const finish = parts.find((p) => p.type === "finish")
    expect(finish.usage.inputTokens.total).toBe(1000)
    expect(finish.usage.outputTokens.text).toBe(150)
    expect(finish.usage.inputTokens.noCache).toBe(600)
    await bridge.disposeAll()
  })

  test("a multi-step turn's summed usage is capped to agy's context size", async () => {
    // agy's session/prompt usage adds up every model call of the turn: here
    // more than the whole 1M window, while agy's context holds 200k.
    const { bridge } = makeUsageBridge((onUpdate) => async (sid: string) => {
      onUpdate?.(sid, { sessionUpdate: "usage_update", used: 200_000, size: 1_048_576 })
      return {
        stopReason: "end_turn",
        usage: {
          inputTokens: 185_511,
          cachedReadTokens: 865_252,
          outputTokens: 3_166,
          thoughtTokens: 1_331,
          totalTokens: 185_511 + 865_252 + 3_166,
        },
      }
    })
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const res = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
      headers: { "x-opencode-session-id": "ses-usage-cap", "x-opencode-request-kind": "primary" },
    } as any)
    const finish = (await readAllParts(res.stream)).find((p) => p.type === "finish")
    const u = finish.usage
    expect(u.inputTokens.total).toBe(200_000 - 3_166)
    expect(u.inputTokens.total + u.outputTokens.total).toBe(200_000)
    expect(u.inputTokens.cacheRead + u.inputTokens.noCache).toBe(u.inputTokens.total)
    expect(u.outputTokens.total).toBe(3_166)
    await bridge.disposeAll()
  })

  test("agy's context size, not the turn's summed calls, is the input OpenCode compacts on", async () => {
    // A long agentic turn: session/prompt adds up every model call, far past the window.
    const turnTotals = {
      inputTokens: 185_511,
      outputTokens: 1_835,
      cachedReadTokens: 865_252,
      thoughtTokens: 1_331,
      totalTokens: 185_511 + 865_252 + 1_835,
    }
    {
      const { bridge } = makeUsageBridge((onUpdate) => async (sid: string) => {
        onUpdate?.(sid, { sessionUpdate: "usage_update", used: 240_000, size: 1_048_576 })
        return { stopReason: "end_turn", usage: { ...turnTotals } }
      })
      const lm = bridge.createLanguageModel("gemini-4-neon")
      const res = await lm.doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
        headers: { "x-opencode-session-id": "ses-usage-ctx", "x-opencode-request-kind": "primary" },
      } as any)
      const finish = (await readAllParts(res.stream)).find((p) => p.type === "finish")
      const input = finish.usage.inputTokens
      expect(input.total + finish.usage.outputTokens.total).toBe(240_000)
      expect((input.cacheRead ?? 0) + (input.cacheWrite ?? 0) + input.noCache).toBe(input.total)
      expect(finish.usage.outputTokens.total).toBe(1_835)
      await bridge.disposeAll()
    }
    // Without agy's context size, totals larger than the window are not reported as context.
    {
      const { bridge } = makeUsageBridge(() => async () => ({ stopReason: "end_turn", usage: { ...turnTotals } }))
      const lm = bridge.createLanguageModel("gemini-4-neon")
      const res = await lm.doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
        headers: { "x-opencode-session-id": "ses-usage-ctx-none", "x-opencode-request-kind": "primary" },
      } as any)
      const finish = (await readAllParts(res.stream)).find((p) => p.type === "finish")
      expect(finish.usage.inputTokens.total).toBeUndefined()
      expect(finish.usage.outputTokens.total).toBe(1_835)
      await bridge.disposeAll()
    }
  })

  test("usage_update used as fallback when prompt omits usage; used:0 ignored", async () => {
    // Fallback: used > 0
    {
      const { bridge } = makeUsageBridge((onUpdate) => async (sid: string) => {
        onUpdate?.(sid, { sessionUpdate: "usage_update", used: 4567 })
        return { stopReason: "end_turn" }
      })
      const lm = bridge.createLanguageModel("gemini-4-neon")
      const res = await lm.doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
        headers: { "x-opencode-session-id": "ses-usage-b-fallback", "x-opencode-request-kind": "primary" },
      } as any)
      const parts = await readAllParts(res.stream)
      const finish = parts.find((p) => p.type === "finish")
      expect(finish.usage.inputTokens.total).toBe(4567)
      await bridge.disposeAll()
    }
    // Ignored: used = 0
    {
      const { bridge } = makeUsageBridge((onUpdate) => async (sid: string) => {
        onUpdate?.(sid, { sessionUpdate: "usage_update", used: 0 })
        return { stopReason: "end_turn" }
      })
      const lm = bridge.createLanguageModel("gemini-4-neon")
      const res = await lm.doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
        headers: { "x-opencode-session-id": "ses-usage-b-zero", "x-opencode-request-kind": "primary" },
      } as any)
      const parts = await readAllParts(res.stream)
      const finish = parts.find((p) => p.type === "finish")
      expect(finish.usage.inputTokens.total).toBeUndefined()
      await bridge.disposeAll()
    }
  })

  test("lastContextUsed cleared at start of new turn (no bleed into turn 2)", async () => {
    let calls = 0
    const { bridge } = makeUsageBridge((onUpdate) => async (sid: string) => {
      calls++
      if (calls === 1) {
        onUpdate?.(sid, { sessionUpdate: "usage_update", used: 9999 })
        return { stopReason: "end_turn" }
      }
      return { stopReason: "end_turn" }
    })
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const sid = "ses-usage-c"
    const res1 = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "turn one" }] }],
      headers: { "x-opencode-session-id": sid, "x-opencode-request-kind": "primary" },
    } as any)
    const parts1 = await readAllParts(res1.stream)
    expect(parts1.find((p) => p.type === "finish")?.usage.inputTokens.total).toBe(9999)

    const res2 = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "turn two" }] }],
      headers: { "x-opencode-session-id": sid, "x-opencode-request-kind": "primary" },
    } as any)
    const parts2 = await readAllParts(res2.stream)
    expect(parts2.find((p) => p.type === "finish")?.usage.inputTokens.total).toBeUndefined()
    await bridge.disposeAll()
  })

  test("finishTurnCleanStop preserves lastContextUsed after interrupt/error", async () => {
    const { bridge } = makeUsageBridge((onUpdate) => async (sid: string) => {
      onUpdate?.(sid, { sessionUpdate: "usage_update", used: 7777 })
      throw new Error("API error (attempt 1): RESOURCE_EXHAUSTED (code 429): Individual quota reached")
    })
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const res = await lm.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
      headers: { "x-opencode-session-id": "ses-usage-d", "x-opencode-request-kind": "primary" },
    } as any)
    const parts = await readAllParts(res.stream)
    const finish = parts.find((p) => p.type === "finish")
    expect(finish?.finishReason?.raw).toBe("quota_cooldown")
    expect(finish?.usage.inputTokens.total).toBe(7777)
    await bridge.disposeAll()
  })
})

describe("Antigravity questions via OpenCode's question tool", () => {
  afterEach(() => {
    resetSharedCatalogForTests()
  })

  // Captured from `agy acp` 1.5.13 (single + multi-select), plus a free-form
  // question and Go's lexicographic key order.
  const agyForm = {
    mode: "form",
    message: "The agent has 3 questions.",
    requestedSchema: {
      type: "object",
      properties: {
        q1: {
          type: "string",
          title: "What is your favorite color?",
          oneOf: [
            { const: "1", title: "(Recommended) Blue" },
            { const: "2", title: "Red" },
          ],
        },
        q1_other: { type: "string", title: "Other", description: "Optional free-form answer to: What is your favorite color?" },
        q10_other: { type: "string", title: "Anything else?" },
        q2: {
          type: "array",
          title: "Which pets?",
          items: {
            anyOf: [
              { const: "1", title: "Cat" },
              { const: "2", title: "Dog, small" },
            ],
          },
        },
        q2_other: { type: "string", title: "Other", description: "Optional free-form answer to: Which pets?" },
      },
    },
  }

  test("maps agy ask_question forms to OpenCode questions and answers back", () => {
    const bridged = elicitationToQuestions(agyForm)!
    expect(bridged.questions).toEqual([
      {
        header: "Question 1",
        question: "What is your favorite color?",
        options: [
          { label: "(Recommended) Blue", description: "" },
          { label: "Red", description: "" },
        ],
      },
      {
        header: "Question 2",
        question: "Which pets?",
        options: [
          { label: "Cat", description: "" },
          { label: "Dog, small", description: "" },
        ],
        multiple: true,
      },
      { header: "Question 3", question: "Anything else?", options: [] },
    ])
    expect(bridged.respond([["Red"], ["Cat", "Dog, small", "a fish"], ["no"]])).toEqual({
      q1: "2",
      q2: ["1", "2"],
      q2_other: "a fish",
      q10_other: "no",
    })
    // OpenCode semantics: typed text replaces a single choice.
    expect(bridged.respond([["Purple"], [], []])).toEqual({ q1_other: "Purple" })
  })

  test("declines forms it cannot ask", () => {
    expect(elicitationToQuestions({ mode: "url", url: "https://example.com" })).toBeUndefined()
    expect(
      elicitationToQuestions({ requestedSchema: { type: "object", properties: { x: { type: "object" } } } }),
    ).toBeUndefined()
  })

  test("parses OpenCode question tool output with labels that contain commas", () => {
    const questions = elicitationToQuestions(agyForm)!.questions
    const text =
      'User has answered your questions: "What is your favorite color?"="Unanswered", ' +
      '"Which pets?"="Dog, small, a fish, really", "Anything else?"="yes, \\"quoted\\"". ' +
      "You can now continue with the user's answers in mind."
    expect(parseQuestionToolAnswers(text, questions)).toEqual([[], ["Dog, small", "a fish, really"], ['yes, \\"quoted\\"']])
    expect(parseQuestionToolAnswers("something else", questions)).toBeUndefined()
  })

  function makeQuestionBridge(
    withQuestionTool = true,
    beforeAsk?: (onUpdate: (sid: string, update: AcpSessionUpdate) => void, sid: string) => void,
  ) {
    const responses: any[] = []
    let releasePrompt!: () => void
    const promptDone = new Promise<void>((r) => (releasePrompt = r))
    const bridge = new SessionBridgeManager(makeMockCtx(), "/tmp/acp-test-dir", {
      createProc: ({ onUpdate, onElicitation }) =>
        ({
          isClosed: false,
          initialize: async () => ({}),
          authenticate: async () => ({}),
          newSession: async () => ({ sessionId: "acp-question" }),
          setModel: async () => {},
          setMode: async () => {},
          notifyCancel: () => {},
          cancel: async () => {},
          closeSession: async () => {},
          dispose: async () => {},
          prompt: async (sessionId: string) => {
            if (beforeAsk) beforeAsk(onUpdate!, sessionId)
            else
              onUpdate?.(sessionId, {
                sessionUpdate: "tool_call",
                toolCallId: "ask",
                kind: "other",
                status: "in_progress",
                rawInput: { questions: [{ question: "What is your favorite color?" }] },
              })
            responses.push(await onElicitation!(agyForm))
            onUpdate?.(sessionId, { sessionUpdate: "tool_call_update", toolCallId: "ask", status: "completed" })
            onUpdate?.(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Thanks" } })
            releasePrompt()
            return { stopReason: "end_turn" }
          },
        }) as any,
    })
    const SESSION = "ses-question"
    bridge.updateContextSnapshot(SESSION, { agent: "build", hasQuestionTool: withQuestionTool })
    const lm = bridge.createLanguageModel("gemini-4-neon")
    const headers = { "x-opencode-session-id": SESSION, "x-opencode-request-kind": "primary" }
    const user = { role: "user", content: [{ type: "text", text: "Ask me" }] }
    return { bridge, lm, headers, user, responses, promptDone }
  }

  test("asks through OpenCode's question tool and answers the elicitation", async () => {
    const { bridge, lm, headers, user, responses } = makeQuestionBridge()
    const first = await readAllParts((await lm.doStream({ prompt: [user], headers } as any)).stream)

    // agy's own open ask_question call is closed so the question can be dispatched.
    expect(first.find((p) => p.type === "tool-result")).toMatchObject({ toolCallId: "ask", isError: false })
    const call = first.find((p) => p.type === "tool-call" && p.toolName === "question")
    expect(JSON.parse(call.input).questions).toHaveLength(3)
    expect(first.at(-1)).toMatchObject({ type: "finish", finishReason: { unified: "tool-calls" } })

    const output =
      'User has answered your questions: "What is your favorite color?"="(Recommended) Blue", ' +
      '"Which pets?"="Cat", "Anything else?"="Unanswered". You can now continue with the user\'s answers in mind.'
    const second = await readAllParts(
      (
        await lm.doStream({
          prompt: [
            user,
            { role: "assistant", content: [{ type: "tool-call", toolCallId: call.toolCallId, toolName: "question", input: {} }] },
            {
              role: "tool",
              content: [{ type: "tool-result", toolCallId: call.toolCallId, toolName: "question", output: { type: "text", value: output } }],
            },
          ],
          headers,
        } as any)
      ).stream,
    )

    expect(responses).toEqual([{ action: "accept", content: { q1: "1", q2: ["1"] } }])
    // Updates for agy's settled ask_question call are ignored.
    expect(second.filter((p) => p.type === "tool-result")).toHaveLength(0)
    expect(second.find((p) => p.type === "text-delta")?.delta).toBe("Thanks")
    await bridge.disposeAll()
  })

  test("closes only agy's ask_question call and waits for other running tools", async () => {
    const { bridge, lm, headers, user } = makeQuestionBridge(true, (onUpdate, sid) => {
      onUpdate(sid, {
        sessionUpdate: "tool_call",
        toolCallId: "ask",
        kind: "other",
        status: "in_progress",
        rawInput: { questions: [{ question: "What is your favorite color?" }] },
      })
      // Opened after ask_question, so "newest open call" alone would pick it.
      onUpdate(sid, { sessionUpdate: "tool_call", toolCallId: "run", name: "run_command", status: "in_progress" })
      setTimeout(() => {
        onUpdate(sid, { sessionUpdate: "tool_call_update", toolCallId: "run", status: "completed", rawOutput: "done" })
      }, 100)
    })
    const parts = await readAllParts((await lm.doStream({ prompt: [user], headers } as any)).stream)
    const results = parts.filter((p) => p.type === "tool-result")
    expect(results.map((p) => [p.toolCallId, p.isError])).toEqual([
      ["ask", false],
      ["run", false],
    ])
    expect(results[1].result).toBe("done")
    // The question is dispatched only after the other tool finished.
    const questionIndex = parts.findIndex((p) => p.type === "tool-call" && p.toolName === "question")
    expect(questionIndex).toBeGreaterThan(parts.indexOf(results[1]))
    await bridge.handleInterrupt("ses-question")
    await bridge.disposeAll()
  })

  test("cancels when the user dismisses the question", async () => {
    const { bridge, lm, headers, user, responses } = makeQuestionBridge()
    const first = await readAllParts((await lm.doStream({ prompt: [user], headers } as any)).stream)
    const call = first.find((p) => p.type === "tool-call" && p.toolName === "question")
    await readAllParts(
      (
        await lm.doStream({
          prompt: [
            user,
            {
              role: "tool",
              content: [
                { type: "tool-result", toolCallId: call.toolCallId, toolName: "question", output: { type: "error-text", value: "dismissed" } },
              ],
            },
          ],
          headers,
        } as any)
      ).stream,
    )
    expect(responses).toEqual([{ action: "cancel" }])
    await bridge.disposeAll()
  })

  test("cancels without asking when the question tool is unavailable", async () => {
    const { bridge, lm, headers, user, responses, promptDone } = makeQuestionBridge(false)
    const parts = await readAllParts((await lm.doStream({ prompt: [user], headers } as any)).stream)
    await promptDone
    expect(parts.find((p) => p.type === "tool-call" && p.toolName === "question")).toBeUndefined()
    expect(responses).toEqual([{ action: "cancel" }])
    await bridge.disposeAll()
  })

  test("never settles an unrelated native tool when the elicitation arrives first", async () => {
    // Elicitation arrives before agy's ask_question tool_call update, so only
    // an unrelated running tool is visible. The bridge must not fabricate that
    // tool's result; the question is still asked.
    const { bridge, lm, headers, user, responses } = makeQuestionBridge(true, (onUpdate, sid) => {
      onUpdate(sid, { sessionUpdate: "tool_call", toolCallId: "run", name: "run_command", status: "in_progress" })
    })
    const parts = await readAllParts((await lm.doStream({ prompt: [user], headers } as any)).stream)
    expect(parts.find((p) => p.type === "tool-call" && p.toolName === "question")).toBeDefined()
    expect(parts.find((p) => p.type === "tool-result" && p.toolCallId === "run")).toBeUndefined()
    await bridge.disposeAll()
    // Never answered: the elicitation is cancelled, not invented.
    expect(responses).toEqual([{ action: "cancel" }])
  })

  test("parses answers when a question title contains quotes", async () => {
    const { parseQuestionToolAnswers } = await import("../src/question-bridge.js")
    const questions = [
      { header: "Q", question: 'What does "foo" mean?', options: [{ label: "A", description: "" }] },
      { header: "Q", question: "Second?", options: [{ label: "B", description: "" }] },
    ]
    const text =
      'User has answered your questions: "What does "foo" mean?"="A", "Second?"="B". ' +
      "You can now continue with the user's answers in mind."
    expect(parseQuestionToolAnswers(text, questions)).toEqual([["A"], ["B"]])
  })

  test("respond refuses to accept an empty answer set", async () => {
    const { elicitationToQuestions } = await import("../src/question-bridge.js")
    const bridged = elicitationToQuestions(agyForm)!
    expect(bridged.respond([[], [], []])).toBeUndefined()
  })
})
