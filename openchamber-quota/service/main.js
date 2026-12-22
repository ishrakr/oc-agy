// src/main.ts
import http from "node:http";

// src/quota.ts
import childProcess from "node:child_process";
import { mkdirSync } from "node:fs";
import path3 from "node:path";

// ../src/acp-client.ts
import fs2 from "node:fs";
import os2 from "node:os";
import path2 from "node:path";

// ../src/accounts.ts
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// ../src/account-ids.ts
var MAIN_ACCOUNT_ID = "main";
function isExtraAccountId(id) {
  return typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,31}$/.test(id) && id !== MAIN_ACCOUNT_ID;
}

// ../src/accounts.ts
var ACCOUNT_APP_DATA_DIR = "antigravity-acp";
var REGISTRY_FILE = "accounts.json";
var NAME_MAX = 40;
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

// ../src/acp-client.ts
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

// src/quota.ts
var FIVE_HOURS = 5 * 3600;
var DAY = 24 * 3600;
var WEEK = 7 * DAY;
var AGY_TIMEOUT_MS = 15000;
var ERROR_MAX = 2000;
function windowSeconds(bucket) {
  const w = `${bucket.window ?? ""} ${bucket.id ?? ""}`.toLowerCase();
  if (w.includes("week") || w.includes("7d"))
    return WEEK;
  if (w.includes("5h") || w.includes("five"))
    return FIVE_HOURS;
  if (w.includes("day"))
    return DAY;
  return null;
}
function windowKey(bucket, seconds) {
  if (seconds === WEEK)
    return "weekly";
  if (seconds === FIVE_HOURS)
    return "5h";
  if (seconds === DAY)
    return "daily";
  return (bucket.window || bucket.id || "limit").toLowerCase().replace(/[^a-z0-9_-]+/g, "_");
}
function toWindow(bucket, seconds) {
  const remaining = typeof bucket.remaining_fraction === "number" ? bucket.remaining_fraction : null;
  const resetAt = bucket.reset_time ? Date.parse(bucket.reset_time) : Number.NaN;
  return {
    usedPercent: remaining === null ? null : Math.round(Math.min(100, Math.max(0, (1 - remaining) * 100)) * 10) / 10,
    windowSeconds: seconds,
    resetAt: Number.isFinite(resetAt) && resetAt > 0 ? resetAt : null
  };
}
function toUsageData(output) {
  const groups = output?.command?.data?.groups ?? [];
  if (!Array.isArray(groups))
    return failure("agy returned malformed quota groups.");
  const models = Object.create(null);
  for (const group of groups) {
    const name = typeof group?.name === "string" && group.name.trim();
    if (!name || !Array.isArray(group.buckets))
      continue;
    const windows = Object.create(null);
    for (const bucket of group.buckets) {
      if (!bucket || typeof bucket !== "object" || bucket.window !== undefined && typeof bucket.window !== "string" || bucket.id !== undefined && typeof bucket.id !== "string")
        continue;
      const seconds = windowSeconds(bucket);
      windows[windowKey(bucket, seconds)] = toWindow(bucket, seconds);
    }
    if (Object.keys(windows).length > 0)
      models[name] = { windows };
  }
  if (Object.keys(models).length === 0) {
    return failure(typeof output?.response === "string" && output.response.trim() ? `agy reported no quota groups: ${output.response.trim()}` : "agy reported no quota groups. Sign in with `agy` and try again.");
  }
  const windows = Object.create(null);
  for (const model of Object.values(models)) {
    for (const [key, window] of Object.entries(model.windows)) {
      const current = windows[key];
      if (!current || (window.usedPercent ?? -1) > (current.usedPercent ?? -1))
        windows[key] = window;
    }
  }
  return { ok: true, configured: true, usage: { windows, models } };
}
function failure(error) {
  return { ok: false, configured: true, error: error.slice(0, ERROR_MAX), usage: null };
}
function runAgyQuota(binary, cwd = defaultCwd(), home, env = process.env) {
  return new Promise((resolve) => {
    binary ??= resolveAgyBinary(env);
    const args = ["-p", "/quota", "--output-format", "json", ...home ? accountAgyArgs(home) : []];
    const child = childProcess.execFile(binary, args, { cwd, env: home ? accountAgyEnv(home, env) : withoutAmbientCredentials(env), windowsHide: true, timeout: AGY_TIMEOUT_MS, maxBuffer: 1e6 }, (error, stdout, stderr) => {
      if (error && error.code === "ENOENT") {
        resolve(failure(`agy was not found (${binary}). Install the Antigravity CLI or set AGY_BIN.`));
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(stdout);
      } catch {}
      if (error || !parsed) {
        const detail = (stderr || error?.message || "invalid output").trim().split(`
`).slice(-3).join(" ");
        resolve(failure(`agy /quota failed: ${detail}`));
        return;
      }
      try {
        if (parsed.status && parsed.status !== "SUCCESS") {
          resolve(failure(`agy /quota answered ${parsed.status}: ${(parsed.response ?? "").trim()}`));
        } else {
          resolve(toUsageData(parsed));
        }
      } catch {
        resolve(failure("agy returned malformed quota data."));
      }
    });
    child.stdin?.end();
  }).catch((err) => failure(err instanceof Error ? err.message : "Could not start agy."));
}
async function readAllQuotas(binary, cwd = defaultCwd(), env = process.env, onProgress) {
  const registry = readRegistry(env);
  const accounts = registry.accounts.map(({ id, name }) => ({ id, name, data: failure("Reading quota…") }));
  if (registry.mainEnabled)
    accounts.unshift({ id: MAIN_ACCOUNT_ID, name: "Main", data: failure("Reading quota…") });
  onProgress?.({ accounts });
  for (const [index, { id, name }] of accounts.entries()) {
    try {
      const home = id === MAIN_ACCOUNT_ID ? undefined : accountHome(id, env);
      const data = home && !hasSavedLogin(home) ? failure(`Not signed in. Run: oc-agy login "${name}"`) : await runAgyQuota(binary, cwd, home, env);
      accounts[index] = { id, name, data };
    } catch {
      accounts[index] = { id, name, data: failure("Could not read this account's folder.") };
    }
  }
  return { accounts };
}
function defaultCwd() {
  const dir = process.env.OPENCHAMBER_SERVICE_DATA_DIR || path3.join(stateDir(), "quota");
  try {
    mkdirSync(dir, { recursive: true, mode: 448 });
  } catch {}
  return dir;
}

