# Architecture

A map of the source for contributors. The rules every change must keep are in [CONTRIBUTING.md](../CONTRIBUTING.md#non-negotiable-architecture--safety-rules).

## Layout

```text
src/
├── index.ts             Plugin entry: providers, hooks, RPC, event subscriptions
├── session-bridge.ts    One OpenCode session ↔ one agy session; turns, streaming, cooldowns, attachments
├── acp-client.ts        Spawns agy acp and speaks JSON-RPC over stdio; sign-in config; model catalog
├── accounts.ts          Extra accounts: registry, folders, agy flags and environment
├── account-ids.ts       Provider ID ↔ account ID (shared with the quota extension)
├── history-sanitizer.ts What OpenCode's history may carry to agy and to other models; attachments
├── rewind-guard.ts      Detects reverts and edits in OpenCode's history
├── compaction.ts        Tells a /compact the user asked for from an automatic compaction
├── question-bridge.ts   agy questions and choice prompts → OpenCode's question tool
├── delegation.ts        Per-turn OpenCode child requests and agy internal agent deny hook
├── tool-display.ts      agy tool calls → OpenCode-shaped tool parts (read, edit, shell, ...)
├── rpc.ts               RPC contract between the plugin and the GUI
├── gui.tsx              The ACP pill, popover and slash commands (gui-experimental)
├── opencode-config.ts   Turns the plugin on and off in OpenCode's global config (installers)
└── cli.ts               The oc-agy command
bin/oc-agy.js        Built from src/cli.ts (committed)
dist/server/             Built from src/index.ts and src/rpc.ts, dependencies bundled in (committed)
dist/gui-experimental.cjs Built from src/gui.tsx (committed)
install.ps1, install.sh  One-line installers; they download the release zip
scripts/                 Bundle builders and the release zip builder
openchamber-quota/       Optional OpenChamber extension: quota in Work Status
test/                    Bun tests: plugin, accounts, parity with T3 Code's behaviour
```

## How a turn flows

1. **`index.ts`** registers one provider per account (`oc-agy`, `oc-agy-<id>`), each with its own `SessionBridgeManager`, and the AI SDK `sdk`/`language` hooks that return the bridge's language model.
2. The **`context` hook** clears OpenCode's system prompt and tools (keeping only `question` and `subagent` when available) for Antigravity models, and runs the history sanitizer.
3. The **`model.request` hook** passes the OpenCode session ID, request kind and selected variant as headers to the language model.
4. **`SessionBridgeManager.doStream`** requires a primary request and session ID, handles pending question answers, checks the latest user turn, provider markers and the persisted account binding, and resolves the model and effort against the account's catalog.
5. It reuses or starts an **`AcpProcess`** (`acp-client.ts`), then `session/new` or `session/resume`, sets the mode, model and thought level, and sends the latest user message or matched delegation receipts with a [delegation instruction](./how-it-works.md#delegation). Only a validated final delegation response emits native `subagent` calls.
6. If **`rewind-guard.ts`** finds the history no longer matches what `agy` received, a fresh `agy` session gets the kept conversation once, except in mixed chats. **`handoff.ts`** builds a local preview and verifies the one-time confirmation before changing accounts.
7. `session/update` notifications stream back as text, reasoning and tool parts (`tool-display.ts`); permission requests go through OpenCode's permission service or, for questions, `question-bridge.ts`.
8. Quota and permission errors trip the circuit breaker (per account, per model group) and end the turn.

### Compaction

OpenCode's `compaction` hook doesn't say why it runs, but OpenCode publishes `session.compaction.started` with `reason: "manual" | "auto"` just before it. `index.ts` records these events in `CompactionRequests` (`compaction.ts`); the hook takes the reason, waiting briefly for the event. A manual compaction calls `SessionBridgeManager.compactSession`, which sends `agy`'s own `/compact` to the session's existing `agy` conversation and returns its reply as the summary. Anything else gets a fixed summary and never reaches `agy`. The rewind guard fingerprints the `<conversation-checkpoint>` message OpenCode writes, so the next turn doesn't take the compaction for a rewind.

## State

| Kept in | What |
| :--- | :--- |
| OpenCode plugin storage, shared by all accounts | Active account (`antigravity-acp:owner:<session>`) and replay prohibition after handoff (`antigravity-acp:mixed:<session>`). Reset keeps both; deletion removes both. Older sessions use delivered-turn records to establish ownership. |
| OpenCode plugin storage, per account scope | Antigravity session ID per OpenCode session, delivered turns, cooldowns, model catalog (`model-catalog:v2`) |
| `accounts.json` | Extra accounts, retired provider IDs and the main on/off switch |
| Account folders | `agy`'s own data, including its login (never read by the plugin) |
| Attachment folders | PDF copies per session |

The plugin and RPC registration IDs stay `antigravity-acp` so OpenCode continues using the existing storage namespace. Main keys begin with `antigravity-acp:`, and extra accounts use `antigravity-acp:account:<id>:`. The previous provider IDs are recognized when reading session ownership and reply metadata, but only the new IDs appear in the model picker.

## GUI

`gui.tsx` uses OpenCode's experimental GUI API (`@opencode/plugin/gui`). It is built to `dist/gui-experimental.cjs`, which OpenCode loads directly, so the bundle is committed. It talks to the plugin only through the RPC methods in `rpc.ts`: `getState`, `setMode`, `resetSession`, `warmSession`, `reloadModels`.

## Builds

| Command | Output | When |
| :--- | :--- | :--- |
| `bun run build:server` | `dist/server/index.js`, `dist/server/rpc.js` | any plugin source changed |
| `bun run build:gui` | `dist/gui-experimental.cjs` | `src/gui.tsx` or what it imports changed |
| `bun run build:cli` | `bin/oc-agy.js` | `src/cli.ts`, `src/accounts.ts` or what they import changed |
| `bun run build` | all three above | before committing |
| `bun run build` in `openchamber-quota/` | `service/main.js`, `status/main.js` | the extension's sources, or `src/accounts.ts` / `src/acp-client.ts`, changed |
| `bun run build:release` | `release/oc-agy.zip` and `.sha256` | CI, for a GitHub release |

The server bundle includes `effect` and `@opencode/plugin`, so OpenCode loads it with no `node_modules` and no TypeScript loader. That is what lets the installers copy files and stop: OpenChamber's bundled server, for one, runs plain Node.js and can't install `github:` plugins or strip TypeScript parameter properties.

CI runs both packages' type checks, tests and builds on Linux, macOS and Windows. The Linux job compares the generated bundles with the committed files. A `v*` tag builds the release zip and attaches it to a GitHub release, which is what the installers download.
