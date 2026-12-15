import childProcess from "node:child_process"
import { mkdirSync } from "node:fs"
import path from "node:path"
import type { QuotaProviderUsageData, QuotaProviderWindow } from "@openchamber/sdk"
// `~/.local/bin` and Homebrew are often missing from a service's PATH; this checks them too.
import { resolveAgyBinary } from "../../src/acp-client.ts"
import {
  MAIN_ACCOUNT_ID,
  accountAgyArgs,
  accountAgyEnv,
  accountHome,
  hasSavedLogin,
  readRegistry,
  stateDir,
  withoutAmbientCredentials,
} from "../../src/accounts.ts"

const FIVE_HOURS = 5 * 3_600
const DAY = 24 * 3_600
const WEEK = 7 * DAY
/** Inside OpenChamber's 20 s deadline for one service request. */
const AGY_TIMEOUT_MS = 15_000
const ERROR_MAX = 2_000

interface AgyBucket {
  readonly id?: string
  readonly name?: string
  readonly window?: string
  readonly remaining_fraction?: number
  readonly reset_time?: string
}

interface AgyGroup {
  readonly name?: string
  readonly buckets?: readonly AgyBucket[]
}

/** The JSON `agy -p "/quota" --output-format json` prints. */
export interface AgyQuotaOutput {
  readonly status?: string
  readonly response?: string
  readonly command?: { readonly name?: string; readonly data?: { readonly groups?: readonly AgyGroup[] } }
}

function windowSeconds(bucket: AgyBucket): number | null {
  const w = `${bucket.window ?? ""} ${bucket.id ?? ""}`.toLowerCase()
  if (w.includes("week") || w.includes("7d")) return WEEK
  if (w.includes("5h") || w.includes("five")) return FIVE_HOURS
  if (w.includes("day")) return DAY
  return null
}

function windowKey(bucket: AgyBucket, seconds: number | null): string {
  if (seconds === WEEK) return "weekly"
  if (seconds === FIVE_HOURS) return "5h"
  if (seconds === DAY) return "daily"
  return (bucket.window || bucket.id || "limit").toLowerCase().replace(/[^a-z0-9_-]+/g, "_")
}

function toWindow(bucket: AgyBucket, seconds: number | null): QuotaProviderWindow {
  const remaining = typeof bucket.remaining_fraction === "number" ? bucket.remaining_fraction : null
  const resetAt = bucket.reset_time ? Date.parse(bucket.reset_time) : Number.NaN
  return {
    usedPercent: remaining === null ? null : Math.round(Math.min(100, Math.max(0, (1 - remaining) * 100)) * 10) / 10,
    windowSeconds: seconds,
    // agy gives an epoch-zero time for a window that has not started.
    resetAt: Number.isFinite(resetAt) && resetAt > 0 ? resetAt : null,
  }
}

/** One card per agy model group (Gemini, Claude & GPT), with its 5-hour and weekly windows. */
export function toUsageData(output: AgyQuotaOutput): QuotaProviderUsageData {
  const groups = output?.command?.data?.groups ?? []
  if (!Array.isArray(groups)) return failure("agy returned malformed quota groups.")
  const models: Record<string, { windows: Record<string, QuotaProviderWindow> }> = Object.create(null)
  for (const group of groups) {
    const name = typeof group?.name === "string" && group.name.trim()
    if (!name || !Array.isArray(group.buckets)) continue
    const windows: Record<string, QuotaProviderWindow> = Object.create(null)
    for (const bucket of group.buckets) {
      if (!bucket || typeof bucket !== "object" ||
          (bucket.window !== undefined && typeof bucket.window !== "string") ||
          (bucket.id !== undefined && typeof bucket.id !== "string")) continue
      const seconds = windowSeconds(bucket)
      windows[windowKey(bucket, seconds)] = toWindow(bucket, seconds)
    }
    if (Object.keys(windows).length > 0) models[name] = { windows }
  }
  if (Object.keys(models).length === 0) {
    return failure(
      typeof output?.response === "string" && output.response.trim()
        ? `agy reported no quota groups: ${output.response.trim()}`
        : "agy reported no quota groups. Sign in with `agy` and try again.",
    )
  }
  // Top-level windows summarise the groups: for each window, the group
  // closest to its limit.
  const windows: Record<string, QuotaProviderWindow> = Object.create(null)
  for (const model of Object.values(models)) {
    for (const [key, window] of Object.entries(model.windows)) {
      const current = windows[key]
      if (!current || (window.usedPercent ?? -1) > (current.usedPercent ?? -1)) windows[key] = window
    }
  }
  return { ok: true, configured: true, usage: { windows, models } }
}

