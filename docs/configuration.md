# Configuration reference

Everything you can set, in one place. Guides: [Sign-in methods](./sign-in.md), [Multiple accounts](./accounts.md).

## Plugin options

Set in the plugin's entry in `opencode.json(c)`:

```jsonc
{
  "plugins": [
    {
      "package": "github:ishrakr/oc-agy",
      "options": { "authMethod": "oauth-personal" }
    }
  ]
}
```

| Option | Values | Default | Used by |
| :--- | :--- | :--- | :--- |
| `authMethod` | `oauth-personal`, `oauth-business`, `gemini-api-key`, `agent-platform` | `oauth-personal` | main provider |
| `apiKey` | string | | `gemini-api-key`, `agent-platform` |
| `gcpProject` | string | | `oauth-business`, `agent-platform` |
| `gcpLocation` | string | | `oauth-business`, `agent-platform` |

## Environment variables

| Variable | What it does |
| :--- | :--- |
| `AGY_BIN` | Path to the `agy` binary, when it isn't found automatically |
| `ANTIGRAVITY_ACP_AUTH_METHOD` | Same as `authMethod` (the option wins) |
| `ANTIGRAVITY_ACP_API_KEY` | Same as `apiKey`; prefer this to keep keys out of config files |
| `ANTIGRAVITY_ACP_GCP_PROJECT` | Same as `gcpProject` |
| `ANTIGRAVITY_ACP_GCP_LOCATION` | Same as `gcpLocation` |
| `ANTIGRAVITY_ACP_STATE_DIR` | State directory for `accounts.json`, account folders, and PDF copies |
| `XDG_STATE_HOME` | Base of the state folder (default `~/.local/state`) |

The plugin removes the `ANTIGRAVITY_ACP_*` variables before launching `agy`; see [what is removed](./sign-in.md#what-happens-to-other-credentials).

## Providers

| Provider ID | Name in OpenCode | Account |
| :--- | :--- | :--- |
| `oc-agy` | Antigravity (ACP) | your normal `agy` login |
| `oc-agy-<id>` | Antigravity (&lt;name&gt;) | an extra account, `<id>` from its name (`Work` → `work`) |

Use these IDs in OpenCode settings that take a `provider/model`, such as `oc-agy-work/gemini-4-hydrogen`. If an existing setting or session still selects an ID from before 0.9.0 (`oc-agy-acp`, `oc-agy-acp-<id>`, `antigravity-acp` or `antigravity-acp-<id>`), select the equivalent model on the renamed provider for the same account. Sign-ins, saved Antigravity conversations, and the account bound to each session are kept.

## Commands

| Where | Command |
| :--- | :--- |
| Terminal | `oc-agy list`, `add`, `login`, `logout`, `rename`, `remove`, `main on/off` ([details](./accounts.md#commands)) |
| Chat | `/agy-reset`, `/agy-reload`, `/compact` ([details](./usage.md#slash-commands)) |

## Files

| Path | Contents |
| :--- | :--- |
| `~/.gemini/` | `agy`'s own folder: your main login, rules, skills, MCP settings |
| `~/.local/state/opencode-antigravity-acp/accounts.json` | Extra accounts and the main on/off switch |
| `~/.local/state/opencode-antigravity-acp/accounts/<id>/` | One extra account's private `agy` folder, including its login |
| `~/.local/state/opencode-antigravity-acp/attachments*/<session>/` | PDF copies for a session |

OpenCode's plugin storage holds the account binding for each session. Per account it stores Antigravity session IDs, hashes of delivered turns for rewind detection, cooldowns and the cached model list.

## Fixed values

| What | Value |
| :--- | :--- |
| Model list cache | 6 hours |
| Cooldown after a quota error | 60 seconds, per model group and account |
| Idle pre-started sessions | at most 2 per account bridge |
| Unused session process | stopped after about 5 minutes |
| Text file attachment | 1 MiB each |
| Attachments per message | 50 MiB |
| Time allowed for Antigravity's `/compact` | 5 minutes |
| Context window reported to OpenCode | 1,048,576 tokens |
| Output limit reported to OpenCode | 65,536 tokens |
