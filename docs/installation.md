# Installation

Three steps: install the Antigravity CLI, run one installer command, restart OpenCode.

## 1. Install and sign in to the Antigravity CLI

Install `agy` from [antigravity.google](https://antigravity.google/docs/getting-started/), then sign in once:

```bash
agy login                # opens a browser
agy login --no-browser   # prints a link and asks for the code, for SSH or a machine without a browser
agy login --status       # prints who is signed in
```

On Windows, the official installer puts `agy.exe` in `%LOCALAPPDATA%\agy\bin`; on macOS and Linux it goes to `~/.local/bin/agy`. The plugin finds both. The API key and Agent Platform methods need no `agy` login; see [Sign-in methods](./sign-in.md).

## 2. Run the installer

**Windows** (PowerShell):

```powershell
irm https://raw.githubusercontent.com/ishrakr/oc-agy/main/install.ps1 | iex
```

**macOS and Linux**:

```bash
curl -fsSL https://raw.githubusercontent.com/ishrakr/oc-agy/main/install.sh | bash
```

The installer needs no admin rights, no Node.js and no build tools. It:

1. downloads the latest release (`oc-agy.zip`, checked against its SHA-256) into `~/.config/opencode/oc-agy` (`%USERPROFILE%\.config\opencode\oc-agy` on Windows), replacing an earlier copy;
2. adds `"./oc-agy"` to `plugins` in your global `opencode.json`, keeping every other setting and any [plugin options](./sign-in.md) you set before;
3. adds the `oc-agy` command for [extra Google accounts](./accounts.md): on your user `PATH` on Windows, in `~/.local/bin` elsewhere;
4. if OpenChamber is running, adds the [quota extension](../openchamber-quota/README.md) to it.

Run the same command again to update. To install a specific version, set `OC_AGY_VERSION` first (for example `$env:OC_AGY_VERSION = "v0.9.0"` or `OC_AGY_VERSION=v0.9.0`). Set `OC_AGY_NO_QUOTA=1` to skip the OpenChamber extension.

The `oc-agy` command runs on Node.js when you have it, and otherwise on the JavaScript runtime that OpenCode or OpenChamber already ship. Open a new terminal after the first install so the command is on your `PATH`.

## 3. Restart OpenCode

- **OpenCode CLI or server:** `opencode service restart`
- **OpenCode Desktop:** press `Ctrl+R`
- **OpenChamber:** quit and reopen it

Then:

1. Open the model picker. **Antigravity (ACP)** lists the models your account may use. The list is read from `agy` in the background after OpenCode starts, so it can take a few seconds the first time.
2. Pick a model. An **ACP** pill appears above the composer and goes from `Standby` to `Starting...` to `Connected`.
3. Send a message.

If the provider doesn't appear, see [Troubleshooting](./troubleshooting.md#no-antigravity-provider-in-the-model-picker).

### OpenChamber quota

If the installer added the quota extension, open **Settings → Extensions** in OpenChamber and allow its local service once. The **Antigravity** section then shows in Work Status. If OpenChamber wasn't running, add the folder it printed (`…\.config\opencode\oc-agy\openchamber-quota`) in **Settings → Extensions** yourself. See [openchamber-quota](../openchamber-quota/README.md).

## Add another Google account

```bash
oc-agy add "Work"
```

Open the link it prints, sign in with that account, paste the code back, then restart OpenCode. See [Multiple accounts](./accounts.md).

## Other ways to install

### By hand

Download `oc-agy.zip` from the [latest release](https://github.com/ishrakr/oc-agy/releases/latest), unpack its `oc-agy` folder into `~/.config/opencode/`, and add it to the `plugins` list of your global `opencode.json`:

```jsonc
{
  "plugins": ["./oc-agy"]
}
```

The path is relative to the config file. To pass options, such as a [sign-in method](./sign-in.md), use the object form:

```jsonc
{
  "plugins": [
    { "package": "./oc-agy", "options": { "authMethod": "oauth-personal" } }
  ]
}
```

Run the command with `node ~/.config/opencode/oc-agy/bin/oc-agy.js list`.

### With `opencode plugin add`

On OpenCode builds that install Git plugins (the OpenCode CLI and Desktop), this works as well:

```bash
opencode plugin add github:ishrakr/oc-agy
opencode service restart
```

The OpenCode server bundled with OpenChamber can't load `github:` plugins; use the installer there.

### From a clone, for development

```bash
git clone https://github.com/ishrakr/oc-agy ~/.config/opencode/plugins/oc-agy
opencode service restart
```

The plugin loads from the committed `dist/` bundles, so a clone needs no build step. After changing `src/`, run `bun run build`; see [CONTRIBUTING.md](../CONTRIBUTING.md).

## When OpenCode can't find `agy`

OpenCode Desktop started from a desktop menu often has no `~/.local/bin` or `/opt/homebrew/bin` in its `PATH`. The plugin looks in `PATH` and then in these places:

- macOS and Linux: `~/.local/bin/agy`, `~/bin/agy`, `/opt/homebrew/bin/agy`, `/usr/local/bin/agy`, `/opt/Antigravity/bin/agy`, `/usr/bin/agy`
- Windows: `%LOCALAPPDATA%\agy\bin\agy.exe` (the [official installer](https://antigravity.google/docs/getting-started/) default), `%LOCALAPPDATA%\Programs\Antigravity\bin\agy.exe`, `%USERPROFILE%\.local\bin\agy.exe`. Use the native executable; `.cmd` and `.bat` wrappers are not supported.

If `agy` is elsewhere, set `AGY_BIN` in the environment OpenCode starts with:

```bash
export AGY_BIN=/path/to/agy
```

In PowerShell, set the path before launching OpenCode:

```powershell
$env:AGY_BIN = "$env:LOCALAPPDATA\agy\bin\agy.exe"
& $env:AGY_BIN --version
```

## Updating

Run the installer again. Update the Antigravity CLI with `agy update`; sessions that are already running keep the old binary until OpenCode restarts them, and `/agy-reset` restarts the current session's `agy`.

### From `oc-agy-acp` (0.8.0 and earlier)

Quit OpenCode and OpenChamber, then run the installer above. It installs `oc-agy`, removes the old `oc-agy-acp` command and plugin folder, and updates `opencode.json`. Your accounts and sign-ins stay.

Afterwards:

1. In sessions that used Antigravity, pick the model again: the provider IDs changed from `oc-agy-acp` to `oc-agy`.
2. If the quota section is missing in OpenChamber, run the installer once more while OpenChamber is open, then allow its local service in **Settings → Extensions**.

## Uninstalling

```bash
oc-agy disable   # removes the plugin from your global opencode.json
```

Then delete the plugin folder (`~/.config/opencode/oc-agy`) and the command (`%LOCALAPPDATA%\oc-agy` on Windows, `~/.local/bin/oc-agy` elsewhere), remove the quota extension in OpenChamber's **Settings → Extensions**, and restart OpenCode.

The plugin's own files live in `~/.local/state/opencode-antigravity-acp/` (extra accounts, their logins, PDF copies). Remove extra accounts first with `oc-agy remove <name>`, or delete that folder. Your normal `agy` login is `agy`'s own and is left alone.

## Requirements

| What | Version | Check |
| :--- | :--- | :--- |
| OpenCode (Desktop, CLI, server, or the one inside OpenChamber) | 2.3.2 or later | `opencode --version` |
| Antigravity CLI (`agy`) | a current release | `agy --version` |
| OpenChamber, for the quota extension | 2.6.0 or later | Settings → About |
