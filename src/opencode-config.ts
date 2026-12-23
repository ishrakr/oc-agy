// Turns the plugin on or off in OpenCode's global config, for the installers.
// The installed plugin lives next to the config file, so the entry is the
// relative path "./oc-agy", which OpenCode resolves from that file.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

export const PLUGIN_DIR_NAME = "oc-agy"
export const PLUGIN_ENTRY = `./${PLUGIN_DIR_NAME}`
const SCHEMA = "https://opencode.ai/config.json"
// Entries from earlier install methods; a second copy would load the plugin twice.
const LEGACY_ENTRY = /^(?:(?:\.\/)?oc-agy-acp|(?:github:|@)ishrakr\/oc-agy(?:-acp)?(?:[#@].*)?)$/
/** What the installers wrote before 0.9.0. */
const OLD_PLUGIN_ENTRY = "./oc-agy-acp"

export function openCodeConfigDir(env: NodeJS.ProcessEnv = process.env): string {
  const home = (process.platform === "win32" && env.USERPROFILE) || env.HOME || os.homedir()
  return path.join(env.XDG_CONFIG_HOME?.trim() || path.join(home, ".config"), "opencode")
}

/** The global config file OpenCode reads: opencode.jsonc wins over opencode.json. */
export function openCodeConfigPath(dir: string = openCodeConfigDir()): string {
  const jsonc = path.join(dir, "opencode.jsonc")
  return fs.existsSync(jsonc) ? jsonc : path.join(dir, "opencode.json")
}

/** JSON with comments and trailing commas removed; strings are left alone. */
export function stripJsonc(text: string): string {
  let out = ""
  let lastComma = -1
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') {
      let j = i + 1
      while (j < text.length && text[j] !== '"') j += text[j] === "\\" ? 2 : 1
      out += text.slice(i, j + 1)
      lastComma = -1
      i = j
    } else if (ch === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++
      out += "\n"
    } else if (ch === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2)
      i = end < 0 ? text.length : end + 1
    } else {
      if ((ch === "}" || ch === "]") && lastComma >= 0) out = out.slice(0, lastComma) + out.slice(lastComma + 1)
      if (ch === ",") lastComma = out.length
      else if (!/\s/.test(ch)) lastComma = -1
      out += ch
    }
  }
  return out
}

type PluginEntry = string | { package?: unknown; options?: unknown; [key: string]: unknown }

function entryTarget(entry: PluginEntry): string | undefined {
  if (typeof entry === "string") return entry
  return typeof entry?.package === "string" ? entry.package : undefined
}

function isOurs(entry: PluginEntry): boolean {
  const target = entryTarget(entry)
  return target === PLUGIN_ENTRY || target === PLUGIN_DIR_NAME || (target !== undefined && LEGACY_ENTRY.test(target))
}

export type ConfigChange = { readonly file: string; readonly changed: boolean; readonly message: string }

/** Adds "./oc-agy" to `plugins` (keeping options of an earlier entry) and drops older entries for this plugin. */
export function enablePlugin(file: string = openCodeConfigPath()): ConfigChange {
  return editPlugins(file, (plugins) => {
    const previous = plugins.find((entry) => isOurs(entry) && typeof entry === "object" && entry !== null && entry.options !== undefined)
    const options = typeof previous === "object" && previous !== null ? previous.options : undefined
    const entry: PluginEntry = options === undefined ? PLUGIN_ENTRY : { package: PLUGIN_ENTRY, options }
    const next = plugins.filter((entry) => !isOurs(entry))
    const at = plugins.findIndex(isOurs)
    next.splice(at < 0 ? next.length : at, 0, entry)
    return next
  }, true)
}

/** Removes every entry for this plugin from `plugins`. */
export function disablePlugin(file: string = openCodeConfigPath()): ConfigChange {
  return editPlugins(file, (plugins) => plugins.filter((entry) => !isOurs(entry)), false)
}

function editPlugins(file: string, edit: (plugins: PluginEntry[]) => PluginEntry[], create: boolean): ConfigChange {
  if (!fs.existsSync(file)) {
    if (!create) return { file, changed: false, message: `${file} does not exist; nothing to change.` }
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const config = { $schema: SCHEMA, plugins: edit([]) }
    fs.writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`)
    return { file, changed: true, message: `Created ${file} with the plugin enabled.` }
  }
  const original = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")
  const plain = stripJsonc(original)
  let config: Record<string, unknown>
  try {
    config = original.trim() === "" ? {} : JSON.parse(plain)
  } catch (err) {
    throw new Error(`Could not read ${file}: ${err instanceof Error ? err.message : String(err)}`)
  }
  if (typeof config !== "object" || config === null || Array.isArray(config)) throw new Error(`${file} is not a JSON object.`)
  const before = Array.isArray(config.plugins) ? (config.plugins as PluginEntry[]) : []
  if (config.plugins !== undefined && !Array.isArray(config.plugins)) throw new Error(`"plugins" in ${file} is not a list.`)
  const after = edit(before)
  if (JSON.stringify(after) === JSON.stringify(before)) return { file, changed: false, message: `${file} is already up to date.` }

  if (plain === original) {
    const next = after.length > 0 || config.plugins !== undefined ? { ...config, plugins: after } : config
    fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`)
    return { file, changed: true, message: `Updated "plugins" in ${file}.` }
  }
  // A file with comments or trailing commas is edited in place, and only when that is unambiguous.
  if (config.plugins === undefined) {
    const brace = original.indexOf("{")
    const line = `\n  "plugins": ${JSON.stringify(after)},`
    fs.writeFileSync(file, `${original.slice(0, brace + 1)}${line}${original.slice(brace + 1)}`)
    return { file, changed: true, message: `Added "plugins" to ${file}.` }
  }
  const renamed = original.replaceAll(JSON.stringify(OLD_PLUGIN_ENTRY), JSON.stringify(PLUGIN_ENTRY))
  if (JSON.stringify(JSON.parse(stripJsonc(renamed)).plugins) === JSON.stringify(after)) {
    fs.writeFileSync(file, renamed)
    return { file, changed: true, message: `Updated "plugins" in ${file}.` }
  }
  throw new Error(
    `${file} has comments or trailing commas, so it was left as it is. Set its "plugins" list to:\n  "plugins": ${JSON.stringify(after)}`,
  )
}
