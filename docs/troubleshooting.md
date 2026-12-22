# Troubleshooting

## No Antigravity provider in the model picker

1. **Is the plugin loaded?** `opencode plugin list` should list it. Restart OpenCode after installing (`opencode service restart`; `Ctrl+R` in Desktop).
2. **Is `agy` signed in?** Run `agy` in a terminal. For extra accounts, `oc-agy list` should say `signed in`.
3. **Is the main account turned off?** `oc-agy list` shows `off` next to Main. Turn it on with `oc-agy main on` and restart OpenCode.
4. **Has the model list been read?** A provider appears only once its models are known. The first read runs in the background after OpenCode starts; wait a few seconds and reopen the picker. If it still doesn't appear, restart OpenCode.
5. **Can OpenCode find `agy`?** See the next section.

## "Antigravity CLI was not found"

OpenCode can't find the `agy` binary, often because OpenCode Desktop was started from a menu without your shell's `PATH`. Set `AGY_BIN=/full/path/to/agy` in the environment OpenCode starts with, or install `agy` in one of the [places the plugin checks](./installation.md#when-opencode-cant-find-agy).

## The plugin fails to load with a sign-in error

The [sign-in method](./sign-in.md) is unknown or incomplete, for example:

- `Unknown Antigravity sign-in method "..."`: fix the spelling of `authMethod` or `ANTIGRAVITY_ACP_AUTH_METHOD`.
- `"gemini-api-key" needs an API key`: set `ANTIGRAVITY_ACP_API_KEY` or the `apiKey` option.
- `"agent-platform" needs an API key, or a GCP project and location`: set `apiKey`, or `gcpProject` and `gcpLocation` with Application Default Credentials.

This is on purpose: the plugin never silently uses another method.

## "The Antigravity account "X" is not signed in"

Run the command from the message in a terminal:

```bash
oc-agy login "X"
```

Then send your message again. If the account's models are missing from the picker, restart OpenCode so it reads them.

## "This session already has replies from another model or another Antigravity account"

Antigravity only continues its own conversations, and each session stays on one account. Start a new session for this model. See [One account per session](./accounts.md#one-account-per-session).

## "Antigravity did not accept the model ..."

`agy` no longer offers that model or reasoning effort for this account. Run `/agy-reload` and pick a model from the refreshed list.

## "Antigravity ACP halted this turn on a ... quota error" / `ACP · Cooldown`

The account ran out of quota for that model group. The group is paused for 60 seconds; the other group (Gemini versus Claude and GPT) keeps working. Check what is left in the [OpenChamber quota section](../openchamber-quota/README.md) or with `agy usage`. The plugin never retries or switches accounts for you.

## "Antigravity keeps and compacts its own conversation…" after every turn

OpenCode ran its automatic compaction, which leaves Antigravity alone and only records this note. If it happens after almost every turn, update the plugin to 0.7.1 or later: earlier versions reported a turn's summed usage, which looked larger than the context window. Once in a while near a full context it's expected; run `/compact` to have Antigravity compact.

## "Antigravity could not resume the earlier conversation"

`agy` no longer had that conversation (for example after it was deleted, or the account was signed out and in again). The plugin started a new one, which doesn't see earlier messages. Start a new OpenCode session to keep the conversation in one place.

## "Messages in this session were rewound or edited ..."

Not an error: you reverted or edited messages, so Antigravity started a new session with the conversation you kept. See [Rewinds and edits](./usage.md#rewinds-and-edits).

If you see it right after compacting the session, update the plugin to 0.6.3 or later: earlier versions took an OpenCode 2.4 compaction for a rewind.

## "Plugin reloaded ... agy sessions were torn down"

The plugin was reloaded (for example after an update or a file change during development). Send a new message; Antigravity resumes its own session.

## The ACP pill is stuck on `Starting...`

`agy` is starting or signing in. If it stays there, run `/agy-reset`, then check that `agy` works in a terminal (`agy --version`, then `agy` to see whether it asks you to sign in).

## Everything feels stale after updating `agy`

Running sessions keep the old `agy` process. `/agy-reset` restarts the current session's process; restarting OpenCode restarts them all. Run `/agy-reload` if new models are missing.

## OpenChamber quota section says "Allow the local service"

Open **Settings → Extensions** in OpenChamber and allow the Antigravity quota extension's local service. After an update that changes what the extension asks for, OpenChamber asks again. See [openchamber-quota](../openchamber-quota/README.md).

## A terminal window opens on Windows when the quota loads

`agy` checks for updates in the background, at most every 15 minutes, and that check opens a window ([antigravity-cli#942](https://github.com/google-antigravity/antigravity-cli/issues/942)). Version 0.9.0 and later start `agy` with that check off on Windows, so update the plugin, and run `agy update` yourself now and then.

If other programs that run `agy` still open a window, turn the check off for your whole Windows user, then restart them. The value must be exactly `true`:

```powershell
[Environment]::SetEnvironmentVariable('AGY_CLI_DISABLE_AUTO_UPDATE', 'true', 'User')
```

Windows that open every few seconds while OpenCode works have another cause, in OpenCode itself ([opencode#52266](https://github.com/anomalyco/opencode/issues/52266)).

## Reporting a bug

Open an issue at [github.com/ishrakr/oc-agy/issues](https://github.com/ishrakr/oc-agy/issues) with:

- `opencode --version`, `agy --version`, and the plugin version or commit,
- the sign-in method and whether the session used an extra account,
- the message from the chat or the ACP pill.

Never include login files, API keys or the contents of `~/.gemini` or the account folders. For security issues, follow [SECURITY.md](../SECURITY.md).
