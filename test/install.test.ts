import { afterEach, describe, expect, test } from "bun:test"
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { disablePlugin, enablePlugin, stripJsonc } from "../src/opencode-config.js"

const dirs: string[] = []
function configFile(content?: string, name = "opencode.json"): string {
  const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), "oc-agy-config-"))
  dirs.push(dir)
  const file = path.join(dir, name)
  if (content !== undefined) fs.writeFileSync(file, content)
  return file
}
const read = (file: string) => JSON.parse(stripJsonc(fs.readFileSync(file, "utf8")))

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe("OpenCode config editing", () => {
  test("creates the global config when there is none", () => {
    const file = configFile()
    expect(enablePlugin(file).changed).toBe(true)
    expect(read(file)).toEqual({ $schema: "https://opencode.ai/config.json", plugins: ["./oc-agy-acp"] })
  })

  test("adds the plugin and keeps every other setting and plugin", () => {
    const file = configFile(JSON.stringify({ model: "a/b", plugins: ["other-plugin"], providers: { x: { y: 1 } } }))
    enablePlugin(file)
    expect(read(file)).toEqual({ model: "a/b", plugins: ["other-plugin", "./oc-agy-acp"], providers: { x: { y: 1 } } })
    expect(enablePlugin(file).changed).toBe(false)
  })

  test("replaces earlier install methods and keeps their options", () => {
    const file = configFile(JSON.stringify({
      plugins: ["github:ishrakr/oc-agy-acp#beb8af1", { package: "@ishrakr/oc-agy-acp", options: { authMethod: "gemini-api-key" } }, "keep-me"],
    }))
    enablePlugin(file)
    expect(read(file).plugins).toEqual(["keep-me", { package: "./oc-agy-acp", options: { authMethod: "gemini-api-key" } }])
  })

  test("disable removes only this plugin", () => {
    const file = configFile(JSON.stringify({ plugins: ["keep-me", "./oc-agy-acp", "github:ishrakr/oc-agy-acp"] }))
    expect(disablePlugin(file).changed).toBe(true)
    expect(read(file).plugins).toEqual(["keep-me"])
    expect(disablePlugin(configFile()).changed).toBe(false)
  })

  test("adds plugins to a JSONC file without plugins and keeps its comments", () => {
    const file = configFile('{\n  // my model\n  "model": "a/b",\n}\n', "opencode.jsonc")
    enablePlugin(file)
    const text = fs.readFileSync(file, "utf8")
    expect(text).toContain("// my model")
    expect(read(file)).toEqual({ plugins: ["./oc-agy-acp"], model: "a/b" })
  })

  test("refuses to rewrite a JSONC plugins list and says what to set", () => {
    const file = configFile('{\n  // mine\n  "plugins": ["x"],\n}\n', "opencode.jsonc")
    expect(() => enablePlugin(file)).toThrow('"plugins": ["x","./oc-agy-acp"]')
    expect(fs.readFileSync(file, "utf8")).toContain("// mine")
  })

  test("leaves URLs with // inside strings alone", () => {
    expect(JSON.parse(stripJsonc('{"$schema": "https://opencode.ai/config.json"}'))).toEqual({
      $schema: "https://opencode.ai/config.json",
    })
  })
})

describe("committed server bundle", () => {
  test("package exports point at bundled JavaScript with no runtime dependencies", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(import.meta.dir, "..", "package.json"), "utf8"))
    expect(pkg.exports["."]).toBe("./dist/server/index.js")
    expect(pkg.exports["./rpc"]).toBe("./dist/server/rpc.js")
    expect(pkg.dependencies).toBeUndefined()
    expect(pkg.peerDependencies).toBeUndefined()
    for (const entry of ["index.js", "rpc.js"]) {
      const code = fs.readFileSync(path.join(import.meta.dir, "..", "dist", "server", entry), "utf8")
      const imports = [...code.matchAll(/^import .* from "([^"]+)";?$/gm)].map((m) => m[1])
      expect(imports.filter((spec) => !spec.startsWith("node:"))).toEqual([])
    }
  })

  test("the release builder makes a zip with the plugin, the command and the quota extension", () => {
    const out = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), "oc-agy-release-"))
    dirs.push(out)
    const result = spawnSync(process.execPath, ["run", "scripts/build-release.ts", out], {
      cwd: path.join(import.meta.dir, ".."),
      encoding: "utf8",
    })
    expect(result.status).toBe(0)
    const python = process.platform === "win32" ? "python" : "python3"
    const listing = spawnSync(python, ["-c", "import sys, zipfile; z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print('\\n'.join(z.namelist()))", path.join(out, "oc-agy-acp.zip")], { encoding: "utf8" })
    if (listing.error) return // no Python on this runner
    expect(listing.status).toBe(0)
    const files = listing.stdout.trim().split(/\r?\n/)
    for (const file of [
      "oc-agy-acp/package.json",
      "oc-agy-acp/dist/server/index.js",
      "oc-agy-acp/dist/server/rpc.js",
      "oc-agy-acp/dist/gui-experimental.cjs",
      "oc-agy-acp/bin/oc-agy-acp.js",
      "oc-agy-acp/openchamber-quota/package.json",
      "oc-agy-acp/openchamber-quota/service/main.js",
      "oc-agy-acp/openchamber-quota/status/main.js",
    ]) expect(files).toContain(file)
    expect(files.some((f) => f.startsWith("oc-agy-acp/src/") || f.includes("node_modules"))).toBe(false)
  })
})
