import fs from "node:fs"
import path from "node:path"
import { randomBytes } from "node:crypto"
import { stateDir } from "./accounts.js"

// A workspace customization for the plugin's ACP workers only. Never install a
// global hook or write to a project. Use shell builtins so denial needs no runtime.
const internal = /^(invoke_subagent|define_subagent|manage_subagents|send_message)$/
export function internalDelegation(name?: string): boolean {
  return internal.test(name ?? "")
}

export function delegationGuard(root = stateDir()): string {
  const dir = path.join(root, "opencode-delegation-v1")
  const config = path.join(dir, ".agents")
  fs.mkdirSync(root, { recursive: true, mode: 0o700 })
  for (const folder of [dir, config]) {
    if (!fs.existsSync(folder)) fs.mkdirSync(folder, { mode: 0o700, recursive: true })
    if (!fs.lstatSync(folder).isDirectory()) throw new Error("Invalid delegation guard directory")
  }
  const denial = JSON.stringify({ decision: "deny", reason: "Use OpenCode delegation only. Never spawn internal agents." })
  const command = process.platform === "win32" ? `echo ${denial}` : `printf '%s\\n' '${denial}'`
  const policy = JSON.stringify({
    "opencode-delegation": { enabled: true, PreToolUse: [
      { matcher: internal.source, hooks: [{ type: "command", command }] },
    ] },
  })
  const file = path.join(config, "hooks.json")
  if (!fs.existsSync(file)) {
    try { fs.writeFileSync(file, policy, { flag: "wx", mode: 0o600 }) }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error }
  }
  if (!fs.lstatSync(file).isFile() || fs.readFileSync(file, "utf8") !== policy) {
    throw new Error("Invalid OpenCode delegation guard")
  }
  return dir
}

export const noInternalAgents = "Never use Antigravity subagents, swarm, or shell commands to launch agents."

// An ACP message is ordinary prose unless it starts with this turn's unique
// prefix. Only the final, complete response can request a host tool call.
export class Delegation {
  readonly prefix = `OC_DELEGATE_${randomBytes(16).toString("hex")}:`
  private buffer = ""
  private prose = false

  instruction(): string {
    return `${noInternalAgents} Delegate only through OpenCode when authorized. To delegate, end this turn with a separate plain assistant message starting exactly with ${this.prefix} followed immediately by a JSON array of 1-3 objects, no markdown or other text. Each object: {"agent":"general","description":"short task title","prompt":"full assignment"}. Use agent general or explore. Optional model is an exact OpenCode provider/model#variant ID; never invent IDs. Optional sessionID resumes your own child. Respect lower concurrency limits. OpenCode will return launch receipts, then deliver background results automatically. Never report success until results arrive. If delegation is denied, do not retry internally.`
  }

  consume(text: string): string {
    if (this.prose) return text
    this.buffer += text
    const candidate = this.buffer.trimStart()
    if (this.buffer.length <= 65536 && (this.prefix.startsWith(candidate) || candidate.startsWith(this.prefix))) return ""
    this.prose = true
    return this.drain()
  }

  drain(): string {
    const text = this.buffer
    this.buffer = ""
    return text
  }

  reset(): void {
    this.buffer = ""
    this.prose = false
  }

  requests(): Record<string, string>[] | undefined {
    const text = this.buffer.trimStart()
    if (!text.startsWith(this.prefix)) return undefined
    let calls: unknown
    try { calls = JSON.parse(text.slice(this.prefix.length)) } catch { return [] }
    if (!Array.isArray(calls) || !calls.length || calls.length > 3) return []
    for (const call of calls) {
      if (!call || typeof call !== "object" || Array.isArray(call)) return []
      if (Object.keys(call).some(k => !["agent", "description", "prompt", "model", "sessionID"].includes(k))) return []
      if (call.agent !== "general" && call.agent !== "explore") return []
      if (typeof call.prompt !== "string" || !call.prompt.trim() || call.prompt.length > 32000) return []
      if (typeof call.description !== "string" || !call.description.trim() || call.description.length > 200) return []
      if ("model" in call && (typeof call.model !== "string" || !/^[\w.-]+\/[\w./:-]+(?:#[\w.-]+)?$/.test(call.model))) return []
      if ("sessionID" in call && (typeof call.sessionID !== "string" || !/^ses_[\w-]{1,156}$/.test(call.sessionID))) return []
    }
    return calls
  }
}
