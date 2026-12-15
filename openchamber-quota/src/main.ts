// Local service for the Antigravity section in Work Status. OpenChamber starts
// it; the section reads the quota from GET /usage through the host proxy.
import http from "node:http"
import { readAllQuotas, type AccountsQuota } from "./quota.ts"

const port = Number(process.env.OPENCHAMBER_SERVICE_PORT)
const serviceToken = process.env.OPENCHAMBER_SERVICE_TOKEN ?? ""
if (!port || !serviceToken) {
  console.error("OPENCHAMBER_SERVICE_PORT and OPENCHAMBER_SERVICE_TOKEN are required")
  process.exit(1)
}

/**
 * Each read starts agy once per account (about 2 s and 240 MB each).
 * Refreshes from several screens share one run, and a reading where any
 * account answered is reused for a minute.
 */
const CACHE_MS = 60_000
let inFlight: Promise<AccountsQuota> | undefined
let partial: AccountsQuota | undefined
let cached: { at: number; data: AccountsQuota } | undefined
const readQuota = async () => {
  const started = Date.now()
  if (cached && started - cached.at < CACHE_MS) return cached.data
  inFlight ??= readAllQuotas(undefined, undefined, process.env, (progress) => { partial = progress })
    .then((data) => {
      cached = data.accounts.some((a) => a.data.ok) ? { at: started, data } : undefined
      return data
    })
    .finally(() => {
      inFlight = undefined
      partial = undefined
    })
  // A slow account must not cost the whole section its 20 s host deadline.
  // Keep the shared sequential read running and cache the completed result.
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([inFlight, new Promise<AccountsQuota>((resolve) => {
      timer = setTimeout(() => resolve(partial ?? { accounts: [] }), 18_000)
    })])
  } finally {
    clearTimeout(timer)
  }
}

const send = (res: http.ServerResponse, status: number, body: AccountsQuota | { ok: true } | { error: string }): void => {
  res.writeHead(status, { "Content-Type": "application/json" })
  res.end(JSON.stringify(body))
}

const server = http.createServer((req, res) => {
  if (req.headers.authorization !== `Bearer ${serviceToken}`) {
    send(res, 401, { error: "unauthorized" })
    return
  }
  const pathname = req.url?.split("?", 1)[0]
  if (pathname === "/health") {
    send(res, 200, { ok: true })
    return
  }
  if (pathname === "/usage" && req.method === "GET") {
    readQuota()
      .then((data) => send(res, 200, data))
      .catch(() => send(res, 500, { error: "could not read the quota" }))
    return
  }
  send(res, 404, { error: "not-found" })
})

server.listen(port, "127.0.0.1")
