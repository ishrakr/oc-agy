import { describe, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { Effect, Stream } from "effect"
import plugin from "../src/index.js"
import { AcpProcess } from "../src/acp-client.js"
import {
  accountAgyEnv,
  accountIdOfProvider,
  accountProviderID,
  findAccount,
  hasSavedLogin,
  mainAccountEnabled,
  isAntigravityProvider,
  newAccountId,
  prepareAccountHome,
  readAccounts,
  readRegistry,
  savedLoginFiles,
  validateAccountName,
  withoutAmbientCredentials,
  writeAccounts,
} from "../src/accounts.js"
import { hasNonAcpAssistantHistory, isLocalStatusMessage, sanitizeForAcpModel } from "../src/history-sanitizer.js"
import { draftReview, confirmation } from "../src/handoff.js"
import { FOREIGN_HISTORY_MESSAGE, SessionBridgeManager, deleteSessionData, resetSharedCatalogForTests } from "../src/session-bridge.js"

function tempDir(): string {
  return fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), "oc-agy-"))
}

function makeCtx(store = new Map<string, unknown>()) {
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
    permission: { assert: () => Effect.void },
  } as any
}

async function readAll(stream: ReadableStream<any>) {
  const reader = stream.getReader()
  const parts: any[] = []
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value)
  }
  return parts
}

