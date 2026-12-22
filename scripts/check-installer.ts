// Upgrades an oc-agy-acp 0.8.0 install in a temporary home with this platform's
// installer, a local copy of the release zip and a stand-in for OpenChamber.
// On Windows it edits the user PATH, so there it only runs in CI.
// Usage: bun run build:release && bun run scripts/check-installer.ts
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const windows = process.platform === "win32"
if (windows && !process.env.CI) throw new Error("On Windows this check edits your user PATH; it only runs in CI.")

const root = path.resolve(import.meta.dir, "..")
const home = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), "oc-agy-installer-"))
const configDir = path.join(home, ".config", "opencode")
const localAppData = path.join(home, "AppData", "Local")
const oldTarget = path.join(configDir, "oc-agy-acp")
const target = path.join(configDir, "oc-agy")
const oldCommand = windows ? path.join(localAppData, "oc-agy-acp", "bin", "oc-agy-acp.cmd") : path.join(home, ".local", "bin", "oc-agy-acp")
const command = windows ? path.join(localAppData, "oc-agy", "bin", "oc-agy.cmd") : path.join(home, ".local", "bin", "oc-agy")
const login = path.join(home, ".local", "state", "opencode-antigravity-acp", "accounts.json")

function write(file: string, content: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

function powershell(script: string): string {
  const result = spawnSync("powershell", ["-NoProfile", "-Command", script], { encoding: "utf8" })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

let quotaPath = path.join(oldTarget, "openchamber-quota")
const posts: any[] = []
const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(request) {
    const { pathname } = new URL(request.url)
    if (pathname === "/api/guests" && request.method === "GET") {
      return Response.json({ guests: [{ id: "antigravity-quota", path: quotaPath }] })
    }
    if (pathname === "/api/guests") {
      const body = await request.json()
      posts.push(body)
      quotaPath = body.path
      return Response.json({ guest: { id: "antigravity-quota" } })
    }
    const file = Bun.file(path.join(root, "release", path.basename(pathname)))
    return (await file.exists()) ? new Response(file) : new Response("Not found", { status: 404 })
  },
})

const env: Record<string, string | undefined> = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: localAppData }
for (const key of ["XDG_CONFIG_HOME", "XDG_STATE_HOME", "OC_AGY_VERSION", "OC_AGY_NO_QUOTA"]) delete env[key]
// CI's PowerShell 7 passes on its module path, which breaks Windows PowerShell's own cmdlets.
for (const key of Object.keys(env)) if (key.toLowerCase() === "psmodulepath") delete env[key]

async function install(): Promise<string> {
  const name = windows ? "install.ps1" : "install.sh"
  const source = fs.readFileSync(path.join(root, name), "utf8")
  const patched = source.replace(/https:\/\/github\.com\/\$repo\/releases\/latest\/download/i, `http://127.0.0.1:${server.port}`)
  assert.notEqual(patched, source, "the installer's download address was not found")
  const script = path.join(home, name)
  fs.writeFileSync(script, patched)
  const child = Bun.spawn(windows ? ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script] : ["bash", script], {
    env,
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
  console.log(out + err)
  assert.equal(code, 0, "the installer failed")
  return out
}

const userPath = windows ? powershell("[Environment]::GetEnvironmentVariable('Path', 'User')") : ""
try {
  write(path.join(oldTarget, "package.json"), '{ "version": "0.8.0" }')
  write(path.join(oldTarget, "openchamber-quota", "package.json"), "{}")
  write(oldCommand, "old")
  write(login, '{ "version": 1, "accounts": [{ "id": "work", "name": "Work", "createdAt": 1 }], "retired": [] }')
  write(path.join(home, ".config", "openchamber", "settings.json"), `{\n  "desktopLocalPort": ${server.port}\n}\n`)
  write(
    path.join(configDir, "opencode.json"),
    JSON.stringify({ model: "a/b", plugins: [{ package: "./oc-agy-acp", options: { authMethod: "oauth-personal" } }, "keep-me"] }),
  )
  if (windows) {
    powershell(`[Environment]::SetEnvironmentVariable('Path', '${path.dirname(oldCommand)};C:\\keep-me', 'User')`)
  }

  await install()
  assert(!fs.existsSync(oldTarget), "the old plugin folder is still there")
  assert(!fs.existsSync(oldCommand), "the old command is still there")
  assert(fs.existsSync(path.join(target, "dist", "server", "index.js")), "the plugin is missing")
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(configDir, "opencode.json"), "utf8")), {
    model: "a/b",
    plugins: [{ package: "./oc-agy", options: { authMethod: "oauth-personal" } }, "keep-me"],
  })
  assert.deepEqual(posts, [{ path: path.join(target, "openchamber-quota"), replace: true }])
  const list = spawnSync(windows ? "cmd.exe" : command, windows ? ["/d", "/c", command, "list"] : ["list"], { env, encoding: "utf8" })
  assert.equal(list.status, 0, list.stderr)
  assert.match(list.stdout, /Work\s+oc-agy-work\s/)
  if (windows) {
    const entries = powershell("[Environment]::GetEnvironmentVariable('Path', 'User')").split(";")
    assert.deepEqual(entries, ["C:\\keep-me", path.dirname(command)])
  }

  // A second run is a plain update and leaves the extension's approval alone.
  assert.match(await install(), /Already added/)
  assert.equal(posts.length, 1)
  console.log("The installer upgrades oc-agy-acp and updates oc-agy.")
} finally {
  if (windows) powershell(`[Environment]::SetEnvironmentVariable('Path', '${userPath.replaceAll("'", "''")}', 'User')`)
  server.stop(true)
  fs.rmSync(home, { recursive: true, force: true })
}