// src/main.ts
var port = Number(process.env.OPENCHAMBER_SERVICE_PORT);
var serviceToken = process.env.OPENCHAMBER_SERVICE_TOKEN ?? "";
if (!port || !serviceToken) {
  console.error("OPENCHAMBER_SERVICE_PORT and OPENCHAMBER_SERVICE_TOKEN are required");
  process.exit(1);
}
var CACHE_MS = 60000;
var inFlight;
var partial;
var cached;
var readQuota = async () => {
  const started = Date.now();
  if (cached && started - cached.at < CACHE_MS)
    return cached.data;
  inFlight ??= readAllQuotas(undefined, undefined, process.env, (progress) => {
    partial = progress;
  }).then((data) => {
    cached = data.accounts.some((a) => a.data.ok) ? { at: started, data } : undefined;
    return data;
  }).finally(() => {
    inFlight = undefined;
    partial = undefined;
  });
  let timer;
  try {
    return await Promise.race([inFlight, new Promise((resolve) => {
      timer = setTimeout(() => resolve(partial ?? { accounts: [] }), 18000);
    })]);
  } finally {
    clearTimeout(timer);
  }
};
var send = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
};
var server = http.createServer((req, res) => {
  if (req.headers.authorization !== `Bearer ${serviceToken}`) {
    send(res, 401, { error: "unauthorized" });
    return;
  }
  const pathname = req.url?.split("?", 1)[0];
  if (pathname === "/health") {
    send(res, 200, { ok: true });
    return;
  }
  if (pathname === "/usage" && req.method === "GET") {
    readQuota().then((data) => send(res, 200, data)).catch(() => send(res, 500, { error: "could not read the quota" }));
    return;
  }
  send(res, 404, { error: "not-found" });
});
server.listen(port, "127.0.0.1");
