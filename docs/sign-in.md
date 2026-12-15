# Sign-in methods

The plugin uses exactly one sign-in method for your main **Antigravity (ACP)** provider, the one you choose. It never falls back to another method, and it ignores Google credentials it finds lying around in the environment.

| `authMethod` | Label in the ACP pill | What it uses | Needs |
| :--- | :--- | :--- | :--- |
| `oauth-personal` *(default)* | Google account | Google's unified sign-in, including Gemini Enterprise on current releases | an `agy` login |
| `oauth-business` | Gemini Enterprise | Older versions of `agy` offering a separate Enterprise method | an `agy` login; optional `gcpProject`, `gcpLocation` |
| `gemini-api-key` | Gemini API key | A Gemini API key | `apiKey` |
| `agent-platform` | Agent Platform | Agent Platform (Vertex AI) | `apiKey`, or `gcpProject` + `gcpLocation` with Application Default Credentials |

[Extra accounts](./accounts.md) always use their own Google login, whatever method the main provider uses.

## Setting the method

In the plugin's entry in `opencode.json(c)`:

```jsonc
{
  "plugins": [
    {
      "package": "github:ishrakr/opencode-antigravity-acp",
      "options": {
        "authMethod": "agent-platform",
        "gcpProject": "my-project",
        "gcpLocation": "us-central1"
      }
    }
  ]
}
```

Or in the environment OpenCode starts with:

| Variable | Same as option |
| :--- | :--- |
| `ANTIGRAVITY_ACP_AUTH_METHOD` | `authMethod` |
| `ANTIGRAVITY_ACP_API_KEY` | `apiKey` |
| `ANTIGRAVITY_ACP_GCP_PROJECT` | `gcpProject` |
| `ANTIGRAVITY_ACP_GCP_LOCATION` | `gcpLocation` |

Plugin options win over variables. **Keep API keys out of config files you commit**: use `ANTIGRAVITY_ACP_API_KEY` instead.

## Examples

### Personal Google account (default)

Nothing to configure. Sign in once with `agy` (or `agy acp --login` over SSH).

### Gemini Enterprise

Current [Google ACP documentation](https://antigravity.google/docs/ide/extensions/acp/#authentication) uses `oauth-personal` for both personal and Enterprise sign-in. Sign in with `agy` and select the Enterprise account. Only use the following option with a CLI that advertises a separate `oauth-business` method:

```jsonc
"options": { "authMethod": "oauth-business", "gcpProject": "my-project", "gcpLocation": "global" }
```

### Gemini API key

```jsonc
"options": { "authMethod": "gemini-api-key" }
```

```bash
export ANTIGRAVITY_ACP_API_KEY=...   # in the environment OpenCode starts with
```

### Agent Platform with Application Default Credentials

```bash
gcloud auth application-default login
```

```jsonc
"options": { "authMethod": "agent-platform", "gcpProject": "my-project", "gcpLocation": "us-central1" }
```

`GOOGLE_APPLICATION_CREDENTIALS` is passed to `agy` for this method only.

## What happens to other credentials

Before starting `agy`, the plugin removes these variables from its environment, so `agy` can't sign in as someone else by accident:

`GEMINI_HOME`, `AGY_CLI_FORCE_FILE_TOKEN_STORAGE`, `GEMINI_API_KEY`, `GOOGLE_API_KEY`, `GOOGLE_APPLICATION_CREDENTIALS` (kept for Agent Platform with ADC), `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, `GOOGLE_CLOUD_QUOTA_PROJECT`, `GOOGLE_GENAI_USE_VERTEXAI`, `GCLOUD_PROJECT`, `CLOUDSDK_CORE_PROJECT`, every `ANTIGRAVITY_ACP_*` variable, and OpenChamber's `OPENCHAMBER_SERVICE_*` settings. Extra accounts then receive their own home and file-storage settings.

The key and project you configured are passed to `agy` through its environment only, never on its command line.

## Mistakes stop the plugin from loading

An unknown method, or a method missing what it needs (for example `gemini-api-key` with no key), stops the plugin from loading with an error that says what is missing. It does not quietly use another method. See [Troubleshooting](./troubleshooting.md#the-plugin-fails-to-load-with-a-sign-in-error).
