# Using it

## Picking a model

Open the model picker and choose a model under **Antigravity (ACP)** or one of your [account providers](./accounts.md).

- **Models** come from `agy` itself (`session/new`), per account, so each account lists only what Google allows it. Lists are cached for six hours and read again in the background after that; `/agy-reload` reads them now.
- **Reasoning effort** is OpenCode's variant selector: `low`, `medium`, `high`, `xhigh` and others when `agy` offers them. With no effort selected, the model uses `agy`'s default (currently `high`).
- **Legacy families** that T3 Code hides (Gemini 3.7 Flash, 3.6 Flash, 3.1 Pro, Gemini Pro Agent) are hidden here too while `agy` still offers them.
- If you pick a model or effort `agy` no longer offers, the turn ends with an error. The plugin never runs a different model in its place. Run `/agy-reload` and pick again.

Selecting an Antigravity model starts `agy acp` in the background, so the first message doesn't wait for it to start. `agy` only ever starts for Antigravity models; other OpenCode models cost nothing extra.

## The ACP pill

When an Antigravity model is active, an **ACP** pill sits above the composer. It shows the approval mode and the connection state:

| Pill | Meaning |
| :--- | :--- |
| `ACP · Auto` | Standby: no `agy` process yet for this session |
| `ACP · Auto · Starting...` | `agy acp` is starting and signing in |
| `ACP · Auto · Connected` | Ready |
| `ACP · Auto · Running` | A turn is in progress |
| `ACP · Cooldown` | Paused after a quota or permission error; a countdown shows how long |
| `ACP · Auto · Error` | The last turn failed; open the pill to read why |

Click it to open the popover:

- **Sign-in chip:** the method in use, such as `Google account`, and the account name for an extra account (`Work · Google account`).
- **Alerts:** the last error, or the cooldown with its reason and remaining seconds.
- **Approval mode:** see below.
- **Refresh models:** the same as `/agy-reload`.

## Approval modes

| Mode | File edits | Shell commands |
| :--- | :--- | :--- |
| **Auto** *(default when available)* | handled by `agy` | `agy` approves safe commands and requests review for others |
| **Accept edits** | approved | asks you |
| **Ask** | asks you | asks you |
| **Plan** | `agy` plans before it changes anything | |

The mode is per session and is passed to `agy` as its own mode. If Auto is unavailable on your system, the plugin requests Ask. If `agy` changes its mode itself (for example leaving Plan), the pill follows.

### Approval prompts

In every mode, explicit `agy` permission requests go through OpenCode's permission rules and prompts (actions are named `antigravity.<kind>`, such as `antigravity.edit` or `antigravity.execute`). Background model discovery cannot grant approvals.

- If `agy` offers no one-time approval, the plugin cancels the request rather than granting permanent permission.
- **Allow always** appears only when `agy` itself offers an "always allow" choice for that request, together with `agy`'s security warning. It saves an OpenCode rule for this project, which is broader than T3 Code's "Allow for this thread". Most requests don't offer it.

### Questions

When `agy` asks you something (its `ask_question` tool or a multiple-choice prompt), it appears as OpenCode's question card. A single choice takes one option or your own text; a multiple choice takes the options you tick plus optional text.

## Slash commands

| Command | What it does |
| :--- | :--- |
| `/agy-reset` | Stops this session's `agy` and forgets its Antigravity conversation. The next message starts a fresh one. |
| `/agy-reload` | Reads the current account's models and reasoning efforts from `agy` again and reloads the providers. |
| `/compact` | Antigravity compacts its own conversation (see below). |

OpenCode-generated titles are taken from your first message instead of costing an `agy` turn. `agy` may replace them with its own title, but never one you set.

## Compaction

Antigravity keeps the real conversation and compacts it itself when it gets full, so OpenCode's own compaction (which would summarize the history with the model) never runs for Antigravity sessions.

- **`/compact`**, or **Compact session** in the command palette, runs Antigravity's own `/compact` in this session's Antigravity conversation. Its reply appears as the compaction summary in OpenCode. It uses a little of your quota, like any request. A session with no Antigravity conversation yet has nothing to compact and starts nothing.
- **Automatic compaction**, when OpenCode decides the session is getting long, does not touch Antigravity: the plugin never prompts `agy` on its own. OpenCode records a short note instead of a summary.
- Either way the Antigravity session continues afterwards; it is not treated as a rewind.

If `/compact` hits a quota error, the model group pauses like any other quota error, and the summary says why it didn't compact.

## What appears in the chat

