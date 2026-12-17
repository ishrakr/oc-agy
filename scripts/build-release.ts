// Builds the release archive the installers download: `oc-agy-acp.zip` with
// one `oc-agy-acp/` folder holding only what runs (the bundled plugin, the GUI
// bundle, the `oc-agy-acp` command and the OpenChamber quota extension).
// Usage: bun run scripts/build-release.ts [out-dir]   (default: release/)
import { createHash } from "node:crypto"
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import { crc32, deflateRawSync } from "node:zlib"

const root = resolve(import.meta.dir, "..")
const outDir = resolve(process.argv[2] ?? join(root, "release"))
const FILES = [
  "package.json",
  "README.md",
  "LICENSE",
  "dist/server",
  "dist/gui-experimental.cjs",
  "bin/oc-agy-acp.js",
  "openchamber-quota/package.json",
  "openchamber-quota/README.md",
  "openchamber-quota/service",
  "openchamber-quota/status",
]

function collect(path: string, into: string[]) {
  const full = join(root, path)
  if (statSync(full).isDirectory()) {
    for (const name of readdirSync(full).sort()) collect(join(path, name), into)
  } else {
    into.push(path.replaceAll("\\", "/"))
  }
}

const paths: string[] = []
for (const path of FILES) collect(path, paths)

// A plain zip (deflate, no extras). The DOS time is fixed, so the same commit
// gives the same archive.
const DOS_TIME = 0
const DOS_DATE = (20 << 9) | (1 << 5) | 1 // 2000-01-01
const locals: Buffer[] = []
const centrals: Buffer[] = []
let offset = 0
for (const path of paths) {
  const data = readFileSync(join(root, path))
  const packed = deflateRawSync(data, { level: 9 })
  const name = Buffer.from(`oc-agy-acp/${path}`, "utf8")
  const crc = crc32(data)
  const mode = path.startsWith("bin/") ? 0o100755 : 0o100644
  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4)
  local.writeUInt16LE(0x0800, 6) // UTF-8 names
  local.writeUInt16LE(8, 8)
  local.writeUInt16LE(DOS_TIME, 10)
  local.writeUInt16LE(DOS_DATE, 12)
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(packed.length, 18)
  local.writeUInt32LE(data.length, 22)
  local.writeUInt16LE(name.length, 26)
  locals.push(local, name, packed)
  const central = Buffer.alloc(46)
  central.writeUInt32LE(0x02014b50, 0)
  central.writeUInt16LE((3 << 8) | 20, 4) // made by Unix, so the mode below is honoured
  central.writeUInt16LE(20, 6)
  central.writeUInt16LE(0x0800, 8)
  central.writeUInt16LE(8, 10)
  central.writeUInt16LE(DOS_TIME, 12)
  central.writeUInt16LE(DOS_DATE, 14)
  central.writeUInt32LE(crc, 16)
  central.writeUInt32LE(packed.length, 20)
  central.writeUInt32LE(data.length, 24)
  central.writeUInt16LE(name.length, 28)
  central.writeUInt32LE((mode << 16) >>> 0, 38)
  central.writeUInt32LE(offset, 42)
  centrals.push(central, name)
  offset += local.length + name.length + packed.length
}
const directory = Buffer.concat(centrals)
const end = Buffer.alloc(22)
end.writeUInt32LE(0x06054b50, 0)
end.writeUInt16LE(paths.length, 8)
end.writeUInt16LE(paths.length, 10)
end.writeUInt32LE(directory.length, 12)
end.writeUInt32LE(offset, 16)
const zip = Buffer.concat([...locals, directory, end])

mkdirSync(outDir, { recursive: true })
const out = join(outDir, "oc-agy-acp.zip")
writeFileSync(out, zip)
const sha = createHash("sha256").update(zip).digest("hex")
writeFileSync(`${out}.sha256`, `${sha}  oc-agy-acp.zip\n`)
console.log(`${relative(root, out) || out}  ${paths.length} files  ${(zip.length / 1024).toFixed(1)} KB  sha256 ${sha}`)
