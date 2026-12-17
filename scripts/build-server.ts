// Builds the committed `dist/server/`: the plugin and its RPC contract as plain
// JavaScript with every dependency bundled in. OpenCode loads it as is, so an
// install is a download: no TypeScript loader, no `bun install`, no node_modules.
import { rm } from "node:fs/promises"
import { resolve } from "node:path"

const outdir = resolve("dist/server")
await rm(outdir, { recursive: true, force: true })
for (const entry of ["index", "rpc"]) {
  const result = await Bun.build({
    entrypoints: [resolve(`src/${entry}.ts`)],
    outdir,
    target: "node",
    format: "esm",
  })
  const artifact = result.outputs[0]
  if (!result.success || !artifact) {
    console.error(result.logs.map((log) => log.message).join("\n") || "Build failed")
    process.exit(1)
  }
  console.log(`dist/server/${entry}.js  ${(artifact.size / 1024).toFixed(1)} KB`)
}
