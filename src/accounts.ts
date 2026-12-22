// Extra Antigravity accounts, as in T3 Code: each Google account signs in to
// its own private folder and appears in OpenCode as its own provider. You pick
// the account per session by picking its models; nothing switches accounts on
// its own. Node built-ins only: the `oc-agy` command and the OpenChamber
// quota extension bundle this file too.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import {
  MAIN_ACCOUNT_ID,
  MAIN_PROVIDER_ID,
  accountIdOfProvider,
  accountProviderID,
  isExtraAccountId,
  isAntigravityProvider,
} from "./account-ids.js"

export { MAIN_ACCOUNT_ID, MAIN_PROVIDER_ID, accountIdOfProvider, accountProviderID, isAntigravityProvider }

/** agy joins this beneath the account folder; T3 Code uses the same name. */
export const ACCOUNT_APP_DATA_DIR = "antigravity-acp"
const REGISTRY_FILE = "accounts.json"
const NAME_MAX = 40
const ID_MAX = 32

export interface AntigravityAccount {
  readonly id: string
  readonly name: string
  readonly createdAt: number
}

export function stateDir(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.ANTIGRAVITY_ACP_STATE_DIR?.trim()
  if (override) return path.resolve(override)
  const home = (process.platform === "win32" && env.USERPROFILE) || env.HOME || os.homedir()
  const stateHome = env.XDG_STATE_HOME?.trim() || path.join(home, ".local", "state")
  return path.resolve(stateHome, "opencode-antigravity-acp")
}

export function registryPath(env: NodeJS.ProcessEnv = process.env): string {
  return path.join(stateDir(env), REGISTRY_FILE)
}

/** The account's private folder: agy's `GEMINI_HOME` and `--gemini_dir`. */
export function accountHome(accountId: string, env: NodeJS.ProcessEnv = process.env): string {
  if (!isExtraAccountId(accountId)) throw new Error("Invalid Antigravity account ID")
  const root = path.join(stateDir(env), "accounts")
  const home = path.join(root, accountId)
  for (const dir of [root, home, path.join(home, ACCOUNT_APP_DATA_DIR)]) {
    const existing = fs.lstatSync(dir, { throwIfNoEntry: false })
    if (existing && !existing.isDirectory()) throw new Error("Invalid Antigravity account folder.")
  }
  return home
}

export function readRegistry(env: NodeJS.ProcessEnv = process.env) {
  const file = registryPath(env)
  let raw
  try {
    raw = JSON.parse(fs.readFileSync(file, "utf8"))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw new Error(`Cannot read account registry: ${file}`)
    raw = { accounts: [] }
  }
  if (!Array.isArray(raw?.accounts) || (raw.version !== undefined && raw.version !== 1) ||
      (raw.main !== undefined && typeof raw.main?.enabled !== "boolean") ||
      (raw.retired !== undefined && (!Array.isArray(raw.retired) || !raw.retired.every(isExtraAccountId)))) {
    throw new Error(`Invalid account registry: ${file}`)
  }
  const retired: string[] = raw.retired ?? []
  const seen = new Set(retired)
  const accounts: AntigravityAccount[] = []
  for (const item of raw.accounts) {
    const id = item?.id
    const name = item?.name
    if (!isExtraAccountId(id) || seen.has(id) || typeof name !== "string" || !name.trim()) continue
    seen.add(id)
    const createdAt = item.createdAt
    accounts.push({ id, name: name.trim().slice(0, NAME_MAX), createdAt: typeof createdAt === "number" ? createdAt : 0 })
  }
  return { accounts, retired, mainEnabled: raw.main?.enabled !== false }
}

/**
 * Whether the main provider (your normal agy login in ~/.gemini) is offered.
 * On unless turned off with `oc-agy main off`.
 */
export function mainAccountEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return readRegistry(env).mainEnabled
}

/** Accounts in the order they were added. Only a missing file means a new registry. */
export function readAccounts(env: NodeJS.ProcessEnv = process.env): AntigravityAccount[] {
  return readRegistry(env).accounts
}

