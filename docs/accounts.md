# Multiple accounts

Like T3 Code, the plugin can run several Google accounts side by side.

- Your normal `agy` login (in `~/.gemini`) is the **main** account, shown as the **Antigravity (ACP)** provider.
- Each extra account becomes its own provider, such as **Antigravity (Work)**, with its own private folder, its own Google login and only the models Google allows that account.
- **You choose the account** for a session by picking one of its models. Nothing switches accounts on its own, not even when one runs out of quota.

## Add an account

```bash
oc-agy-acp add "Work"
```

(Not installed? Use `npx --package=github:ishrakr/opencode-antigravity-acp oc-agy-acp add "Work"`, or `node bin/oc-agy-acp.js add "Work"` from a clone. See [Installation](./installation.md#the-oc-agy-acp-command).)

1. `agy` prints a Google sign-in link. Open it on any device.
2. Sign in with the Google account you want for "Work".
3. Paste the code back into the terminal.
4. Restart OpenCode (`opencode service restart`, or restart OpenChamber).
5. Pick a model under **Antigravity (Work)**.

The account shows up in the model picker once it is signed in **and** its model list has been read, which happens in the background after OpenCode starts. `/agy-reload` reads it again.

Run the command in a terminal you can type into: the sign-in waits for you to paste the code.

## Commands

| Command | What it does |
| :--- | :--- |
| `oc-agy-acp list` | Every account, its OpenCode provider ID and whether it is signed in |
| `oc-agy-acp add <name>` | Add an account and sign it in |
| `oc-agy-acp login <name>` | Sign the same Google account in again. Use `add` for a different identity. |
| `oc-agy-acp logout <name>` | Delete its saved Google login |
| `oc-agy-acp rename <name> <new>` | Change the name OpenCode shows (the provider ID stays) |
| `oc-agy-acp remove <name> [--yes]` | Remove it and delete its folder, including `agy`'s conversations for it |
| `oc-agy-acp main off` / `on` | Stop or start offering your normal `agy` login as **Antigravity (ACP)** |
| `oc-agy-acp help` | Usage |

Names are case-insensitive, at most 40 characters, and can't be `main`. Quote names with spaces. Restart OpenCode after adding, renaming or removing an account, or after `main on`/`off`.

Example `list` output:

```text
Main      antigravity-acp            your normal agy login (~/.gemini)
Work      antigravity-acp-work       signed in
Personal  antigravity-acp-personal   not signed in
```

## Using your main Google account

Your main account is whatever `agy` itself is signed in to. You have two options:

- **As the main provider:** run `agy` (or `agy acp --login`) and sign in, then make sure it is on with `oc-agy-acp main on`. It shows as **Antigravity (ACP)**.
- **As a named account:** `oc-agy-acp add "Personal"` and sign in with it. Use this if you'd rather keep every account in the same, separate setup.

`main off` is useful when you only want the named accounts: OpenCode then never starts `agy` for the main login, and the quota section skips it. Sessions that used it stay readable but can't continue.

## One account per session

The first interactive request binds the session to the selected Antigravity provider. Switching between models **of the same account** keeps the conversation. Other Antigravity accounts decline to continue it, even after a reset or compaction. Removing and re-adding a name creates a new provider ID so the new login cannot inherit the old provider's sessions. The plugin cannot tell which Google identity you choose in `agy`'s sign-in window; use a separate provider for each identity.

This is deliberate: moving a conversation between accounts would amount to switching accounts automatically, which Google's FAQ has warned against. See [Google's terms](./how-it-works.md#googles-terms).

## What each account shares and keeps separate

| Shared with your main `~/.gemini` (linked in) | Separate per account |
| :--- | :--- |
| `AGENTS.md`, `GEMINI.md` | Google login |
| Skills (`config/skills`, `config/skills.json`, `antigravity-cli/skills`) | MCP server settings |
| | `agy` conversations and settings |
| | Model list, cooldowns, PDF attachment copies |

Linking happens on macOS and Linux; on Windows each account starts empty.

## Where files live

```text
~/.local/state/opencode-antigravity-acp/
├── accounts.json              # the account list and the main on/off switch
├── accounts/<id>/             # one private folder (0700) per extra account
│   ├── antigravity-acp/       # agy's app data, including the login file
│   ├── AGENTS.md -> ~/.gemini/AGENTS.md
│   └── ...
├── attachments/               # PDF copies for the main account
└── attachments-<id>/          # PDF copies for each extra account
```

`$XDG_STATE_HOME` replaces `~/.local/state` when set. `ANTIGRAVITY_ACP_STATE_DIR` selects the whole state directory, including new PDF copies. Use an absolute path shared by the CLI, OpenCode and the quota extension. On Windows, `~` means `%USERPROFILE%` and access follows the folder's Windows ACLs.

### How the separate login works

For an extra account the plugin starts `agy` with:

- `GEMINI_HOME` and `--gemini_dir` set to the account folder,
- `--app_data_dir antigravity-acp` (the same name T3 Code uses),
- `agy`'s own `AGY_CLI_FORCE_FILE_TOKEN_STORAGE=1` setting.

So the login is kept in a file (mode `0600`) in that folder, rather than in the single OS keyring entry every account would otherwise share. **The plugin never reads that file**; only `agy` does. `logout` and `remove` delete it.

## Signed-out accounts

An extra account that isn't signed in at startup is left out of the model picker, even with a cached model list. Run `oc-agy-acp login "<name>"` and reload the plugin. The quota section in OpenChamber shows the same command.
