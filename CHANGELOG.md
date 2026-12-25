# Changelog

Versions of the plugin (`package.json`). The OpenChamber quota extension has its own version, noted where it changed.

## 0.10.0 (2026-12-25)

- Switch into Antigravity from another provider or account in the same visible chat. Review, replace or cancel the proposed handoff. Each account retains its own conversation, and mixed chats skip history replay on rewind.
- Approve, edit, skip or cancel handoff summaries with OpenCode's native question tool. Clients without that tool still get a confirmation code.
- Hardened handoffs: preserve local-only status markers across accounts so cancelled switches don't trigger spurious handoffs, strip host `<system-update>` / `<system-reminder>` blocks from handoff excerpts and confirmations, check cooldown/busy before review, defer ownership/mixed persistence until setup succeeds, and surface clear feedback on invalid edits, expiry or model changes.

## 0.9.1 (2026-12-24)

- Fixed: every session that had run a turn kept its `agy` processes until OpenCode stopped, so finished child sessions could use up the machine's memory. A session's process now stops after about five minutes without a turn, and the next message resumes the same conversation.
- Fixed: a timeout, sign-in problem or other passing error while resuming replaced the Antigravity conversation with an empty one. The conversation is now kept and the reply says how to retry. A new one starts only when `agy` can't read the old one.
- Fixed: a permission error (`code 403`) forgot the session's Antigravity conversation, and a stuck turn replaced it without saying so. The first now resumes after the pause; the second shows a notice.
- Fixed: a reply that only mentioned an error such as `PERMISSION_DENIED` stopped the turn and paused the account. Only `agy`'s own error notices do now, including "usage limit reached", which was missed before.
- Fixed: `agy`'s session titles replaced a title you had set yourself.
- Fixed: attachments whose data URI has extra parameters were dropped, and the config editor misread strings containing `,]` or `,}`.
- Fixed: a failed file move during an installer update could leave no plugin installed. The earlier copy is now put back.

## 0.9.0 (2026-12-22)

- Renamed everything from `oc-agy-acp` to `oc-agy`: the command, the plugin folder, the npm package (`@ishrakr/oc-agy`), the GitHub repository, the release zip and the provider IDs (`oc-agy`, `oc-agy-<id>`). The installer's settings are now `OC_AGY_VERSION` and `OC_AGY_NO_QUOTA`.
- The installers remove the old `oc-agy-acp` command and plugin folder, move the entry in `opencode.json` to the new name with its options, and point OpenChamber's quota extension at the new folder. OpenChamber asks you to allow the extension's local service again.
- Sign-ins, accounts, saved Antigravity conversations and the account bound to each session are kept. Select the model again under the new provider in sessions and settings that still use an old ID.
- Antigravity can hand work to OpenCode child sessions through OpenCode's own `subagent` tool. See [Delegation](./docs/how-it-works.md#delegation).
- Quota extension 3.2.0: the Windows fix below and the new command name.
- Fixed: on Windows, a terminal window opened when the quota extension or a session started `agy`. It came from `agy`'s own background updater. The plugin and the quota extension now start `agy` with that updater off on Windows; run `agy update` to update it.

## 0.8.0 (2026-12-16)

- One-line installers for Windows (`install.ps1`) and macOS/Linux (`install.sh`). They download a release zip, turn the plugin on in the global `opencode.json`, add the `oc-agy-acp` command and, with OpenChamber running, add the quota extension. No Node.js, admin rights or build step is needed.
- The plugin now loads from prebuilt JavaScript (`dist/server/`) with its dependencies bundled in. This fixes loading in OpenCode builds that only run plain JavaScript, such as the server inside OpenChamber, and removes the `@opencode/plugin` and `effect` peer dependencies.
- Releases publish `oc-agy-acp.zip` and its SHA-256 checksum to GitHub Releases.
- `oc-agy-acp enable` and `disable` turn the plugin on and off in OpenCode's global config.
- Fixed `oc-agy-acp add` and `login` on Windows when the command runs on a runtime that doesn't pass the console to `agy`: the pasted code never reached it, so sign-in always ended with "no authorization code was entered".
- Renamed the npm package to `@ishrakr/oc-agy-acp` and provider IDs to `oc-agy-acp` and `oc-agy-acp-<id>`. Select the corresponding provider for existing sessions that still use an old ID. Account sign-ins and session ownership are retained.
- Renamed the accounts command to `oc-agy-acp`. Update scripts that invoke `agy-accounts`.
- Bound sessions to the selected account across compaction, reset and restart. Disabled, signed-out and unknown providers no longer route to Main. Removed account IDs stay retired.
- Honored ACP v1 capabilities and empty resume responses, stopped automatic approvals of explicit permission requests, and guarded cancelled, auxiliary and competing compaction requests.
- Validated session IDs in the plugin handlers so ACP controls work with OpenCode 2.5's RPC schema restrictions.
- Scoped PDF access to the current session, fixed cleanup after restart and detected edits to same-named attachments.
- Fixed native Windows CLI discovery, process-tree cleanup and Windows paths in diffs. Added Linux, macOS and Windows CI jobs.
- Quota extension: isolated malformed CLI responses and added partial results before the host deadline.