export function failure(error: string): QuotaProviderUsageData {
  return { ok: false, configured: true, error: error.slice(0, ERROR_MAX), usage: null }
}

/**
 * Runs `agy -p "/quota"`: a local command, no model turn and no token use.
 * With `home`, it reads that extra account's quota from its own folder.
 */
export function runAgyQuota(
  binary?: string,
  cwd = defaultCwd(),
  home?: string,
  env = process.env,
): Promise<QuotaProviderUsageData> {
  return new Promise<QuotaProviderUsageData>((resolve) => {
    binary ??= resolveAgyBinary(env)
    const args = ["-p", "/quota", "--output-format", "json", ...(home ? accountAgyArgs(home) : [])]
    const child = childProcess.execFile(
      binary,
      args,
      { cwd, env: home ? accountAgyEnv(home, env) : withoutAmbientCredentials(env), windowsHide: true, timeout: AGY_TIMEOUT_MS, maxBuffer: 1_000_000 },
      (error, stdout, stderr) => {
        if (error && (error as NodeJS.ErrnoException).code === "ENOENT") {
          resolve(failure(`agy was not found (${binary}). Install the Antigravity CLI or set AGY_BIN.`))
          return
        }
        let parsed: AgyQuotaOutput | undefined
        try {
          parsed = JSON.parse(stdout) as AgyQuotaOutput
        } catch {}
        if (error || !parsed) {
          const detail = (stderr || error?.message || "invalid output").trim().split("\n").slice(-3).join(" ")
          resolve(failure(`agy /quota failed: ${detail}`))
          return
        }
        try {
          if (parsed.status && parsed.status !== "SUCCESS") {
            resolve(failure(`agy /quota answered ${parsed.status}: ${(parsed.response ?? "").trim()}`))
          } else {
            resolve(toUsageData(parsed))
          }
        } catch {
          resolve(failure("agy returned malformed quota data."))
        }
      },
    )
    // agy would wait for a sign-in code on a signed-out account.
    child.stdin?.end()
  }).catch((err) => failure(err instanceof Error ? err.message : "Could not start agy."))
}

/** One account's quota as the section shows it. */
export interface AccountQuota {
  /** "main" for your normal agy login, else the account's ID. */
  readonly id: string
  readonly name: string
  readonly data: QuotaProviderUsageData
}

/** What GET /usage answers: your normal login first, then each extra account. */
export interface AccountsQuota {
  readonly accounts: readonly AccountQuota[]
}

/** The quota of every account; signed-out accounts say how to sign in instead of running agy. */
export async function readAllQuotas(
  binary?: string,
  cwd = defaultCwd(),
  env: NodeJS.ProcessEnv = process.env,
  onProgress?: (result: AccountsQuota) => void,
): Promise<AccountsQuota> {
  // One agy at a time: each run takes about 240 MB inside OpenChamber's memory limit.
  const registry = readRegistry(env)
  const accounts: AccountQuota[] = registry.accounts.map(({ id, name }) => ({ id, name, data: failure("Reading quota…") }))
  if (registry.mainEnabled) accounts.unshift({ id: MAIN_ACCOUNT_ID, name: "Main", data: failure("Reading quota…") })
  onProgress?.({ accounts })
  for (const [index, { id, name }] of accounts.entries()) {
    try {
      const home = id === MAIN_ACCOUNT_ID ? undefined : accountHome(id, env)
      const data = home && !hasSavedLogin(home)
        ? failure(`Not signed in. Run: oc-agy-acp login "${name}"`)
        : await runAgyQuota(binary, cwd, home, env)
      accounts[index] = { id, name, data }
    } catch {
      accounts[index] = { id, name, data: failure("Could not read this account's folder.") }
    }
  }
  return { accounts }
}

/** agy treats its working folder as a workspace; keep it out of real projects. */
function defaultCwd(): string {
  const dir = process.env.OPENCHAMBER_SERVICE_DATA_DIR || path.join(stateDir(), "quota")
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 })
  } catch {}
  return dir
}