export function writeAccounts(
  accounts: readonly AntigravityAccount[],
  env: NodeJS.ProcessEnv = process.env,
  mainEnabled?: boolean,
  expected?: ReturnType<typeof readRegistry>,
): void {
  const file = registryPath(env)
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  // Serialize the final read/compare/rename, never an interactive login or confirmation.
  const tmp = `${file}.tmp`
  const fd = fs.openSync(tmp, "wx", 0o600)
  try {
    const current = readRegistry(env)
    if (expected && JSON.stringify(expected) !== JSON.stringify(current)) {
      throw new Error("The account list changed. Check oc-agy list and try again.")
    }
    const active = new Set(accounts.map((a) => a.id))
    if (current.retired.some((id) => active.has(id))) throw new Error("Cannot reuse a removed account ID")
    const retired = [...current.retired, ...current.accounts.map((a) => a.id).filter((id) => !active.has(id))]
    const enabled = mainEnabled ?? current.mainEnabled
    const registry = { version: 1, ...(enabled ? {} : { main: { enabled: false } }), accounts, retired }
    fs.writeFileSync(fd, `${JSON.stringify(registry, null, 2)}\n`)
    fs.closeSync(fd)
    fs.renameSync(tmp, file)
  } catch (error) {
    try { fs.closeSync(fd) } catch {}
    fs.rmSync(tmp, { force: true })
    throw error
  }
}

export function validateAccountName(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) throw new Error("Give the account a name, such as \"Work\".")
  if (trimmed.startsWith("--")) throw new Error("Account names cannot start with --.")
  if (trimmed.length > NAME_MAX) throw new Error(`Account names have at most ${NAME_MAX} characters.`)
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) throw new Error("Account names cannot hold control characters.")
  if (trimmed.toLowerCase() === MAIN_ACCOUNT_ID) {
    throw new Error("\"main\" is your normal agy login; pick another name.")
  }
  return trimmed
}

/** A stable ID from the name: "Account 1" → "account-1". */
export function newAccountId(name: string, taken: Iterable<string>): string {
  const used = new Set(taken)
  used.add(MAIN_ACCOUNT_ID)
  const base =
    name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, ID_MAX - 3)
      .replace(/-+$/, "") || "account"
  if (!used.has(base) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(base)) return base
  for (let n = 2; ; n++) {
    const suffix = `-${n}`
    const id = base.slice(0, ID_MAX - suffix.length) + suffix
    if (!used.has(id)) return id
  }
}

/** Finds an account by name (any case) or ID. */
export function findAccount(accounts: readonly AntigravityAccount[], query: string): AntigravityAccount | undefined {
  const q = query.trim().toLowerCase()
  return accounts.find((a) => a.name.toLowerCase() === q) ?? accounts.find((a) => a.id === q)
}

/** Flags that point agy at the account's folder. `agy -p` accepts only the underscore spelling. */
export function accountAgyArgs(home: string): string[] {
  return ["--gemini_dir", home, "--app_data_dir", ACCOUNT_APP_DATA_DIR]
}

/** Credentials that would make agy use another identity than the chosen sign-in. */
export const AMBIENT_CREDENTIAL_ENV_KEYS: readonly string[] = [
  "GEMINI_HOME",
  "AGY_CLI_FORCE_FILE_TOKEN_STORAGE",
  "GEMINI_API_KEY",
  "GOOGLE_API_KEY",
  "GOOGLE_APPLICATION_CREDENTIALS",
  "GOOGLE_CLOUD_PROJECT",
  "GOOGLE_CLOUD_LOCATION",
  "GOOGLE_CLOUD_QUOTA_PROJECT",
  "GOOGLE_GENAI_USE_VERTEXAI",
  "GCLOUD_PROJECT",
  "CLOUDSDK_CORE_PROJECT",
]

