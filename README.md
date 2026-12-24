# oc-agy

[![CI](https://github.com/ishrakr/oc-agy/actions/workflows/ci.yml/badge.svg)](https://github.com/ishrakr/oc-agy/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Use **Google Antigravity** as the agent inside **OpenCode** (Desktop, CLI and OpenChamber), the way T3 Code and Zed run it: OpenCode starts Google's official `agy acp` server and shows its replies, tool calls, diffs and questions. Antigravity owns the conversation, its tools and its sign-in.

## Features

- **Antigravity as the agent.** `agy` runs its own tools, rules, skills and MCP servers. Delegation goes through OpenCode's native `subagent` tool when available.
- **OpenCode child sessions.** Ask for a `general` or `explore` worker. To select another provider, give its exact `provider/model#variant` ID. See [delegation and limits](./docs/how-it-works.md#delegation).
- **Native-looking tool calls.** Edits show as diffs, commands as output and exit code, reads with their folder, in both OpenCode and OpenChamber.
- **Questions and approvals** go through OpenCode's question and permission prompts, with four approval modes (Auto, Accept edits, Ask, Plan).
- **Several Google accounts side by side.** Each account is its own provider, such as **Antigravity (Work)**, with its own login and model list. You pick the account; nothing rotates.
- **[Reviewed handoffs](./docs/usage.md#sessions-with-other-models).** Stay in one chat when switching into Antigravity. Review, replace or cancel the proposed note before sending it to the selected account.
- **Every sign-in method `agy` supports:** Google account, Gemini Enterprise, Gemini API key, Agent Platform (Vertex AI).
- **Models and reasoning efforts** read from `agy` itself, per account.
- **Attachments:** images, text files and PDFs.
- **Safe failure:** a quota or permission error stops the turn and pauses that model group; it never retries in a loop or switches accounts.
- **Quota in OpenChamber:** an optional extension shows each account's 5-hour and weekly limits in Work Status.

## Quick start

1. Install the [Antigravity CLI](https://antigravity.google/docs/getting-started/) and sign in once:

   ```bash
   agy login
   ```

2. Install the plugin. One command; no Node.js, admin rights or build step:

   ```powershell
   # Windows (PowerShell)
   irm https://raw.githubusercontent.com/ishrakr/oc-agy/main/install.ps1 | iex
   ```

   ```bash
   # macOS and Linux
   curl -fsSL https://raw.githubusercontent.com/ishrakr/oc-agy/main/install.sh | bash
   ```

3. Restart OpenCode or OpenChamber, pick a model under **Antigravity (ACP)** and send a message.

To add another Google account, in a new terminal:

```bash
oc-agy add "Work"
```

The installer works with OpenCode Desktop, the OpenCode CLI and OpenChamber, and also adds the quota extension when OpenChamber is running. Run it again to update. Details and manual steps are in [Installation](./docs/installation.md).

![Terminal output for oc-agy list and help with example accounts](./assets/oc-agy.png)

### OpenChamber extension

The quota extension shows what is left of each account's 5-hour and weekly limits in OpenChamber's Work Status. See [OpenChamber quota](./openchamber-quota/README.md).

![The Antigravity extension in OpenChamber's Work Status, with the 5-hour and weekly limits of two accounts](./assets/openchamber-extension.png)

## Documentation

| Guide | What it covers |
| :--- | :--- |
| [Installation](./docs/installation.md) | Requirements, install methods, updating and uninstalling |
| [Sign-in methods](./docs/sign-in.md) | Google account, Enterprise, API key, Agent Platform; plugin options and environment variables |
| [Multiple accounts](./docs/accounts.md) | `oc-agy`: adding, signing in, turning the main login off, where files live |
| [Using it](./docs/usage.md) | Models and efforts, the ACP pill, approval modes, slash commands, attachments, rewinds, compaction |
| [OpenChamber quota](./openchamber-quota/README.md) | The Antigravity section in OpenChamber's Work Status |
| [How it works](./docs/how-it-works.md) | The ACP design, what is and isn't sent to `agy`, safeguards, Google's Terms |
| [Configuration reference](./docs/configuration.md) | Every option, environment variable, command and file path in one place |
| [Troubleshooting](./docs/troubleshooting.md) | Common errors and what to do |
| [Architecture](./docs/architecture.md) | Source layout, for contributors |
| [Changelog](./CHANGELOG.md) | What changed in each version |

## Terms of Service, in short

Google's [Antigravity Terms](https://antigravity.google/terms) (section 6) permit running the unmodified Antigravity harness through its supported interfaces, "such as wrapping it with a third-party UI (e.g., via agent client protocol)". That is what this plugin does. It never reads or copies Antigravity's credentials, never uses `agy` as a model backend for another agent loop, and never rotates or pools accounts. Every request runs on your account and its quota, and you are responsible for following Google's terms. Details are in [How it works](./docs/how-it-works.md#googles-terms).

## Development

```bash
bun install
bun run typecheck
bun test
bun run build:gui   # dist/gui-experimental.cjs (committed)
bun run build:cli   # bin/oc-agy.js (committed)
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the rules every change must keep, and [SECURITY.md](./SECURITY.md) for the security model and how to report a vulnerability.

## License

[MIT](./LICENSE) © system1970
