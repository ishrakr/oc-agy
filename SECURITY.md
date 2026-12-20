# Security Policy

## Architecture Threat Model

`oc-agy-acp` runs entirely locally on your machine:

- **Stdio child process:** Spawns Google's official `agy acp --stdio --process-per-session` binary as the current user. The plugin opens no network listener. (The optional OpenChamber quota extension runs a service on 127.0.0.1 that answers only requests carrying OpenChamber's token.)
- **Credentials:** `agy` keeps its own Google sign-in; the plugin never reads its token files. Each extra account's login is a `0600` file in its own `0700` folder, kept there by `agy`'s `AGY_CLI_FORCE_FILE_TOKEN_STORAGE` setting; `oc-agy-acp logout` and `remove` delete it. An API key set in the plugin's options or `ANTIGRAVITY_ACP_*` variables is passed only to the `agy` process, through its environment. Ambient Gemini and Google Cloud credential variables are removed from that environment, except `GOOGLE_APPLICATION_CREDENTIALS` for Agent Platform with Application Default Credentials.
- **Prompt boundary:** `agy` receives the latest user message, attachments, plugin delegation instructions and matching OpenCode subagent receipts or background results. OpenCode's system prompt and tool definitions stay local. After a rewind or edit, the new `agy` session receives the kept conversation once. See [delegation limits](./docs/how-it-works.md#delegation).
- **Attachments on disk:** PDFs are written with mode `0600` under a `0700` per-session folder in the plugin's state directory, which is the only extra directory given to `agy` (`--add-dir`). Each account has its own folder (`attachments` for the main account, `attachments-<id>` for others). Resetting or deleting a session removes its copies. These modes describe POSIX systems. Windows uses inherited access controls; keep the state directory private to your Windows user.

## Reporting a Vulnerability

If you discover a security issue (such as credential exposure or cross-session leakage), please avoid posting sensitive details in a public issue. Open a private security advisory on GitHub (`Security` -> `Advisories` -> `Report a vulnerability`) or contact the maintainer directly.