## 0.7.2 (2026-12-07)

- Fixed: a session that switched from Antigravity to another model stopped with "OpenAI Chat assistant messages only support text, reasoning, and tool-call content for now" (or the Anthropic Messages version) as soon as OpenCode compacted it. Antigravity's own tool calls were turned into text only for normal turns, not for compaction, generate and title requests. They now are for all of them.

## 0.7.1 (2026-12-06)

- Fixed: OpenCode compacted Antigravity sessions after almost every turn, each time showing "Antigravity keeps and compacts its own conversation…". `agy` reports a turn's usage as the sum of all its model calls, so a turn with many tool steps looked larger than the whole context window. The plugin now reports `agy`'s actual context size to OpenCode, so OpenCode only compacts when the conversation really nears the limit.

## 0.7.0 (2026-12-06)

- `/compact` (or **Compact session**) now makes Antigravity compact its own conversation: the plugin runs `agy`'s `/compact` in the session's Antigravity conversation and shows its reply as the compaction summary. Before, OpenCode handled `/compact` itself and Antigravity's context was never compacted.
- Automatic compactions still never reach `agy`; their placeholder now says to run `/compact`.
- A quota error during `/compact` pauses the model group like any other turn.

## 0.6.3 (2026-12-06)

- Fixed: compacting a session in OpenCode 2.4 was taken for a rewind, so the next message started a new Antigravity session with "Messages in this session were rewound or edited". OpenCode 2.4 sends a compaction as a `<conversation-checkpoint>` message, which the rewind check didn't recognise. Compactions no longer reset the Antigravity session; reverts and edits still do.

## 0.6.2 (2026-12-01)

- `agy`'s file reads are named plain `read`, so OpenChamber shows the folder of each file read. Other tools keep the `antigravity.` prefix.

## 0.6.1 (2026-11-30)

- Follow Antigravity Terms section 6: each account's login is kept in its own folder through `agy`'s own `AGY_CLI_FORCE_FILE_TOKEN_STORAGE` setting, no longer through a placeholder `SSH_CONNECTION`.
- One credential scrubber for the plugin, `agy-accounts` and the quota service; it also removes `ANTIGRAVITY_ACP_*` and OpenChamber's service token.
- Quota extension 3.1.1: reuses the plugin's `agy` lookup and reads accounts one at a time.

## 0.6.0 (2026-11-25)

- `agy-accounts main off` / `on` stops or starts offering your normal `agy` login as **Antigravity (ACP)**. The quota section follows (extension 3.1.0).

## 0.5.2 (2026-11-24)

- Model lists saved by 0.4.0 under a shared key are ignored, so the main account no longer shows another account's models.

## 0.5.1 (2026-11-24)

- A session stays on the account that first replied in it. Moving a session between accounts (added in 0.5.0) was removed, because it amounts to account rotation.

## 0.5.0 (2026-11-24)

- Each account lists only the models Google allows it, read from its own `agy` and cached per account. Accounts with no list yet stay out of the picker.
- Quota extension 3.0.0: removed the `/agy-quota` command.
- CI builds the `agy-accounts` command and fails when committed bundles are stale.

## 0.4.0 (2026-11-24)

**Separate accounts.**

- `agy-accounts` command: `add`, `login`, `logout`, `rename`, `remove`, `list`.
- Each extra Google account has its own private folder and sign-in and appears as its own provider, **Antigravity (&lt;name&gt;)**.
- Session IDs, delivered turns, cooldowns and attachments are kept per account.
- A signed-out account replies with the command that signs it in.
- Quota extension 2.3.0 lists every account.

**Antigravity as the agent, like T3 Code** (breaking).

- Explicit sign-in method (Google account, Enterprise, Gemini API key, Agent Platform) with no fallback; ambient Google credentials are ignored.
- Only the latest message and its attachments are sent; sessions with another model's replies are refused. The Code Mode / MCP relay and cross-model handoff were removed.
- A rewind or edit starts a fresh `agy` session with the kept conversation.
- Attachments: images inline, text files embedded, PDFs linked from a per-session folder.
- An unavailable model or effort ends the turn with an error; `agy`'s default effort is used when none is picked; legacy families are hidden.
- **Allow always** appears only when `agy` offers it, with `agy`'s warning.
- Quota extension: its own **Antigravity** section in Work Status instead of a Usage page card.

## 0.3.0 (2026-11-23)

- `agy`'s tools are shown with OpenCode's views: diffs for edits, output and exit code for commands.
- `agy`'s native choice questions use OpenCode's question tool.
- An exhausted quota (refusal stop reason) trips that model group's cooldown; `agy`'s mode changes keep the ACP pill in sync.
- Cached tokens count towards input usage.
- First version of the OpenChamber quota extension.

## 0.2.2 (2026-11-23)

- ACP robustness, usage reporting and faster model switching.

## 0.2.1 (2026-11-23)

- Stale language models are no longer reused after a plugin reload.

## 0.2.0 (2026-11-21)

- Context size from `usage_update`; tool names kept in results; sanitizer fixes.

## 0.1.0 (2026-11-20)

- First release.
