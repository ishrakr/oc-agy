#!/usr/bin/env node
// src/cli.ts
import { spawn } from "node:child_process";
import fs4 from "node:fs";
import readline from "node:readline/promises";

// src/acp-client.ts
import fs2 from "node:fs";
import os2 from "node:os";
import path2 from "node:path";

// src/accounts.ts
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// src/account-ids.ts
var MAIN_PROVIDER_ID = "oc-agy";
var OLD_PROVIDER_ID = "oc-agy-acp";
var MAIN_ACCOUNT_ID = "main";
function isExtraAccountId(id) {
  return typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,31}$/.test(id) && id !== MAIN_ACCOUNT_ID;
}
function accountProviderID(accountId) {
  if (accountId === MAIN_ACCOUNT_ID)
    return MAIN_PROVIDER_ID;
  const base = /^acp(-|$)/.test(accountId) ? OLD_PROVIDER_ID : MAIN_PROVIDER_ID;
  return `${base}-${accountId}`;
}

// src/accounts.ts
var ACCOUNT_APP_DATA_DIR = "antigravity-acp";
var REGISTRY_FILE = "accounts.json";
var NAME_MAX = 40;
var ID_MAX = 32;
function stateDir(env = process.env) {
  const override = env.ANTIGRAVITY_ACP_STATE_DIR?.trim();
  if (override)
    return path.resolve(override);
  const home = process.platform === "win32" && env.USERPROFILE || env.HOME || os.homedir();
  const stateHome = env.XDG_STATE_HOME?.trim() || path.join(home, ".local", "state");
  return path.resolve(stateHome, "opencode-antigravity-acp");
}
function registryPath(env = process.env) {
  return path.join(stateDir(env), REGISTRY_FILE);
}
function accountHome(accountId, env = process.env) {
  if (!isExtraAccountId(accountId))
    throw new Error("Invalid Antigravity account ID");
  const root = path.join(stateDir(env), "accounts");
  const home = path.join(root, accountId);
  for (const dir of [root, home, path.join(home, ACCOUNT_APP_DATA_DIR)]) {
    const existing = fs.lstatSync(dir, { throwIfNoEntry: false });
    if (existing && !existing.isDirectory())
      throw new Error("Invalid Antigravity account folder.");
  }
  return home;
}
function readRegistry(env = process.env) {
  const file = registryPath(env);
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT")
      throw new Error(`Cannot read account registry: ${file}`);
    raw = { accounts: [] };
  }
  if (!Array.isArray(raw?.accounts) || raw.version !== undefined && raw.version !== 1 || raw.main !== undefined && typeof raw.main?.enabled !== "boolean" || raw.retired !== undefined && (!Array.isArray(raw.retired) || !raw.retired.every(isExtraAccountId))) {
    throw new Error(`Invalid account registry: ${file}`);
  }
  const retired = raw.retired ?? [];
  const seen = new Set(retired);
  const accounts = [];
  for (const item of raw.accounts) {
    const id = item?.id;
    const name = item?.name;
    if (!isExtraAccountId(id) || seen.has(id) || typeof name !== "string" || !name.trim())
      continue;
    seen.add(id);
    const createdAt = item.createdAt;
    accounts.push({ id, name: name.trim().slice(0, NAME_MAX), createdAt: typeof createdAt === "number" ? createdAt : 0 });
  }
  return { accounts, retired, mainEnabled: raw.main?.enabled !== false };
}
function writeAccounts(accounts, env = process.env, mainEnabled, expected) {
  const file = registryPath(env);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 448 });
  const tmp = `${file}.tmp`;
  const fd = fs.openSync(tmp, "wx", 384);
  try {
    const current = readRegistry(env);
    if (expected && JSON.stringify(expected) !== JSON.stringify(current)) {
      throw new Error("The account list changed. Check oc-agy list and try again.");
    }
    const active = new Set(accounts.map((a) => a.id));
    if (current.retired.some((id) => active.has(id)))
      throw new Error("Cannot reuse a removed account ID");
    const retired = [...current.retired, ...current.accounts.map((a) => a.id).filter((id) => !active.has(id))];
    const enabled = mainEnabled ?? current.mainEnabled;
    const registry = { version: 1, ...enabled ? {} : { main: { enabled: false } }, accounts, retired };
    fs.writeFileSync(fd, `${JSON.stringify(registry, null, 2)}
`);
    fs.closeSync(fd);
    fs.renameSync(tmp, file);
  } catch (error) {
    try {
      fs.closeSync(fd);
    } catch {}
    fs.rmSync(tmp, { force: true });
    throw error;
  }
}
function validateAccountName(name) {
  const trimmed = name.trim();
  if (!trimmed)
    throw new Error('Give the account a name, such as "Work".');
  if (trimmed.startsWith("--"))
    throw new Error("Account names cannot start with --.");
  if (trimmed.length > NAME_MAX)
    throw new Error(`Account names have at most ${NAME_MAX} characters.`);
  if (/[\u0000-\u001f\u007f]/.test(trimmed))
    throw new Error("Account names cannot hold control characters.");
  if (trimmed.toLowerCase() === MAIN_ACCOUNT_ID) {
    throw new Error('"main" is your normal agy login; pick another name.');
  }
  return trimmed;
}
function newAccountId(name, taken) {
  const used = new Set(taken);
  used.add(MAIN_ACCOUNT_ID);
  const base = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, ID_MAX - 3).replace(/-+$/, "") || "account";
  if (!used.has(base) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(base))
    return base;
  for (let n = 2;; n++) {
    const suffix = `-${n}`;
    const id = base.slice(0, ID_MAX - suffix.length) + suffix;
    if (!used.has(id))
      return id;
  }
}
function findAccount(accounts, query) {
  const q = query.trim().toLowerCase();
  return accounts.find((a) => a.name.toLowerCase() === q) ?? accounts.find((a) => a.id === q);
}
function accountAgyArgs(home) {
  return ["--gemini_dir", home, "--app_data_dir", ACCOUNT_APP_DATA_DIR];
}
var AMBIENT_CREDENTIAL_ENV_KEYS = [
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
  "CLOUDSDK_CORE_PROJECT"
];
function withoutAmbientCredentials(base, keep = [], platform = process.platform) {
  const doomed = new Set(AMBIENT_CREDENTIAL_ENV_KEYS.filter((k) => !keep.includes(k)));
  const env = {};
  for (const [key, value] of Object.entries(base)) {
    const name = platform === "win32" ? key.toUpperCase() : key;
    if (doomed.has(name) || name.startsWith("ANTIGRAVITY_ACP_") || name.startsWith("OPENCHAMBER_SERVICE_"))
      continue;
    if (platform === "win32" && name === "AGY_CLI_DISABLE_AUTO_UPDATE")
      continue;
    env[key] = value;
  }
  if (platform === "win32")
    env.AGY_CLI_DISABLE_AUTO_UPDATE = "true";
  return env;
}
function accountAgyEnv(home, base = process.env, platform = process.platform) {
  const env = withoutAmbientCredentials(base, [], platform);
  env.GEMINI_HOME = home;
  env.AGY_CLI_FORCE_FILE_TOKEN_STORAGE = "1";
  return env;
}
var SHARED_USER_CONFIG = [
  ["AGENTS.md"],
  ["GEMINI.md"],
  ["config", "skills.json"],
  ["config", "skills"],
  ["antigravity-cli", "skills"],
  [ACCOUNT_APP_DATA_DIR, "skills"]
];
function prepareAccountHome(accountId, env = process.env) {
  const home = accountHome(accountId, env);
  fs.mkdirSync(path.join(home, ACCOUNT_APP_DATA_DIR), { recursive: true, mode: 448 });
  if (process.platform === "win32")
    return home;
  const userGemini = path.join(env.HOME || os.homedir(), ".gemini");
  for (const segments of SHARED_USER_CONFIG) {
    const target = segments[0] === ACCOUNT_APP_DATA_DIR ? path.join(userGemini, "antigravity-cli", ...segments.slice(1)) : path.join(userGemini, ...segments);
    const link = path.join(home, ...segments);
    try {
      if (!fs.existsSync(target))
        continue;
      fs.lstatSync(link);
      continue;
    } catch {}
    try {
      fs.mkdirSync(path.dirname(link), { recursive: true, mode: 448 });
      fs.symlinkSync(target, link);
    } catch {}
  }
  return home;
}
function isLoginFile(name) {
  return name.endsWith("oauth-token") || name === "acp_token.json";
}
function savedLoginFiles(home) {
  const files = [];
  for (const dir of [home, path.join(home, ACCOUNT_APP_DATA_DIR)]) {
    let names = [];
    try {
      names = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      const file = path.join(dir, name);
      try {
        if (isLoginFile(name) && fs.lstatSync(file).isFile())
          files.push(file);
      } catch {}
    }
  }
  return files;
}
function hasSavedLogin(home) {
  return savedLoginFiles(home).length > 0;
}