/**
 * A copy of `base` without ambient Google credentials, the plugin's own
 * ANTIGRAVITY_ACP_* settings and OpenChamber's service token: agy only gets
 * the sign-in it was chosen to use. Windows matches names case-insensitively.
 *
 * On Windows it also turns off agy's background updater, whose `agy --version`
 * child opens a visible console window that `windowsHide` can't reach. agy
 * accepts only the literal "true".
 */
export function withoutAmbientCredentials(
  base: NodeJS.ProcessEnv,
  keep: readonly string[] = [],
  platform: NodeJS.Platform = process.platform,
): NodeJS.ProcessEnv {
  const doomed = new Set(AMBIENT_CREDENTIAL_ENV_KEYS.filter((k) => !keep.includes(k)))
  const env: NodeJS.ProcessEnv = {}
  for (const [key, value] of Object.entries(base)) {
    const name = platform === "win32" ? key.toUpperCase() : key
    if (doomed.has(name) || name.startsWith("ANTIGRAVITY_ACP_") || name.startsWith("OPENCHAMBER_SERVICE_")) continue
    if (platform === "win32" && name === "AGY_CLI_DISABLE_AUTO_UPDATE") continue
    env[key] = value
  }
  if (platform === "win32") env.AGY_CLI_DISABLE_AUTO_UPDATE = "true"
  return env
}

/**
 * Keeps the account's Google login in a file in its own folder, through agy's
 * own setting, instead of the OS keyring entry every account would share.
 */
export function accountAgyEnv(
  home: string,
  base: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): NodeJS.ProcessEnv {
  const env = withoutAmbientCredentials(base, [], platform)
  env.GEMINI_HOME = home
  env.AGY_CLI_FORCE_FILE_TOKEN_STORAGE = "1"
  return env
}

/** Rules and skills every account shares with your normal `~/.gemini`. */
const SHARED_USER_CONFIG = [
  ["AGENTS.md"],
  ["GEMINI.md"],
  ["config", "skills.json"],
  ["config", "skills"],
  ["antigravity-cli", "skills"],
  [ACCOUNT_APP_DATA_DIR, "skills"],
] as const

/**
 * Creates the account's private folder. Your global rules and skills are
 * linked in from `~/.gemini`, so only the login and MCP settings are separate.
 */
export function prepareAccountHome(accountId: string, env: NodeJS.ProcessEnv = process.env): string {
  const home = accountHome(accountId, env)
  fs.mkdirSync(path.join(home, ACCOUNT_APP_DATA_DIR), { recursive: true, mode: 0o700 })
  if (process.platform === "win32") return home
  const userGemini = path.join(env.HOME || os.homedir(), ".gemini")
  for (const segments of SHARED_USER_CONFIG) {
    const target =
      segments[0] === ACCOUNT_APP_DATA_DIR
        ? path.join(userGemini, "antigravity-cli", ...segments.slice(1))
        : path.join(userGemini, ...segments)
    const link = path.join(home, ...segments)
    try {
      if (!fs.existsSync(target)) continue
      fs.lstatSync(link)
      continue
    } catch {}
    try {
      fs.mkdirSync(path.dirname(link), { recursive: true, mode: 0o700 })
      fs.symlinkSync(target, link)
    } catch {}
  }
  return home
}

function isLoginFile(name: string): boolean {
  return name.endsWith("oauth-token") || name === "acp_token.json"
}

/** Files that hold the account's saved Google login. */
export function savedLoginFiles(home: string): string[] {
  const files: string[] = []
  for (const dir of [home, path.join(home, ACCOUNT_APP_DATA_DIR)]) {
    let names: string[] = []
    try {
      names = fs.readdirSync(dir)
    } catch {
      continue
    }
    for (const name of names) {
      const file = path.join(dir, name)
      try {
        if (isLoginFile(name) && fs.lstatSync(file).isFile()) files.push(file)
      } catch {}
    }
  }
  return files
}

export function hasSavedLogin(home: string): boolean {
  return savedLoginFiles(home).length > 0
}