`agy` runs its own tools; OpenCode only displays them. They're shaped like OpenCode's tools so OpenCode and OpenChamber use their usual views:

| `agy` tool | Shown as | Shows |
| :--- | :--- | :--- |
| `view_file`, `read_file` | `read` | the file and its folder |
| `edit_file`, `replace_file_content`, `multi_replace_file_content` | `antigravity.edit` | a unified diff |
| `write_file`, `write_to_file` | `antigravity.write` | the file written |
| `run_command` | `antigravity.shell` | the command, its output and a non-zero exit code |
| `grep_search` | `antigravity.grep` | pattern and matches |
| `find_by_name` | `antigravity.glob` | pattern and files |
| `list_dir` | `antigravity.list_dir` | the folder |
| `search_web` | `antigravity.websearch` | the query |
| `read_url_content` | `antigravity.webfetch` | the URL |

Other tools keep their own name as `antigravity.<name>`. Reads are named plain `read` because OpenChamber shows a read's folder only for that exact name; OpenCode never runs these tools itself.

Token and context usage come from `agy`'s own usage reports. The input count OpenCode shows is `agy`'s current context size, not the turn's total: `agy` adds up every model call of a turn, which in a long turn exceeds the whole context window.

## Attachments

| Kind | How `agy` gets it |
| :--- | :--- |
| Images | inline |
| Text files up to 1 MiB | embedded in the message |
| PDFs | copied to a private per-session folder that `agy` may read (`--add-dir`), and linked |
| Audio and other files | named in the message only; `agy` doesn't accept them |

Up to 50 MiB per message. PDF copies live under `~/.local/state/opencode-antigravity-acp/attachments/<session>/` (`attachments-<account>/` for extra accounts) and are deleted when the session is reset or deleted.

## Rewinds and edits

Antigravity keeps its own copy of the conversation. If you revert, undo or edit messages in OpenCode, that copy no longer matches. The next turn then starts a new Antigravity session and gives it the conversation you kept, once, and the reply says so. This is how T3 Code handles a rollback too.

Compacting a session in OpenCode is not a rewind: Antigravity's session continues as it was.

## Sessions with other models

Use the model picker in the same chat. Models on one Antigravity account share its conversation. Each different account starts or resumes its own private `agy` conversation. Switching back to Antigravity from GPT or Claude also works.

1. Select the destination Antigravity account and send a short text request, such as `Run the refund test next`. Attach files on a later turn.
2. Review the local draft. It quotes recent text from the chat and your request. Check for secrets and unwanted instructions. It does not call a model to summarize the chat.
3. Choose **Continue with summary** to send the draft, **Continue without summary** to send only your new request, or **Cancel** to discard it. **Edit summary** opens a custom answer field. Enter a replacement note, then review it alongside your original request before sending. Approval continues the request automatically.

When OpenCode does not offer the question tool, reply with the displayed `handoff` code to send the draft. To replace the **whole** draft, append a colon and your text, for example `handoff 123456abcdef: Checkout changed in cart.ts. Run the refund test.` Reply `cancel` to discard. Reviews expire after ten minutes, on another turn on that account, or on reload.

No transcript, old attachments, tool results or reasoning are automatically forwarded to the destination Antigravity account. Each account still has access to project files. In chats with reviewed handoffs, rewinding starts a fresh conversation without replaying earlier messages. The review applies **when entering Antigravity**. If you select a non-Antigravity provider, OpenCode can send it the visible chat history, including drafts and Antigravity tool calls and results converted to text.

## Resuming

The Antigravity session ID is saved per OpenCode session, so after a restart the next message resumes the same Antigravity conversation with `session/resume`. Earlier turns are never sent again. If `agy` can no longer read that conversation, the plugin starts a new one and says so in the reply. After any other error, such as a timeout, it keeps the conversation: send the message again to retry.

## Quota errors and cooldowns

When `agy` reports an exhausted quota (`RESOURCE_EXHAUSTED`, `code 429`, `API error (attempt N)`), the turn stops at once and that **model group** pauses for 60 seconds:

- Gemini models (and the Orchestrator) are one group,
- Claude and GPT models are another.

Switch to a model of the other group to keep working. A permission error (`code 403`, `PERMISSION_DENIED`) stops the `agy` process and pauses every model of that account.

Pauses are per account and survive a restart. The plugin never retries on its own and never moves you to another account. The [quota section](../openchamber-quota/README.md) in OpenChamber shows how much is left and when it refills.

## Stopping a turn

Stop or `Esc` in OpenCode cancels the turn in `agy`. Deleting an OpenCode session stops its `agy` process and deletes its PDF copies.
