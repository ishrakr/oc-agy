# How it works

This plugin is an [Agent Client Protocol](https://agentclientprotocol.com) (ACP) client, like the editors on Google's [Other editors (ACP)](https://antigravity.google/docs/ide/extensions/acp) page and T3 Code's Antigravity provider. It starts the unmodified `agy` binary and talks to it over standard input and output:

```text
OpenCode UI ──► plugin (ACP client) ──stdio──► agy acp --stdio --process-per-session ──► Google
                    ▲                                     │
                    └──── replies, tool calls, diffs, ◄───┘
                          questions, approvals, usage
```

It never reads Antigravity's stored credentials, never calls Google's HTTP endpoints itself and never changes `agy`'s headers or binary.

## Antigravity is the agent

- **Host integration.** The plugin clears OpenCode's system prompt and retains only the host's `question` and `subagent` tools when available. No MCP servers or OpenCode tool schemas are attached to `agy`'s sessions.
- **`agy` uses its own setup:** its tools, rules (`AGENTS.md`, `GEMINI.md`), skills, MCP servers and settings, as in the terminal.
- **Conversation history.** Each normal turn sends your latest message and its attachments with a short delegation instruction. Antigravity keeps the conversation. When `agy` advertises `session/resume`, the plugin can reconnect to it without replaying earlier turns.
- **Rewinds start over.** After a revert, undo or edit in OpenCode, the next turn starts a new Antigravity session and gives it the conversation you kept, once.
- **One Antigravity provider per session.** The first interactive request binds the session to that account. The plugin refuses other providers' conversations. Other OpenCode providers decide independently what history they accept.
- **OpenCode doesn't add work.** OpenCode's compaction, title and other background requests are not sent to `agy`. When you ask for a compaction (`/compact`), the plugin runs `agy`'s own `/compact` instead of OpenCode's summary request; an automatic compaction leaves `agy` alone. The only work the plugin starts on its own is reading each signed-in account's model list (at startup when the saved list is older than six hours, and on `/agy-reload`), through `agy`'s own `session/new`.

## Delegation

The plugin supplies a fresh request prefix for each top-level turn where OpenCode offers `subagent`. A complete, validated final response with this prefix can request up to three OpenCode calls in one batch. This is a batch limit; OpenCode manages running children. Each child has its own session. Use an exact model ID to choose a provider. A child using an Antigravity model has its own ACP conversation and account binding. The bridge disables further delegation from these children.

OpenCode handles permissions, launches, child IDs, follow-ups and background completion. The plugin sends matching launch receipts or errors to the parent as tool data. A receipt only confirms dispatch. A plugin reload loses pending receipt IDs. The model must follow the request format; malformed or interrupted requests do not launch workers.

The plugin adds a private `--add-dir` workspace containing a `PreToolUse` deny hook for internal agent tools. It also rejects internal agent permission requests and cancels the turn on an internal delegation notification. The hook depends on the installed CLI loading workspace customizations; [Antigravity hooks](https://antigravity.google/docs/hooks) fail open on execution errors. Notifications can arrive after execution starts. This is not a sandbox or a guarantee against arbitrary commands launching other programs.

## Process lifecycle

- `agy acp` starts only for sessions on an Antigravity model, when you select the model or send the first message.
- Each account bridge keeps at most two idle pre-started sessions. Older processes are stopped and their session IDs kept for resumption.
- A session's process is stopped after about five minutes without a turn. The next message starts it again and resumes the same Antigravity conversation. Commands `agy` left running in the background, such as a dev server, stop with it.
- Stop, `Esc`, a failed turn, session deletion and plugin unload stop or cancel the process cleanly, including its child processes.
- Unloading the plugin in the middle of a turn ends the turn without a retryable error, so OpenCode doesn't loop.

## Safeguards

1. **No token extraction or spoofing.** The plugin never reads `agy`'s credential storage or changes its headers or binary.
2. **Limited host integration.** No OpenCode system prompt, no tools except the two host bridges, no MCP servers, no `appendSystemPrompt`.
3. **No replay.** Only the latest message is sent. A session with another model's or account's replies is refused, not handed over.
4. **Fail fast.** A quota error stops the turn and pauses that model group for 60 seconds; a permission error stops `agy` and pauses every model of that account. Pauses survive a restart, and an automatic replay after a server restart is skipped. Nothing retries.
5. **Selected sign-in only.** Exactly the [method you chose](./sign-in.md); ambient Google credentials are removed from `agy`'s environment.
6. **One account per session**, chosen by you. Nothing switches, rotates or pools accounts.

## Google's terms

Google's [Antigravity Terms](https://antigravity.google/terms) (section 6) permit "running the unmodified Antigravity harness through its supported interfaces—such as wrapping it with a third-party UI (e.g., via agent client protocol)", calling it as a tool or subagent, and using the CLI in headless mode. OpenCode here is a UI around the unmodified `agy acp`, and Antigravity stays the agent.

The same section forbids, and the plugin does not do:

- **Using Antigravity credentials outside its runtime.** Only `agy` reads the contents of its login files. The accounts CLI checks for their presence and deletes them on logout or account removal.
- **Modifying or bypassing the runtime, or using it as a raw model proxy for another agent loop.** OpenCode's system prompt, agents and tools never reach `agy`, OpenCode's background requests (titles, automatic compaction, generate) are not sent to it, and `agy` runs its own tools. `/compact` runs `agy`'s own compaction rather than OpenCode's summary prompt.
- **Sharing, pooling or reselling entitlements across users.** It is for your own sessions.

Google's [FAQ](https://antigravity.google/docs/faq#can-i-use-third-party-software-such-as-claude-code-openclaw-or-opencode-with-my-antigravity-account) answers the OpenCode question directly: using Antigravity credentials inside third-party software is not allowed, but "running the unmodified Antigravity harness through its supported interfaces is permitted—including wrapping it with a third-party UI (for example, via Agent Client Protocol)". The plugin does the second: OpenCode never holds an Antigravity credential, it talks to `agy acp`.

How each part of the plugin uses `agy`:

| Part | Interface | Starts work on its own? |
| :--- | :--- | :--- |
| Chat turns | `agy acp` (`session/prompt` with your message) | No |
| `/compact` | `agy`'s own `/compact` command, in the session's `agy` conversation | No: only when you run it |
| Model list | `agy acp` `session/new`, read and closed without a prompt | At startup when the saved list is older than six hours |
| Extra-account sign-in | `agy acp --login` | No: only when you run `oc-agy` |
| Quota section (OpenChamber) | headless `agy -p "/quota"`, a local command with no model turn | Every minute while the section is visible |

The flags the plugin passes are `agy acp`'s own (`--stdio`, `--process-per-session`, `--add-dir`, `--gemini_dir`, `--app_data_dir`). For extra accounts it also sets `GEMINI_HOME` and `agy`'s `AGY_CLI_FORCE_FILE_TOKEN_STORAGE=1`, which make `agy` keep that account's login in a file in its own folder instead of the OS keyring. Both are `agy`'s own settings and change where `agy` stores data, not how it runs; the file-storage setting is in `agy`'s release notes but not yet on the public docs pages.

The Terms no longer say anything about several accounts of one person. The plugin still keeps each session on the account you picked and never switches accounts by itself, for example on a quota error: that is the line the earlier FAQ drew ("automating account switching"), and section 6(c) still forbids sharing or pooling entitlements across users.

**You are responsible for following Google's terms**: every request uses your account and its quota. To avoid the question entirely, use the **Gemini API key** or **Agent Platform** sign-in method.

## Honest risks

- **Not zero-risk.** Every request runs on your real Antigravity account and shares its quota. Google's terms, limits and `agy acp` flags can change at any time.
- **Needs `agy`.** The plugin is only as current as the installed `agy`; keep it updated with `agy update`.
- **Experimental OpenCode surface.** The ACP pill uses OpenCode's `gui-experimental` plugin API, which OpenCode may change.