describe("account registry", () => {
  test("provider IDs map to accounts and back", () => {
    expect(accountProviderID("main")).toBe("oc-agy")
    expect(accountProviderID("work")).toBe("oc-agy-work")
    expect(accountIdOfProvider("oc-agy")).toBe("main")
    expect(accountIdOfProvider("oc-agy-work")).toBe("work")
    // IDs from before 0.9.0 still lead to the same account.
    expect(accountIdOfProvider("oc-agy-acp")).toBe("main")
    expect(accountIdOfProvider("oc-agy-acp-work")).toBe("work")
    for (const id of ["acp", "acp-work", "acpx"]) expect(accountIdOfProvider(accountProviderID(id))).toBe(id)
    expect(accountProviderID("acp")).not.toBe("oc-agy-acp")
    expect(accountIdOfProvider("antigravity-acp")).toBe("main")
    expect(accountIdOfProvider("antigravity-acp-work")).toBe("work")
    expect(accountIdOfProvider("antigravity-acp-")).toBeNull()
    expect(accountIdOfProvider("google")).toBeNull()
    expect(isAntigravityProvider("antigravity-acp-work")).toBe(true)
    expect(isAntigravityProvider("fs-cortex")).toBe(false)
  })

  test("names become stable, unique IDs", () => {
    expect(newAccountId("Account 1", [])).toBe("account-1")
    expect(newAccountId("Account 1", ["account-1"])).toBe("account-1-2")
    expect(newAccountId("Main!", [])).toBe("main-2")
    expect(newAccountId("Ünïcode Work", [])).toBe("unicode-work")
    expect(newAccountId("!!!", [])).toBe("account")
    expect(newAccountId("CON", [])).toBe("con-2")
    expect(newAccountId("lpt1", [])).toBe("lpt1-2")
    expect(() => validateAccountName("  ")).toThrow()
    expect(() => validateAccountName("main")).toThrow()
    expect(() => validateAccountName("a\nb")).toThrow()
    expect(validateAccountName("  Work ")).toBe("Work")
  })

  test("the registry round-trips and drops bad entries", () => {
    const dir = tempDir()
    try {
      const env = { ...process.env, ANTIGRAVITY_ACP_STATE_DIR: dir }
      expect(readAccounts(env)).toEqual([])
      writeAccounts([{ id: "work", name: "Work", createdAt: 1 }], env)
      expect(readAccounts(env)).toEqual([{ id: "work", name: "Work", createdAt: 1 }])
      if (process.platform !== "win32") expect(fs.statSync(path.join(dir, "accounts.json")).mode & 0o777).toBe(0o600)
      fs.writeFileSync(
        path.join(dir, "accounts.json"),
        JSON.stringify({
          accounts: [
            { id: "work", name: "Work" },
            { id: "work", name: "Dup" },
            { id: "main", name: "Main" },
            { id: "../x", name: "Bad" },
            { id: "ok", name: "" },
          ],
        }),
      )
      expect(readAccounts(env).map((a) => a.id)).toEqual(["work"])
      expect(findAccount(readAccounts(env), "WORK")?.id).toBe("work")
      // The main account is on until turned off, and writing accounts keeps that.
      expect(mainAccountEnabled(env)).toBe(true)
      writeAccounts(readAccounts(env), env, false)
      expect(mainAccountEnabled(env)).toBe(false)
      writeAccounts([{ id: "work", name: "Work", createdAt: 1 }], env)
      expect(mainAccountEnabled(env)).toBe(false)
      expect(readAccounts(env).map((a) => a.id)).toEqual(["work"])
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test("registry errors, stale writers and removed provider IDs cannot replace an account", () => {
    const dir = tempDir()
    const env = { ANTIGRAVITY_ACP_STATE_DIR: dir }
    try {
      const original = readRegistry(env)
      const work = { id: "work", name: "Work", createdAt: 1 }
      writeAccounts([work], env, false, original)
      expect(() => writeAccounts([], env, true, original)).toThrow(/changed/)
      expect(mainAccountEnabled(env)).toBe(false)
      writeAccounts([], env)
      expect(newAccountId("Work", readRegistry(env).retired)).toBe("work-2")
      expect(() => writeAccounts([work], env)).toThrow(/reuse/)
      const file = path.join(dir, "accounts.json")
      fs.writeFileSync(file, "{")
      expect(() => mainAccountEnabled(env)).toThrow(/registry/)
      expect(() => writeAccounts([], env, true)).toThrow(/registry/)
      expect(fs.readFileSync(file, "utf8")).toBe("{")
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test("an account folder links your rules and skills and starts signed out", () => {
    const dir = tempDir()
    try {
      const userHome = path.join(dir, "home")
      fs.mkdirSync(path.join(userHome, ".gemini", "config", "skills"), { recursive: true })
      fs.writeFileSync(path.join(userHome, ".gemini", "AGENTS.md"), "rules")
      fs.writeFileSync(path.join(userHome, ".gemini", "jetski-standalone-oauth-token"), "main login")
      const env = { ...process.env, HOME: userHome, ANTIGRAVITY_ACP_STATE_DIR: path.join(dir, "state") }
      const home = prepareAccountHome("work", env)
      if (process.platform === "win32") {
        expect(fs.existsSync(path.join(home, "AGENTS.md"))).toBe(false)
      } else {
        expect(fs.readFileSync(path.join(home, "AGENTS.md"), "utf8")).toBe("rules")
        expect(fs.lstatSync(path.join(home, "config", "skills")).isSymbolicLink()).toBe(true)
      }
      expect(hasSavedLogin(home)).toBe(false)
      fs.writeFileSync(path.join(home, "antigravity-acp", "antigravity-oauth-token"), "x")
      expect(savedLoginFiles(home)).toEqual([path.join(home, "antigravity-acp", "antigravity-oauth-token")])
      // Running it again keeps what is there.
      expect(prepareAccountHome("work", env)).toBe(home)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test("agy runs with only the account's own login", () => {
    const env = accountAgyEnv("/acct", {
      PATH: "/bin",
      GEMINI_API_KEY: "k",
      GOOGLE_API_KEY: "g",
      GOOGLE_APPLICATION_CREDENTIALS: "/adc.json",
      GOOGLE_CLOUD_PROJECT: "p",
    }, "linux")
    expect(env).toEqual({
      PATH: "/bin",
      GEMINI_HOME: "/acct",
      AGY_CLI_FORCE_FILE_TOKEN_STORAGE: "1",
    })
  })

  test("agy's background updater is off on Windows only", () => {
    // agy ignores "1", and Windows treats differently cased names as one variable.
    const base = { PATH: "/bin", agy_cli_disable_auto_update: "1" }
    expect(accountAgyEnv("/acct", base, "win32")).toEqual({
      PATH: "/bin",
      GEMINI_HOME: "/acct",
      AGY_CLI_FORCE_FILE_TOKEN_STORAGE: "1",
      AGY_CLI_DISABLE_AUTO_UPDATE: "true",
    })
    expect(withoutAmbientCredentials(base, [], "win32")).toEqual({ PATH: "/bin", AGY_CLI_DISABLE_AUTO_UPDATE: "true" })
    expect(withoutAmbientCredentials(base, [], "linux")).toEqual(base)
  })
})

describe("account bridges", () => {
  test("deletion clears disabled and retired accounts without touching another session", async () => {
    const dir = tempDir()
    const previous = process.env.ANTIGRAVITY_ACP_STATE_DIR
    try {
      process.env.ANTIGRAVITY_ACP_STATE_DIR = dir
      const store = new Map<string, unknown>([
        ["antigravity-acp:owner:ses_old", "antigravity-acp-work"],
        ["antigravity-acp:account:work:turns:ses_old", {}],
        ["antigravity-acp:session:ses_old", "warm"],
        ["antigravity-acp:session:ses_keep", "keep"],
      ])
      const root = path.join(dir, "attachments-work")
      for (const sid of ["ses_old", "ses_keep"]) fs.mkdirSync(path.join(root, sid), { recursive: true })
      const ctx = makeCtx(store)
      await deleteSessionData(ctx, "ses_old", ["main", "work"], new Map())
      await deleteSessionData(ctx, "..", ["main", "work"], new Map())
      expect([...store.keys()]).toEqual(["antigravity-acp:session:ses_keep"])
      expect(fs.readdirSync(root)).toEqual(["ses_keep"])
    } finally {
      if (previous === undefined) delete process.env.ANTIGRAVITY_ACP_STATE_DIR
      else process.env.ANTIGRAVITY_ACP_STATE_DIR = previous
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test("the plugin does not register disabled or signed-out providers or route their RPCs to main", async () => {
    const dir = tempDir()
    const previous = process.env.ANTIGRAVITY_ACP_STATE_DIR
    try {
      process.env.ANTIGRAVITY_ACP_STATE_DIR = dir
      writeAccounts([{ id: "work", name: "Work", createdAt: 1 }], process.env, false)
      const ctx = makeCtx(new Map([["antigravity-acp:account:work:model-catalog:v2", {
        models: [{ id: "cached", name: "Cached", defaultAcpModelId: "cached", variants: [] }], updatedAt: Date.now(),
      }]]))
      const providers: string[] = []
      let rpc: any
      const hook = () => Effect.void
      ctx.options = {}
      ctx.session.hook = hook
      ctx.permission.hook = hook
      ctx.aisdk = { hook }
      ctx.event = { subscribe: () => Stream.empty }
      ctx.provider = { transform: (edit: any) => Effect.sync(() => edit({
        get: () => undefined, add: (entry: any) => providers.push(entry.info.id),
      })) }
      ctx.rpc = { register: (_contract: unknown, handlers: any) => Effect.sync(() => { rpc = handlers }) }
      await Effect.runPromise(Effect.scoped(plugin.effect(ctx)))
      expect(providers).toEqual([])
      for (const providerID of [undefined, "oc-agy-work", "oc-agy-removed"]) {
        await expect(Effect.runPromise(rpc.getState({ sessionID: "ses_check", providerID }))).rejects.toThrow(/unavailable/)
      }
    } finally {
      if (previous === undefined) delete process.env.ANTIGRAVITY_ACP_STATE_DIR
      else process.env.ANTIGRAVITY_ACP_STATE_DIR = previous
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test("ACP negotiates session operations, accepts empty resume results and declines unattended permissions", async () => {
    const dir = tempDir()
    try {
      fs.writeFileSync(path.join(dir, "acp"), `
        const send = (value) => console.log(JSON.stringify({ jsonrpc: '2.0', ...value }))
        const seen = []
        require('node:readline').createInterface({ input: process.stdin }).on('line', (line) => {
          const {id, params, method, result} = JSON.parse(line)
          if (method === 'initialize') {
            send({id, result: {protocolVersion: 1, agentCapabilities: {sessionCapabilities: {resume: {}}}}})
          } else if (method === 'session/resume') {
            send({id, result: {}})
          } else if (method === 'session/new') {
            send({id: 'check', method: 'session/request_permission', params: {options: [{kind:'allow_once',optionId:'allow'}]}})
          } else if (id === 'check') {
            send({id: 3, result: {seen, outcome: result.outcome}})
          } else {
            seen.push(method)
            send({id, result: {}})
          }
        })
      `)
      const proc = new AcpProcess({ cwd: dir, binaryPath: Bun.which("node")! })
      try {
        await proc.initialize()
        expect(await proc.resumeSession({ cwd: dir, sessionId: "saved" })).toEqual({ sessionId: "saved" })
        await proc.closeSession("saved")
        expect(await proc.newSession({ cwd: dir })).toEqual({ seen: [], outcome: { outcome: "cancelled" } })
      } finally {
        await proc.dispose()
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test("an account's agy gets its folder flags and environment", async () => {
    const dir = tempDir()
    try {
      const out = path.join(dir, "out.txt")
      fs.writeFileSync(path.join(dir, "acp"), `
        const env = process.env
        require('node:fs').writeFileSync('out.txt', ['acp ' + process.argv.slice(2).join(' '), env.GEMINI_HOME, env.AGY_CLI_FORCE_FILE_TOKEN_STORAGE].join(' | '))
        process.stdin.resume()
      `)
      const proc = new AcpProcess({ cwd: dir, binaryPath: Bun.which("node")!, accountHome: "/acct/work" })
      const deadline = Date.now() + 5000
      while (!fs.existsSync(out) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 20))
      await proc.dispose()
      expect(fs.readFileSync(out, "utf8").trim()).toBe(
        "acp --stdio --process-per-session --gemini_dir /acct/work --app_data_dir antigravity-acp | /acct/work | 1",
      )
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test("each account keeps its own session IDs and marks its replies with its provider", async () => {
    const store = new Map<string, unknown>()
    const ctx = makeCtx(store)
    const homes: (string | undefined)[] = []
    const fakeProc = (id: string) => (opts: any) => {
      homes.push(opts.accountHome)
      return {
        isClosed: false,
        initialize: async () => ({}),
        authenticate: async () => ({}),
        newSession: async () => ({ sessionId: id }),
        setModel: async () => {},
        setMode: async () => {},
        closeSession: async () => {},
        notifyCancel: () => {},
        dispose: async () => {},
        prompt: async (sid: string) => {
          opts.onUpdate?.(sid, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "hi" } })
          return { stopReason: "end_turn" }
        },
      } as any
    }
    const main = new SessionBridgeManager(ctx, "/tmp/acp-test-dir", { createProc: fakeProc("acp-main") })
    const work = new SessionBridgeManager(ctx, "/tmp/acp-test-dir", {
      createProc: fakeProc("acp-work"),
      account: { id: "work", name: "Work", home: "/acct/work" },
    })
    try {
      expect(work.providerID).toBe("oc-agy-work")
      const ask = (b: SessionBridgeManager, sid: string) =>
        b
          .createLanguageModel("gemini-4-neon")
          .doStream({
            prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
            headers: { "x-opencode-session-id": sid, "x-opencode-request-kind": "primary" },
          } as any)
          .then(({ stream }) => readAll(stream))
      const mainParts = await ask(main, "ses-a")
      const workParts = await ask(work, "ses-b")
      expect(homes).toEqual([undefined, "/acct/work"])
      expect(store.get("antigravity-acp:session:ses-a")).toBe("acp-main")
      expect(store.get("antigravity-acp:account:work:session:ses-b")).toBe("acp-work")
      expect(store.has("antigravity-acp:session:ses-b")).toBe(false)
      expect(mainParts.find((p) => p.type === "finish").providerMetadata).toEqual({ "oc-agy": { acp: true } })
      expect(workParts.find((p) => p.type === "finish").providerMetadata).toEqual({ "oc-agy-work": { acp: true } })
      expect(work.getState("ses-b").account).toBe("Work")
      expect(main.getState("ses-a").account).toBe("Main")
      const blocked = await ask(work, "ses-a")
      expect(blocked.at(-1).finishReason.raw).toBe("foreign_history")
      expect(homes).toHaveLength(2)
      store.set("antigravity-acp:owner:ses-b", "antigravity-acp-work")
      expect((await ask(main, "ses-b")).at(-1).finishReason.raw).toBe("foreign_history")
      expect((await ask(work, "ses-b")).at(-1).finishReason.raw).toBe("end_turn")
      const raced = await Promise.all([ask(main, "ses-race"), ask(work, "ses-race")])
      expect(raced.filter((parts) => parts.at(-1).finishReason.raw === "foreign_history")).toHaveLength(1)
      expect(homes).toHaveLength(3)
      await main.resetSession("ses-a")
      const restarted = new SessionBridgeManager(ctx, "/tmp/w", {
        account: { id: "work", name: "Work", home: "/acct/work" }, createProc: fakeProc("never"),
      })
      try {
        await restarted.warmSession("ses-a")
        expect(restarted.hasSession("ses-a")).toBe(false)
        expect((await ask(restarted, "ses-a")).at(-1).finishReason.raw).toBe("foreign_history")
        expect(homes).toHaveLength(3)
      } finally {
        await restarted.disposeAll()
      }
    } finally {
      await Promise.all([main.disposeAll(), work.disposeAll()])
    }
  })

  test("another account's replies require review like another model's", async () => {
    const main = [{ role: "user", content: [{ type: "text", text: "hi" }] }]
    const fromWork = {
      role: "assistant",
      content: [{ type: "text", text: "reply", providerOptions: { "antigravity-acp-work": { acp: true } } }],
    }
    const localWork = {
      role: "assistant",
      content: [{ type: "text", text: "notice", providerOptions: { "antigravity-acp-work": { localStatus: true } } }],
    }
    // Any Antigravity account's reply is Antigravity's, not another model's.
    expect(hasNonAcpAssistantHistory([...main, fromWork] as any)).toBe(false)
    expect(hasNonAcpAssistantHistory([...main, fromWork] as any, "oc-agy")).toBe(true)
    expect(hasNonAcpAssistantHistory([...main, fromWork] as any, "oc-agy-work")).toBe(false)
    const unmarked = { ...fromWork, content: [{ type: "text", text: "reply", providerOptions: { "antigravity-acp-work": {} } }] }
    expect(hasNonAcpAssistantHistory([...main, unmarked] as any, "oc-agy-work")).toBe(true)
    expect(isLocalStatusMessage(localWork as any)).toBe(true)

    // OpenCode hands a reply's metadata only to its own provider: on another
    // account it arrives without the marker, so that account declines it.
    const bridge = new SessionBridgeManager(makeCtx(), "/tmp/acp-test-dir", {
      account: { id: "spare", name: "Spare", home: "/acct/spare" },
      createProc: () => {
        throw new Error("must not start agy")
      },
    })
    try {
      const { stream } = await bridge.createLanguageModel("gemini-4-neon").doStream({
        prompt: [
          ...main,
          { role: "assistant", content: [{ type: "text", text: "reply from Work" }] },
          { role: "user", content: [{ type: "text", text: "next" }] },
        ],
        headers: { "x-opencode-session-id": "ses-c", "x-opencode-request-kind": "primary" },
      } as any)
      const text = (await readAll(stream)).filter((p) => p.type === "text-delta").map((p) => p.delta).join("")
      expect(text).toContain("Review before sending to **oc-agy-spare**")
      expect(text).toContain("reply from Work")
    } finally {
      await bridge.disposeAll()
    }
  })

  test("a reviewed switch keeps separate ACP sessions, edits replace the draft, and mixed rewinds never replay", async () => {
    const store = new Map<string, unknown>()
    const ctx = makeCtx(store)
    const sent: [string, string][] = []
    const make = (id: string) => new SessionBridgeManager(ctx, "/tmp/acp-test-dir", {
      account: id === "main" ? undefined : { id, name: id, home: `/acct/${id}` },
      createProc: () => ({ isClosed: false, initialize: async () => ({}), authenticate: async () => ({}),
        newSession: async () => ({ sessionId: `private-${id}` }), setModel: async () => {}, setMode: async () => {},
        closeSession: async () => {}, dispose: async () => {}, notifyCancel: () => {},
        prompt: async (sid: string, blocks: any[]) => {
          sent.push([sid, blocks.map(b => b.text).join("")]); return { stopReason: "end_turn" }
        },
      } as any),
    })
    const main = make("main"), work = make("work")
    const history: any[] = []
    const ask = async (b: SessionBridgeManager, text: string) => {
      history.push({ role: "user", content: [{ type: "text", text }] })
      const { stream } = await b.createLanguageModel("gemini-4-neon").doStream({ prompt: history,
        headers: { "x-opencode-session-id": "ses-review", "x-opencode-request-kind": "primary" } } as any)
      const parts = await readAll(stream)
      const reply = parts.filter(p => p.type === "text-delta").map(p => p.delta).join("") || "ok"
      history.push({ role: "assistant", content: [{ type: "text", text: reply, providerOptions: parts.at(-1).providerMetadata }] })
      return reply
    }
    const command = (text: string) => text.match(/handoff [a-f0-9]{12}/)![0]
    try {
      await ask(main, "original private task")
      history.push({ role: "assistant", content: [{ type: "reasoning", text: "hidden" }, { type: "text", text: "GPT progress" }] })
      const draft = await ask(work, "finish the job")
      expect(draft).toContain("GPT progress")
      expect(draft).not.toContain("hidden")
      expect(sent).toHaveLength(1)
      expect(await ask(work, "cancel")).toContain("cancelled")
      expect(await ask(work, command(draft))).toBe(FOREIGN_HISTORY_MESSAGE)
      const again = await ask(work, "finish the job")
      await ask(work, command(again) + ": only this edit")
      expect(sent.at(-1)).toEqual(["private-work", "only this edit"])
      await ask(work, "continue")
      expect(sent.at(-1)).toEqual(["private-work", "continue"])
      const back = await ask(main, "check results")
      await ask(main, command(back))
      expect(sent.at(-1)?.[0]).toBe("private-main")
      expect(sent.at(-1)?.[1]).toContain("Next request: check results")
      expect(sent).toHaveLength(4)
      expect(store.get("antigravity-acp:account:work:session:ses-review")).toBe("private-work")
      expect(store.get("antigravity-acp:session:ses-review")).toBe("private-main")
      history.splice(2)
      await ask(main, "after undo")
      expect(sent.at(-1)).toEqual(["private-main", "after undo"])
    } finally { await Promise.all([main.disposeAll(), work.disposeAll()]) }
  })

  test("native handoffs require a matching answer and send only the approved text once", async () => {
    const sent: string[] = []
    const b = new SessionBridgeManager(makeCtx(), "/tmp/acp-test-dir", {
      createProc: () => ({ isClosed: false, initialize: async () => ({}), authenticate: async () => ({}),
        newSession: async () => ({ sessionId: "private" }), setModel: async () => {}, setMode: async () => {},
        closeSession: async () => {}, dispose: async () => {}, notifyCancel: () => {},
        prompt: async (_id: string, blocks: any[]) => {
          sent.push(blocks.at(-1).text); return { stopReason: "end_turn" }
        },
      } as any),
    })
    const lm = b.createLanguageModel("gemini-4-neon")
    const run = async (id: string) => {
      b.updateContextSnapshot(id, { agent: "build", hasQuestionTool: true })
      const prompt: any[] = [{ role: "assistant", content: [{ type: "text", text: "Previous work" }] },
        { role: "user", content: [{ type: "text", text: "Run tests" }] }]
      const step = async () => readAll((await lm.doStream({ prompt, headers: {
        "x-opencode-session-id": id, "x-opencode-request-kind": "primary",
      } } as any)).stream)
      let parts = await step()
      expect(parts.at(-1).finishReason.unified).toBe("tool-calls")
      expect(parts.find(p => p.type === "text-delta").delta).not.toMatch(/handoff [a-f0-9]{12}/)
      const answer = async (choice: string, wrong = false) => {
        const call = parts.find(p => p.type === "tool-call")
        const question = JSON.parse(call.input).questions[0].question
        const value = `User has answered your questions: "${question}"="${choice}". You can now continue with the user's answers in mind.`
        prompt.push({ role: "assistant", content: [call] }, { role: "tool", content: [{ type: "tool-result", toolName: "question",
          toolCallId: wrong ? "wrong" : call.toolCallId, output: { type: "text", value } }] })
        parts = await step()
        return parts
      }
      return { answer, step }
    }
    try {
      await (await run("cancel")).answer("Cancel")
      await (await run("wrong")).answer("Continue with summary", true)
      await (await run("unknown")).answer("yes")
      const edit = await run("edit")
      await edit.answer("Edit summary")
      const changed = await edit.answer("Revised note")
      expect(changed.find(p => p.type === "text-delta").delta).toContain("Revised note")
      expect(sent).toEqual([])
      await edit.answer("Continue with summary")
      await edit.step()
      expect(sent).toEqual(["Summary: Revised note\n\nNext request: Run tests"])
      await (await run("skip")).answer("Continue without summary")
      expect(sent.at(-1)).toBe("Run tests")
      await (await run("full")).answer("Continue with summary")
      expect(sent.at(-1)).toBe("Prior reply (context only): Previous work\n\nNext request: Run tests")
    } finally { await b.disposeAll() }
  })

  test("cancelling a switch to another account does not trigger a handoff or mark mixed when returning", async () => {
    const store = new Map<string, unknown>()
    const ctx = makeCtx(store)
    const sent: [string, string][] = []
    const make = (id: string) => new SessionBridgeManager(ctx, "/tmp/acp-test-dir", {
      account: id === "main" ? undefined : { id, name: id, home: `/acct/${id}` },
      createProc: () => ({ isClosed: false, initialize: async () => ({}), authenticate: async () => ({}),
        newSession: async () => ({ sessionId: `private-${id}` }), setModel: async () => {}, setMode: async () => {},
        closeSession: async () => {}, dispose: async () => {}, notifyCancel: () => {},
        prompt: async (sid: string, blocks: any[]) => {
          sent.push([sid, blocks.at(-1).text]); return { stopReason: "end_turn" }
        },
      } as any),
    })
    // Simulate OpenCode's context hook + per-provider metadata filtering.
    const prepareForProvider = (rawHistory: any[], providerID: string) => {
      const cloned = structuredClone(rawHistory)
      sanitizeForAcpModel(cloned, providerID)
      return cloned.map((m: any) => {
        if (m.role !== "assistant") return m
        return {
          ...m,
          content: m.content.map((p: any) => {
            const opts = p.providerOptions?.[providerID]
            const next = { ...p }
            delete next.providerOptions
            delete next.providerMetadata
            if (opts !== undefined) next.providerOptions = { [providerID]: opts }
            return next
          }),
        }
      })
    }
    const main = make("main"), work = make("work")
    const history: any[] = []
    const runTurn = async (b: SessionBridgeManager, text?: string, tool?: any) => {
      b.updateContextSnapshot("ses-cancel-return", { agent: "build", hasQuestionTool: true })
      if (text !== undefined) history.push({ role: "user", content: [{ type: "text", text }] })
      if (tool !== undefined) history.push(tool)
      const prompt = prepareForProvider(history, b.providerID)
      const { stream } = await b.createLanguageModel("gemini-4-neon").doStream({
        prompt,
        headers: { "x-opencode-session-id": "ses-cancel-return", "x-opencode-request-kind": "primary" },
      } as any)
      const parts = await readAll(stream)
      const reply = parts.filter(p => p.type === "text-delta").map(p => p.delta).join("") || "ok"
      const call = parts.find(p => p.type === "tool-call")
      const meta = parts.at(-1).providerMetadata
      // Omit providerOptions on the client tool-call to match OpenCode's ToolPart round-trip.
      const content: any[] = [{ type: "text", text: reply, providerOptions: meta }]
      if (call) content.push({ type: "tool-call", toolCallId: call.toolCallId, toolName: call.toolName, input: call.input })
      history.push({ role: "assistant", content })
      return { parts, reply, call }
    }
    try {
      await runTurn(main, "first main task")
      expect(sent).toEqual([["private-main", "first main task"]])

      // Switch to work, enter Edit summary, then Cancel.
      const previewTurn = await runTurn(work, "oops wrong account")
      expect(previewTurn.call).toBeDefined()
      const q1 = JSON.parse(previewTurn.call.input).questions[0].question
      const editTurn = await runTurn(work, undefined, {
        role: "tool",
        content: [{
          type: "tool-result", toolName: "question", toolCallId: previewTurn.call.toolCallId,
          output: { type: "text", value: `User has answered your questions: "${q1}"="Edit summary". You can now continue with the user's answers in mind.` },
        }],
      })
      expect(JSON.parse(editTurn.call.input).questions[0].options).toEqual([])
      const q2 = JSON.parse(editTurn.call.input).questions[0].question
      const cancelTurn = await runTurn(work, undefined, {
        role: "tool",
        content: [{
          type: "tool-result", toolName: "question", toolCallId: editTurn.call.toolCallId,
          output: { type: "text", value: `User has answered your questions: "${q2}"="Cancel". You can now continue with the user's answers in mind.` },
        }],
      })
      expect(cancelTurn.reply).toContain("cancelled")
      expect(sent).toHaveLength(1)

      // Return to main: must continue seamlessly without a handoff or mixed flag.
      const back = await runTurn(main, "continue on main")
      expect(back.call).toBeUndefined()
      expect(sent).toEqual([["private-main", "first main task"], ["private-main", "continue on main"]])
      expect(store.get("antigravity-acp:mixed:ses-cancel-return")).toBeUndefined()

      // Sanity check: sanitizeForAcpModel never copies `acp: true` across accounts.
      const foreignAcp = [{ role: "assistant", content: [{ type: "text", text: "from work", providerOptions: { "oc-agy-work": { acp: true } } }] }]
      sanitizeForAcpModel(foreignAcp, "oc-agy")
      expect((foreignAcp[0].content[0].providerOptions as any)["oc-agy"]).toBeUndefined()

      // A handoff tool-call without any localStatus part is NOT treated as local status.
      expect(isLocalStatusMessage({
        role: "assistant",
        content: [{ type: "tool-call", toolCallId: "handoff_1234", toolName: "question", input: "{}" }],
      } as any)).toBe(false)
    } finally { await Promise.all([main.disposeAll(), work.disposeAll()]) }
  })

  test("draftReview and confirmation strip <system-update>, preserve prior request across cancels, and handle edge inputs", () => {
    const bigSystemUpdate = `<system-update>\n${"x".repeat(4500)}\n</system-update>`
    const emojiPad = "a".repeat(448) + "🚀tail"
    const prompt: any[] = [
      { role: "user", content: [{ type: "text", text: emojiPad }] },
      { role: "assistant", content: [{ type: "text", text: "Real GPT reply" }] },
      { role: "user", content: [{ type: "text", text: "<system-update>\nopenchamber.memory secret\n</system-update>" }] },
      { role: "user", content: [{ type: "text", text: "cancelled attempt" }] },
      { role: "assistant", content: [{ type: "text", text: "Antigravity request cancelled." }] },
      { role: "user", content: [{ type: "text", text: bigSystemUpdate }, { type: "text", text: "Handoff the billing module" }] },
    ]
    const draft = draftReview(prompt as any)
    expect(draft).toBeDefined()
    expect(draft!.request).toBe("Handoff the billing module")
    expect(draft!.text).toContain("Prior reply (context only): Real GPT reply")
    expect(draft!.text).not.toContain("openchamber.memory")
    expect(draft!.text).not.toContain("cancelled attempt")
    expect(draft!.text).not.toContain("Antigravity request cancelled")
    expect(draft!.text).not.toMatch(/[\uD800-\uDBFF]…/) // no split surrogate pair

    // Text-fallback confirmation handles injected <system-update> part, case-insensitive prefix, and cleans BiDi chars.
    const confirmPrompt: any[] = [
      { role: "user", content: [{ type: "text", text: bigSystemUpdate }, { type: "text", text: `Handoff ${draft!.code}: Clean\u202e edit` }] },
    ]
    expect(confirmation(confirmPrompt as any, draft!)).toBe("Clean  edit")
  })

  test("handoff guards cooldown before review, keeps owner/mixed intact on setup failure, and handles edit/expiry/model errors", async () => {
    const store = new Map<string, unknown>()
    const ctx = makeCtx(store)
    let failAuth = false
    const sent: string[] = []
    const make = (id: string) => new SessionBridgeManager(ctx, "/tmp/acp-test-dir", {
      account: id === "main" ? undefined : { id, name: id === "work" ? "Work" : id, home: `/acct/${id}` },
      createProc: () => ({ isClosed: false, initialize: async () => ({}),
        authenticate: async () => { if (failAuth) throw new Error("No browser is available here") },
        newSession: async () => ({ sessionId: `private-${id}` }), setModel: async () => {}, setMode: async () => {},
        closeSession: async () => {}, dispose: async () => {}, notifyCancel: () => {},
        prompt: async (_sid: string, blocks: any[]) => {
          sent.push(blocks.at(-1).text); return { stopReason: "end_turn" }
        },
      } as any),
    })
    const main = make("main"), work = make("work")
    try {
      // 1. Main owns ses-fail; switching to signed-out Work must NOT overwrite owner or set mixed.
      await readAll((await main.createLanguageModel("gemini-4-neon").doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "on main" }] }],
        headers: { "x-opencode-session-id": "ses-fail", "x-opencode-request-kind": "primary" },
      } as any)).stream)
      expect(store.get("antigravity-acp:owner:ses-fail")).toBe("oc-agy")

      failAuth = true
      work.updateContextSnapshot("ses-fail", { agent: "build", hasQuestionTool: true })
      const pFail: any[] = [
        { role: "user", content: [{ type: "text", text: "on main" }] },
        { role: "assistant", content: [{ type: "text", text: "main reply" }] },
        { role: "user", content: [{ type: "text", text: "try work" }] },
      ]
      const first = await readAll((await work.createLanguageModel("gemini-4-neon").doStream({
        prompt: pFail,
        headers: { "x-opencode-session-id": "ses-fail", "x-opencode-request-kind": "primary", "x-opencode-variant": "high" },
      } as any)).stream)
      const call = first.find((p: any) => p.type === "tool-call")
      const q = JSON.parse(call.input).questions[0].question
      expect(q).toContain("Antigravity (Work)")
      expect(q).toContain("high")
      pFail.push(
        { role: "assistant", content: [call] },
        { role: "tool", content: [{ type: "tool-result", toolName: "question", toolCallId: call.toolCallId,
          output: { type: "text", value: `User has answered your questions: "${q}"="Continue with summary". You can now continue with the user's answers in mind.` } }] },
      )
      const failed = await readAll((await work.createLanguageModel("gemini-4-neon").doStream({
        prompt: pFail,
        headers: { "x-opencode-session-id": "ses-fail", "x-opencode-request-kind": "primary", "x-opencode-variant": "high" },
      } as any)).stream)
      expect(failed.find((p: any) => p.type === "text-delta").delta).toContain('oc-agy login "Work"')
      expect(store.get("antigravity-acp:owner:ses-fail")).toBe("oc-agy")
      expect(store.get("antigravity-acp:mixed:ses-fail")).toBeUndefined()
      failAuth = false

      // 2. Cooldown blocks BEFORE showing a handoff review.
      work.updateContextSnapshot("ses-cool", { agent: "build", hasQuestionTool: true })
      ;(work as any).tripCircuitBreaker("quota", "gemini")
      const cool = await readAll((await work.createLanguageModel("gemini-4-neon").doStream({
        prompt: [{ role: "assistant", content: [{ type: "text", text: "gpt" }] }, { role: "user", content: [{ type: "text", text: "go" }] }],
        headers: { "x-opencode-session-id": "ses-cool", "x-opencode-request-kind": "primary" },
      } as any)).stream)
      expect(cool.at(-1).finishReason.raw).toBe("circuit_open")
      expect(cool.find((p: any) => p.type === "tool-call")).toBeUndefined()
      ;(work as any).cooldownsByBucket.clear()

      // 3. Invalid owner does not loop into review.
      store.set("antigravity-acp:owner:ses-bad", "corrupt-owner")
      const bad = await readAll((await main.createLanguageModel("gemini-4-neon").doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
        headers: { "x-opencode-session-id": "ses-bad", "x-opencode-request-kind": "primary" },
      } as any)).stream)
      expect(bad.find((p: any) => p.type === "text-delta").delta).toBe(FOREIGN_HISTORY_MESSAGE)

      // 4. Native edit over 4,000 chars re-prompts with feedback instead of cancelling; model/variant mismatch explains why.
      main.updateContextSnapshot("ses-ux", { agent: "build", hasQuestionTool: true })
      const uxPrompt: any[] = [{ role: "assistant", content: [{ type: "text", text: "gpt" }] }, { role: "user", content: [{ type: "text", text: "ship it" }] }]
      const stepUx = async (variant = "low") => readAll((await main.createLanguageModel("gemini-4-neon").doStream({
        prompt: uxPrompt,
        headers: { "x-opencode-session-id": "ses-ux", "x-opencode-request-kind": "primary", "x-opencode-variant": variant },
      } as any)).stream)
      const p1 = await stepUx("low")
      const c1 = p1.find((p: any) => p.type === "tool-call")
      const q1 = JSON.parse(c1.input).questions[0].question
      uxPrompt.push(
        { role: "assistant", content: [c1] },
        { role: "tool", content: [{ type: "tool-result", toolName: "question", toolCallId: c1.toolCallId,
          output: { type: "text", value: `User has answered your questions: "${q1}"="Edit summary". You can now continue with the user's answers in mind.` } }] },
      )
      const p2 = await stepUx("low")
      const c2 = p2.find((p: any) => p.type === "tool-call")
      const q2 = JSON.parse(c2.input).questions[0].question
      uxPrompt.push(
        { role: "assistant", content: [c2] },
        { role: "tool", content: [{ type: "tool-result", toolName: "question", toolCallId: c2.toolCallId,
          output: { type: "text", value: `User has answered your questions: "${q2}"="${"z".repeat(4001)}". You can now continue with the user's answers in mind.` } }] },
      )
      const p3 = await stepUx("low")
      expect(p3.find((p: any) => p.type === "text-delta").delta).toContain("4,000")
      expect(p3.at(-1).finishReason.unified).toBe("tool-calls")
      const c3 = p3.find((p: any) => p.type === "tool-call")
      const q3 = JSON.parse(c3.input).questions[0].question
      uxPrompt.push(
        { role: "assistant", content: [c3] },
        { role: "tool", content: [{ type: "tool-result", toolName: "question", toolCallId: c3.toolCallId,
          output: { type: "text", value: `User has answered your questions: "${q3}"="short summary". You can now continue with the user's answers in mind.` } }] },
      )
      // Variant changed before submitting: explains model changed instead of silent cancel.
      const mismatch = await stepUx("high")
      expect(mismatch.find((p: any) => p.type === "text-delta").delta).toContain("selected model changed")

      // 4b. If hasQuestionTool disappears during edit, falls back to text preview instead of emitting a tool-call.
      main.updateContextSnapshot("ses-noq", { agent: "build", hasQuestionTool: true })
      const noqPrompt: any[] = [{ role: "assistant", content: [{ type: "text", text: "gpt" }] }, { role: "user", content: [{ type: "text", text: "deploy" }] }]
      const noqStep = async () => readAll((await main.createLanguageModel("gemini-4-neon").doStream({
        prompt: noqPrompt,
        headers: { "x-opencode-session-id": "ses-noq", "x-opencode-request-kind": "primary" },
      } as any)).stream)
      const n1 = await noqStep()
      const nc1 = n1.find((p: any) => p.type === "tool-call")
      const nq1 = JSON.parse(nc1.input).questions[0].question
      noqPrompt.push(
        { role: "assistant", content: [nc1] },
        { role: "tool", content: [{ type: "tool-result", toolName: "question", toolCallId: nc1.toolCallId,
          output: { type: "text", value: `User has answered your questions: "${nq1}"="Edit summary". You can now continue with the user's answers in mind.` } }] },
      )
      main.updateContextSnapshot("ses-noq", { agent: "build", hasQuestionTool: false })
      const n2 = await noqStep()
      expect(n2.find((p: any) => p.type === "tool-call")).toBeUndefined()
      expect(n2.find((p: any) => p.type === "text-delta").delta).toMatch(/handoff [a-f0-9]{12}/)

      // 4c. Expired native review gives a clear expiry message.
      main.updateContextSnapshot("ses-exp", { agent: "build", hasQuestionTool: true })
      const expPrompt: any[] = [{ role: "assistant", content: [{ type: "text", text: "gpt" }] }, { role: "user", content: [{ type: "text", text: "run" }] }]
      const e1 = await readAll((await main.createLanguageModel("gemini-4-neon").doStream({
        prompt: expPrompt,
        headers: { "x-opencode-session-id": "ses-exp", "x-opencode-request-kind": "primary" },
      } as any)).stream)
      const ec1 = e1.find((p: any) => p.type === "tool-call")
      const eq1 = JSON.parse(ec1.input).questions[0].question
      ;(main as any).sessions.get("ses-exp").review.expires = Date.now() - 1
      expPrompt.push(
        { role: "assistant", content: [ec1] },
        { role: "tool", content: [{ type: "tool-result", toolName: "question", toolCallId: ec1.toolCallId,
          output: { type: "text", value: `User has answered your questions: "${eq1}"="Continue with summary". You can now continue with the user's answers in mind.` } }] },
      )
      const e2 = await readAll((await main.createLanguageModel("gemini-4-neon").doStream({
        prompt: expPrompt,
        headers: { "x-opencode-session-id": "ses-exp", "x-opencode-request-kind": "primary" },
      } as any)).stream)
      expect(e2.find((p: any) => p.type === "text-delta").delta).toContain("Handoff review expired")

      // 5. handleInterrupt clears pending review; stale review does not hijack "cancel".
      const pInt = await readAll((await main.createLanguageModel("gemini-4-neon").doStream({
        prompt: [{ role: "assistant", content: [{ type: "text", text: "gpt" }] }, { role: "user", content: [{ type: "text", text: "go" }] }],
        headers: { "x-opencode-session-id": "ses-int", "x-opencode-request-kind": "primary" },
      } as any)).stream)
      expect(pInt.find((p: any) => p.type === "text-delta").delta).toContain("Review before sending")
      await main.handleInterrupt("ses-int", "user stop")
      const afterInt = await readAll((await main.createLanguageModel("gemini-4-neon").doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "cancel" }] }],
        headers: { "x-opencode-session-id": "ses-int", "x-opencode-request-kind": "primary" },
      } as any)).stream)
      expect(afterInt.at(-1).finishReason.raw).toBe("end_turn")
      expect(sent.at(-1)).toBe("cancel")

      // 6. allowReplay fails closed (no replay, no thrown error) if mixed storage read rejects.
      let failMixedGet = false
      const flakyCtx = {
        ...ctx,
        storage: {
          ...ctx.storage,
          get: (k: string) =>
            failMixedGet && k === "antigravity-acp:mixed:ses-flaky"
              ? Effect.fail(new Error("storage down"))
              : Effect.succeed(store.get(k)),
        },
      } as any
      const flakySent: string[] = []
      const flaky = new SessionBridgeManager(flakyCtx, "/tmp/acp-test-dir", {
        createProc: () => ({ isClosed: false, initialize: async () => ({}), authenticate: async () => ({}),
          newSession: async () => ({ sessionId: `private-flaky-${flakySent.length}` }), setModel: async () => {}, setMode: async () => {},
          closeSession: async () => {}, dispose: async () => {}, notifyCancel: () => {},
          prompt: async (_sid: string, blocks: any[]) => {
            flakySent.push(blocks.map(b => b.text).join("\n")); return { stopReason: "end_turn" }
          },
        } as any),
      })
      try {
        const lm = flaky.createLanguageModel("gemini-4-neon")
        await readAll((await lm.doStream({
          prompt: [{ role: "user", content: [{ type: "text", text: "first" }] }],
          headers: { "x-opencode-session-id": "ses-flaky", "x-opencode-request-kind": "primary" },
        } as any)).stream)
        failMixedGet = true
        await readAll((await lm.doStream({
          prompt: [{ role: "user", content: [{ type: "text", text: "edited first" }] }],
          headers: { "x-opencode-session-id": "ses-flaky", "x-opencode-request-kind": "primary" },
        } as any)).stream)
        expect(flakySent.at(-1)).toBe("edited first")
        expect(flakySent.at(-1)).not.toContain("<earlier_conversation>")
      } finally {
        await flaky.disposeAll()
      }
    } finally { await Promise.all([main.disposeAll(), work.disposeAll()]) }
  })

  test("a signed-out account says how to sign in", async () => {
    const bridge = new SessionBridgeManager(makeCtx(), "/tmp/acp-test-dir", {
      account: { id: "spare", name: "Spare", home: "/acct/spare" },
      createProc: () =>
        ({
          isClosed: false,
          initialize: async () => ({}),
          authenticate: async () => {
            throw new Error("No browser is available here (this is a remote (SSH) session)")
          },
          dispose: async () => {},
        }) as any,
    })
    try {
      const { stream } = await bridge.createLanguageModel("gemini-4-neon").doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
        headers: { "x-opencode-session-id": "ses-d", "x-opencode-request-kind": "primary" },
      } as any)
      const text = (await readAll(stream)).filter((p) => p.type === "text-delta").map((p) => p.delta).join("")
      expect(text).toContain('oc-agy login "Spare"')
      expect(bridge.getState("ses-d").lastError).toContain("not signed in")
    } finally {
      await bridge.disposeAll()
    }
  })

  test("each account lists only the models its own agy offers", async () => {
    resetSharedCatalogForTests()
    const store = new Map<string, unknown>()
    const ctx = makeCtx(store)
    const model = (id: string) => ({ id, name: id, variants: [], defaultAcpModelId: id })
    const main = new SessionBridgeManager(ctx, "/tmp/w", {
      discoverModels: async () => [model("gemini-4-neon"), model("claude-opus-5-5")],
    })
    const work = new SessionBridgeManager(ctx, "/tmp/w", {
      account: { id: "work", name: "Work", home: "/acct/work" },
      discoverModels: async () => [model("gemini-3.8-flash")],
    })
    try {
      // Before its list is read, an extra account offers nothing.
      expect(work.getModels()).toEqual([])
      expect(main.getModels()).toEqual([])
      await Promise.all([main.refreshModels({ force: true }), work.refreshModels({ force: true })])
      expect(main.getModels().map((m) => m.id)).toEqual(["gemini-4-neon", "claude-opus-5-5"])
      expect(work.getModels().map((m) => m.id)).toEqual(["gemini-3.8-flash"])
      expect((store.get("antigravity-acp:account:work:model-catalog:v2") as any).models).toHaveLength(1)
      expect((store.get("antigravity-acp:model-catalog:v2") as any).models).toHaveLength(2)
      // A list saved by 0.4.0, possibly another account's, is ignored.
      resetSharedCatalogForTests()
      const legacyStore = new Map<string, unknown>([
        ["antigravity-acp:model-catalog:v1", { version: 1, updatedAt: Date.now(), models: [model("gemini-3.8-flash")] }],
      ])
      const fresh = new SessionBridgeManager(makeCtx(legacyStore), "/tmp/w")
      expect((await fresh.loadCachedModels()).stale).toBe(true)
      expect(fresh.getModels()).toEqual([])
      await fresh.disposeAll()
      // After a restart each account reads its own saved list.
      resetSharedCatalogForTests()
      const again = new SessionBridgeManager(ctx, "/tmp/w", {
        account: { id: "work", name: "Work", home: "/acct/work" },
      })
      expect((await again.loadCachedModels()).stale).toBe(false)
      expect(again.getModels().map((m) => m.id)).toEqual(["gemini-3.8-flash"])
      await again.disposeAll()
    } finally {
      await Promise.all([main.disposeAll(), work.disposeAll()])
      resetSharedCatalogForTests()
    }
  })
})
