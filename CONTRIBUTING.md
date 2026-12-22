# Contributing to `oc-agy`

Thanks for your interest in contributing!

## Development Setup

1. Clone the repository and install dependencies with [Bun](https://bun.sh):

   ```bash
   git clone https://github.com/ishrakr/oc-agy.git
   cd oc-agy
   bun install
   ```

2. Run checks:

   ```bash
   bun run typecheck
   bun test
   bun run build
   ```

3. Test locally in OpenCode by placing or symlinking the repo into `~/.config/opencode/plugins/oc-agy`, then running:

   ```bash
   opencode service restart
   ```

   OpenCode loads the committed `dist/` bundles, not `src/`, so run `bun run build` after every source change. Rebuild with Bun 1.4.5, the version CI pins, and commit the bundles when their sources change: `bun run build:server` for the plugin (`dist/server/`), `bun run build:gui` for `src/gui.tsx` (`dist/gui-experimental.cjs`), `bun run build:cli` for `src/cli.ts`, `src/accounts.ts` or what they import (`bin/oc-agy.js`), and `bun run build` in `openchamber-quota/` for the quota extension (`service/main.js`, `status/main.js`). CI fails when any of them is out of date.

4. For the quota extension, run its checks too:

   ```bash
   cd openchamber-quota
   bun install
   bun x tsc --noEmit
   bun test test
   bun run build
   ```

[docs/architecture.md](./docs/architecture.md) maps the source files and how a turn flows through them.

## Non-Negotiable Architecture & Safety Rules

Pull requests **must** preserve these core invariants:

- **Official ACP only:** Never extract OAuth tokens from Antigravity storage, spoof client headers, or call private Cloud Code HTTP endpoints directly.
- **Antigravity is the agent:** Never send OpenCode's system prompt, agents, skills or tools to `agy acp`, and never attach MCP servers to its sessions.
- **OpenCode owns delegation:** Keep the `subagent` tool local, validate turn-specific delegation requests and relay only matching launch results. Keep the internal agent deny hook scoped to plugin workers. Never fall back to internal workers or create duplicate children from ACP notifications.
- **No replay:** Send the latest user message and its attachments with the plugin's delegation instructions and current tool receipts. Never send earlier turns, and never hand `agy` a conversation another model took part in. The one exception is a rewind or edit in OpenCode: the replacement `agy` session gets the kept Antigravity conversation once (`src/rewind-guard.ts`).
- **One account per session:** A session runs on the account whose model the user picked and stays there. Never move a conversation to another account, and never switch, rotate or pool accounts, for example on a quota error.
- **Selected sign-in only:** Use exactly the sign-in method the user configured. Never fall back to another method or read ambient `GEMINI_API_KEY` / `GOOGLE_*` credentials.
- **Interactive turns only:** Don't send OpenCode's auxiliary requests (compaction, generate, title) to `agy`, and don't add automation that prompts `agy` without the user. The one exception is a compaction the user asked for (`reason: "manual"`), which runs `agy`'s own `/compact`; automatic compactions never reach `agy`.
- **Fail-fast on upstream errors:** Do not add automatic retry loops on `429` / quota / permission errors, and never emit retryable stream errors on plugin unload.
- **Zero overhead for non-ACP models:** Do not spawn `agy acp` or attach global SSE event streams for sessions on other OpenCode providers. The one exception is reading each signed-in account's model list at startup when its cached list is older than six hours.
- **Follow Google's Antigravity Terms (section 6):** Run the unmodified `agy` through its supported interfaces only. Never read, copy or send its credentials, never bypass or patch its runtime or use it as a model backend for another agent loop, and never share or pool entitlements.
- **Keep `dist/` updated:** OpenCode loads the prebuilt server bundle (`dist/server/`) and CommonJS GUI bundle directly, and the installers ship only those. The server bundle must import nothing but `node:` built-ins, so it runs without `node_modules`.

## Submitting Changes

1. Fork the repository and create a topic branch (`git checkout -b fix/my-change`).
2. Add or update unit tests in `test/` for your changes.
3. Ensure `bun run typecheck`, `bun test` and `bun run build` all pass.
4. Update the docs a user would read: the guide in `docs/` that covers the feature, and `CHANGELOG.md`.
5. Open a pull request with a clear summary of what changed and how it was tested.

## Releasing

Releases publish to npm automatically — no tokens, no 2FA prompts:

1. Bump the version in `package.json` and `src/acp-client.ts` (`clientInfo.version`) so both match, rebuild `bin/oc-agy.js` (`bun run build:cli`), and add a `CHANGELOG.md` entry. Bump `openchamber-quota/package.json` too when the extension changed.
2. Commit, then tag and push: `git tag vX.Y.Z && git push origin main vX.Y.Z` (the tag must equal `package.json` `version`, or CI fails loudly).
3. The `publish` workflow runs `typecheck` + `test` + `build` and checks the committed bundles, attaches `oc-agy.zip` and its `.sha256` to a GitHub release (what `install.ps1` and `install.sh` download), then runs `npm publish --provenance` via OIDC trusted publishing.

One-time setup (repo owner only): on npmjs.com, set up `@ishrakr/oc-agy` to trust the publish workflow from `ishrakr/oc-agy`. After that, publishing needs no stored secrets.