// src/acp-client.ts
class AgyNotFoundError extends Error {
  constructor(binary) {
    super(`Antigravity CLI ("${binary}") was not found. Install Antigravity CLI, sign in with "agy", and ensure "agy" is in PATH (or set AGY_BIN=/path/to/agy).`);
    this.name = "AgyNotFoundError";
  }
}
function isExecutableFile(filePath) {
  try {
    const stat = fs2.statSync(filePath);
    if (!stat.isFile())
      return false;
    fs2.accessSync(filePath, process.platform === "win32" ? fs2.constants.F_OK : fs2.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}
function resolveAgyBinary(env = process.env, platform = process.platform) {
  const windows = platform === "win32";
  const unquote = (value) => windows ? value.replace(/^"(.*)"$/, "$1") : value;
  const override = unquote(env.AGY_BIN?.trim() ?? "");
  if (override) {
    if (windows && /\.(cmd|bat)$/i.test(override)) {
      throw new Error("Set AGY_BIN to the native agy.exe, not a batch script.");
    }
    return override.includes(path2.sep) || override.includes("/") ? path2.resolve(override) : override;
  }
  const searchPath = env.PATH ?? (windows ? env.Path : undefined) ?? "";
  for (const dir of searchPath.split(windows ? ";" : ":").map(unquote)) {
    if (!dir)
      continue;
    const candidate = path2.resolve(dir, windows ? "agy.exe" : "agy");
    if (isExecutableFile(candidate))
      return candidate;
  }
  const home = windows && env.USERPROFILE || env.HOME || os2.homedir();
  const fallbackPaths = windows ? [
    ...env.LOCALAPPDATA ? [
      path2.join(env.LOCALAPPDATA, "agy", "bin", "agy.exe"),
      path2.join(env.LOCALAPPDATA, "Programs", "Antigravity", "bin", "agy.exe")
    ] : [],
    ...home ? [path2.join(home, ".local", "bin", "agy.exe")] : []
  ] : [
    ...home ? [path2.join(home, ".local", "bin", "agy"), path2.join(home, "bin", "agy")] : [],
    "/opt/homebrew/bin/agy",
    "/usr/local/bin/agy",
    "/opt/Antigravity/bin/agy",
    "/usr/bin/agy"
  ];
  for (const candidate of fallbackPaths) {
    if (isExecutableFile(candidate))
      return path2.resolve(candidate);
  }
  if (windows)
    throw new AgyNotFoundError("agy.exe");
  return "agy";
}
var MAX_STDOUT_BUFFER_BYTES = 16 * 1024 * 1024;

// src/opencode-config.ts
import fs3 from "node:fs";
import os3 from "node:os";
import path3 from "node:path";
var PLUGIN_DIR_NAME = "oc-agy";
var PLUGIN_ENTRY = `./${PLUGIN_DIR_NAME}`;
var SCHEMA = "https://opencode.ai/config.json";
var LEGACY_ENTRY = /^(?:(?:\.\/)?oc-agy-acp|(?:github:|@)ishrakr\/oc-agy(?:-acp)?(?:[#@].*)?)$/;
var OLD_PLUGIN_ENTRY = "./oc-agy-acp";
function openCodeConfigDir(env = process.env) {
  const home = process.platform === "win32" && env.USERPROFILE || env.HOME || os3.homedir();
  return path3.join(env.XDG_CONFIG_HOME?.trim() || path3.join(home, ".config"), "opencode");
}
function openCodeConfigPath(dir = openCodeConfigDir()) {
  const jsonc = path3.join(dir, "opencode.jsonc");
  return fs3.existsSync(jsonc) ? jsonc : path3.join(dir, "opencode.json");
}
function stripJsonc(text) {
  let out = "";
  let lastComma = -1;
  for (let i = 0;i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"')
        j += text[j] === "\\" ? 2 : 1;
      out += text.slice(i, j + 1);
      lastComma = -1;
      i = j;
    } else if (ch === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== `
`)
        i++;
      out += `
`;
    } else if (ch === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end < 0 ? text.length : end + 1;
    } else {
      if ((ch === "}" || ch === "]") && lastComma >= 0)
        out = out.slice(0, lastComma) + out.slice(lastComma + 1);
      if (ch === ",")
        lastComma = out.length;
      else if (!/\s/.test(ch))
        lastComma = -1;
      out += ch;
    }
  }
  return out;
}
function entryTarget(entry) {
  if (typeof entry === "string")
    return entry;
  return typeof entry?.package === "string" ? entry.package : undefined;
}
function isOurs(entry) {
  const target = entryTarget(entry);
  return target === PLUGIN_ENTRY || target === PLUGIN_DIR_NAME || target !== undefined && LEGACY_ENTRY.test(target);
}
function enablePlugin(file = openCodeConfigPath()) {
  return editPlugins(file, (plugins) => {
    const previous = plugins.find((entry) => isOurs(entry) && typeof entry === "object" && entry !== null && entry.options !== undefined);
    const options = typeof previous === "object" && previous !== null ? previous.options : undefined;
    const entry = options === undefined ? PLUGIN_ENTRY : { package: PLUGIN_ENTRY, options };
    const next = plugins.filter((entry) => !isOurs(entry));
    const at = plugins.findIndex(isOurs);
    next.splice(at < 0 ? next.length : at, 0, entry);
    return next;
  }, true);
}
function disablePlugin(file = openCodeConfigPath()) {
  return editPlugins(file, (plugins) => plugins.filter((entry) => !isOurs(entry)), false);
}
function editPlugins(file, edit, create) {
  if (!fs3.existsSync(file)) {
    if (!create)
      return { file, changed: false, message: `${file} does not exist; nothing to change.` };
    fs3.mkdirSync(path3.dirname(file), { recursive: true });
    const config = { $schema: SCHEMA, plugins: edit([]) };
    fs3.writeFileSync(file, `${JSON.stringify(config, null, 2)}
`);
    return { file, changed: true, message: `Created ${file} with the plugin enabled.` };
  }
  const original = fs3.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  const plain = stripJsonc(original);
  let config;
  try {
    config = original.trim() === "" ? {} : JSON.parse(plain);
  } catch (err) {
    throw new Error(`Could not read ${file}: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (typeof config !== "object" || config === null || Array.isArray(config))
    throw new Error(`${file} is not a JSON object.`);
  const before = Array.isArray(config.plugins) ? config.plugins : [];
  if (config.plugins !== undefined && !Array.isArray(config.plugins))
    throw new Error(`"plugins" in ${file} is not a list.`);
  const after = edit(before);
  if (JSON.stringify(after) === JSON.stringify(before))
    return { file, changed: false, message: `${file} is already up to date.` };
  if (plain === original) {
    const next = after.length > 0 || config.plugins !== undefined ? { ...config, plugins: after } : config;
    fs3.writeFileSync(file, `${JSON.stringify(next, null, 2)}
`);
    return { file, changed: true, message: `Updated "plugins" in ${file}.` };
  }
  if (config.plugins === undefined) {
    const brace = original.indexOf("{");
    const line = `
  "plugins": ${JSON.stringify(after)},`;
    fs3.writeFileSync(file, `${original.slice(0, brace + 1)}${line}${original.slice(brace + 1)}`);
    return { file, changed: true, message: `Added "plugins" to ${file}.` };
  }
  const renamed = original.replaceAll(JSON.stringify(OLD_PLUGIN_ENTRY), JSON.stringify(PLUGIN_ENTRY));
  if (JSON.stringify(JSON.parse(stripJsonc(renamed)).plugins) === JSON.stringify(after)) {
    fs3.writeFileSync(file, renamed);
    return { file, changed: true, message: `Updated "plugins" in ${file}.` };
  }
  throw new Error(`${file} has comments or trailing commas, so it was left as it is. Set its "plugins" list to:
  "plugins": ${JSON.stringify(after)}`);
}

// src/cli.ts
var USAGE = `Usage: oc-agy <command>

  list                   Accounts, their OpenCode provider and whether they are signed in
  main on|off            Offer or stop offering your normal agy login ("Antigravity (ACP)")
  add <name>             Add an account, such as "Work", and sign it in
  login <name>           Sign the same account in again; use add for a different login
  logout <name>          Delete the account's saved Google login
  rename <name> <new>    Change the name OpenCode shows
  remove <name> [--yes]  Remove the account and delete its folder
  enable [config]        Turn the installed plugin on in OpenCode's global config
  disable [config]       Turn the plugin off in OpenCode's global config

Your normal agy login stays the "Antigravity (ACP)" provider. Each account here
adds a provider such as "Antigravity (Work)" with the models that account may use; pick its
models to use that account in a session. Nothing switches accounts on its own.
Restart OpenCode after adding, renaming or removing an account.`;

class CliError extends Error {
}
function need(accounts, query) {
  if (!query)
    throw new CliError("Name the account.");
  const account = findAccount(accounts, query);
  if (!account) {
    const names = accounts.map((a) => `"${a.name}"`).join(", ");
    throw new CliError(`No account "${query}". ${names ? `Accounts: ${names}.` : "Add one with: oc-agy add <name>"}`);
  }
  return account;
}
function loginInput() {
  if (process.platform !== "win32" || process.stdin.isTTY)
    return "inherit";
  try {
    return fs4.openSync("\\\\.\\CONIN$", "r+");
  } catch {
    return "inherit";
  }
}
function runLogin(account) {
  const home = prepareAccountHome(account.id);
  const binary = resolveAgyBinary();
  console.log(`Signing in "${account.name}". Open the link agy prints, sign in with the Google account for "${account.name}", then paste the code here.
`);
  const input = loginInput();
  return new Promise((resolve) => {
    const child = spawn(binary, ["acp", ...accountAgyArgs(home), "--login"], { cwd: home, env: accountAgyEnv(home), stdio: [input, "inherit", "inherit"] });
    if (typeof input === "number")
      child.on("close", () => fs4.closeSync(input));
    child.on("error", (err) => {
      console.error(`Could not start agy (${binary}): ${err.message}. Install the Antigravity CLI or set AGY_BIN.`);
      resolve(false);
    });
    child.on("exit", (code) => resolve(code === 0 && hasSavedLogin(home)));
  });
}
async function confirm(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}
async function main(argv) {
  const [command, ...rest] = argv;
  const flags = new Set(rest.filter((a) => a.startsWith("--")));
  const args = rest.filter((a) => !a.startsWith("--"));
  const registry = readRegistry();
  const { accounts, mainEnabled, retired } = registry;
  const save = (next, enabled = mainEnabled) => writeAccounts(next, process.env, enabled, registry);
  switch (command) {
    case "list":
    case "ls":
    case undefined: {
      if (command === undefined)
        console.log(`${USAGE}
`);
      const rows = [
        [
          "Main",
          MAIN_PROVIDER_ID,
          mainEnabled ? "your normal agy login (~/.gemini)" : "off (oc-agy main on)"
        ],
        ...accounts.map((a) => [
          a.name,
          accountProviderID(a.id),
          hasSavedLogin(accountHome(a.id)) ? "signed in" : "not signed in"
        ])
      ];
      const widths = [0, 1].map((i) => Math.max(...rows.map((r) => r[i].length)));
      for (const r of rows)
        console.log(`${r[0].padEnd(widths[0])}  ${r[1].padEnd(widths[1])}  ${r[2]}`);
      if (accounts.length === 0)
        console.log(`
No extra accounts yet. Add one with: oc-agy add <name>`);
      return 0;
    }
    case "main": {
      const value = args[0];
      if (value !== "on" && value !== "off")
        throw new CliError("Usage: oc-agy main on|off");
      save(accounts, value === "on");
      console.log(value === "on" ? 'OpenCode offers your normal agy login again as "Antigravity (ACP)". Restart OpenCode.' : `OpenCode and the quota section no longer use your normal agy login. Restart OpenCode; "Antigravity (ACP)" disappears. Sessions on it stay readable but can't continue.`);
      return 0;
    }
    case "add": {
      const name = validateAccountName(args.join(" "));
      if (findAccount(accounts, name))
        throw new CliError(`An account named "${name}" already exists.`);
      const account = {
        id: newAccountId(name, [...retired, ...accounts.map((a) => a.id)]),
        name,
        createdAt: Date.now()
      };
      save([...accounts, account]);
      console.log(`Added "${name}" as the OpenCode provider "Antigravity (${name})" (${accountProviderID(account.id)}).`);
      const ok = await runLogin(account);
      console.log(ok ? `
"${name}" is signed in. Restart OpenCode, then pick a model under "Antigravity (${name})".` : `
"${name}" is not signed in yet. Run: oc-agy login "${name}"`);
      return ok ? 0 : 1;
    }
    case "login": {
      const account = need(accounts, args.join(" "));
      const ok = await runLogin(account);
      console.log(ok ? `
"${account.name}" is signed in.` : `
"${account.name}" is not signed in.`);
      return ok ? 0 : 1;
    }
    case "logout": {
      const account = need(accounts, args.join(" "));
      const files = savedLoginFiles(accountHome(account.id));
      for (const file of files)
        fs4.rmSync(file, { force: true });
      console.log(files.length > 0 ? `Signed out "${account.name}".` : `"${account.name}" had no saved login.`);
      console.log("Sessions already running on it stop working once OpenCode restarts.");
      return 0;
    }
    case "rename": {
      if (args.length !== 2)
        throw new CliError("Usage: oc-agy rename <name> <new name> (quote names with spaces)");
      const account = need(accounts, args[0]);
      const name = validateAccountName(args[1]);
      const clash = findAccount(accounts, name);
      if (clash && clash.id !== account.id)
        throw new CliError(`An account named "${name}" already exists.`);
      save(accounts.map((a) => a.id === account.id ? { ...a, name } : a));
      console.log(`Renamed "${account.name}" to "${name}". Its provider stays ${accountProviderID(account.id)}; restart OpenCode to see the new name.`);
      return 0;
    }
    case "remove":
    case "rm": {
      const account = need(accounts, args.join(" "));
      if (!flags.has("--yes")) {
        if (!process.stdin.isTTY)
          throw new CliError("Add --yes to remove an account without a prompt.");
        const answer = await confirm(`Remove "${account.name}"? This deletes its folder: its Google login and Antigravity's conversations for it.
Type the account name to confirm: `);
        if (answer.toLowerCase() !== account.name.toLowerCase()) {
          console.log("Nothing removed.");
          return 1;
        }
      }
      save(accounts.filter((a) => a.id !== account.id));
      fs4.rmSync(accountHome(account.id), { recursive: true, force: true });
      console.log(`Removed "${account.name}". Restart OpenCode; sessions that used it stay readable but can't continue.`);
      return 0;
    }
    case "enable":
    case "disable": {
      const file = args[0] ?? openCodeConfigPath();
      const result = command === "enable" ? enablePlugin(file) : disablePlugin(file);
      console.log(result.message);
      return 0;
    }
    case "help":
    case "--help":
    case "-h":
      console.log(USAGE);
      return 0;
    default:
      throw new CliError(`Unknown command "${command}".

${USAGE}`);
  }
}
main(process.argv.slice(2)).then((code) => process.exit(code), (err) => {
  console.error(err instanceof Error ? err.message : String(err));
  if (!(err instanceof CliError))
    console.error(`Accounts file: ${registryPath()}`);
  process.exit(1);
});
