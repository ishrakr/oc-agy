# Antigravity quota for OpenChamber

An optional OpenChamber extension that adds an **Antigravity** section to Work Status: the remaining 5-hour and weekly limits of each Antigravity model group (Gemini; Claude & GPT), with refill times, for every account.

## What it shows

- The groups `agy` reports, in `agy`'s order, in every session.
- With [separate accounts](../docs/accounts.md), every account under its name: your normal login as **Main** (unless turned off with `oc-agy main off`), then each account in the order you added them. The order never changes.
- In a session on an Antigravity model, the other accounts and the other group are dimmed, so the quota that session uses stands out.
- An account that isn't signed in shows the command that signs it in: `oc-agy login "<name>"`.
- With only your normal login, the section shows just its groups, without account headings.

It adds no card to **Settings → Usage**.

In OpenChamber:

![The Antigravity extension in OpenChamber's Work Status, with the 5-hour and weekly limits of two accounts](../assets/openchamber-extension.png)

With named accounts, in a session on the Work account:

![The Antigravity quota section with example Main and Work accounts and 5-hour and weekly limits](../assets/antigravity-quota.png)

## How it reads the quota

It runs the Antigravity CLI's own `/quota` command, with each account's existing `agy` login:

```bash
agy -p "/quota" --output-format json
```

- It reads no tokens, calls no Google endpoint itself and runs no model turn, so it costs no quota.
- Each read starts `agy` once per signed-in account, one at a time (about 2 seconds and 240 MB each). After 18 seconds the section can show partial results while the remaining accounts finish. Concurrent requests share the read; the section refreshes every minute while visible.
- It removes ambient Google credentials from `agy`'s environment, like the plugin.
- On Windows it starts `agy` with its background updater off, because that updater opens a terminal window. Run `agy update` to update it.

Google's [Terms](https://antigravity.google/terms) (section 6) list headless use of the CLI as a supported interface. **Main** always reports the normal `agy` login's plan quota. The extension does not read OpenCode's plugin options and cannot report API key or Agent Platform usage.

## Install

1. Install and sign in to `agy` (`agy --version` works). If OpenChamber can't find it, set `AGY_BIN`; `~/.local/bin`, `/opt/homebrew/bin` and `/usr/local/bin` are checked automatically.
2. In OpenChamber, open **Settings → Extensions**, add this folder (`openchamber-quota`), and allow the local service. The dialog says it runs `agy`; it receives no OpenCode credentials.
3. The **Antigravity** section appears in Work Status.

Requires OpenChamber 2.6.0 or later. The built files (`service/main.js`, `status/main.js`) are committed, so nothing needs building.

After an update that changes what the extension asks for, OpenChamber withdraws the earlier approval, and the section asks you to allow the local service again in **Settings → Extensions**.

OpenChamber's built-in Antigravity card reads a different account file (`antigravity-accounts.json`) and stays "Not configured" for `agy` logins; this extension is the one that works with `agy`.

## Messages

| Message | What to do |
| :--- | :--- |
| Allow the local service for Antigravity quota in Settings → Extensions. | Allow it there |
| Antigravity quota is paused in Settings → Extensions. | Resume it there |
| Not signed in. Run: `oc-agy login "<name>"` | Sign that account in |
| agy was not found (...). Install the Antigravity CLI or set AGY_BIN. | Install `agy` or set `AGY_BIN` |
| No Antigravity accounts. | Turn the main login on (`oc-agy main on`) or add an account |

## How it is built

| Part | File | Role |
| :--- | :--- | :--- |
| Service | `src/main.ts` → `service/main.js` | Local HTTP service on 127.0.0.1 that OpenChamber starts. Answers `GET /usage` and `/health`, only with OpenChamber's service token. |
| Quota reader | `src/quota.ts` | Runs `agy -p "/quota"` per account and turns its groups into 5-hour and weekly windows |
| Section | `src/status.ts`, `src/view.ts` → `status/main.js` | The Work Status frame; reads the session's model to dim the other accounts |

It shares `src/accounts.ts` and the `agy` lookup with the plugin, so accounts and paths always match.

## Develop

```bash
bun install
bun x tsc --noEmit
bun test test
bun run build   # writes status/main.js and service/main.js, which are committed
```

CI fails if the committed `service/main.js` or `status/main.js` differ from a fresh build.
