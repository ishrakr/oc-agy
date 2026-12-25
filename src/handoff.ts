import { randomBytes } from "node:crypto"
import type { LanguageModelV3Prompt } from "@ai-sdk/provider"
import { isLocalStatusMessage, latestUserTurn } from "./history-sanitizer.js"
import { isCompactionText } from "./rewind-guard.js"
import type { OpenCodeQuestion } from "./question-bridge.js"

export const HANDOFF_TTL_MS = 600_000
export const HANDOFF_CODE_RE = /^handoff\s+([a-f0-9]{12})(?=$|\s|:)/i
const HANDOFF_COMMAND_RE = /^handoff\s+([a-f0-9]{12})(?::([\s\S]*))?$/i

export interface Review {
  code: string
  text: string
  request: string
  native?: { id: string; question: OpenCodeQuestion; editing: boolean; model: string; variant: string }
  expires: number
}

const clean = (text: string) =>
  text.replace(/\r\n?/g, "\n").replace(/[\p{Cc}\p{Cf}]/gu, c => c === "\n" ? c : " ")

/** Strips leading/trailing synthetic host updates (e.g. OpenChamber `<system-update>`). */
export function stripInjectedSystemText(text: string): string {
  let out = text
  while (/^\s*<system-(?:update|reminder)\b[^>]*>/i.test(out)) {
    const close = /<\/system-(?:update|reminder)>\s*/i.exec(out)
    if (!close) return ""
    out = out.slice(close.index + close[0].length)
  }
  while (/<\/system-(?:update|reminder)>\s*$/i.test(out)) {
    const openIdx = out.search(/<system-(?:update|reminder)\b[^>]*>(?![\s\S]*<system-(?:update|reminder)\b)/i)
    if (openIdx < 0) break
    out = out.slice(0, openIdx)
  }
  return out.trim()
}

/** True when a user message contains only synthetic host-injected text and no files. */
export function isSyntheticUserMessage(msg: LanguageModelV3Prompt[number]): boolean {
  if (msg.role !== "user" || !Array.isArray(msg.content) || msg.content.length === 0) return false
  return msg.content.every(p => p.type === "text" && (!p.text.trim() || !stripInjectedSystemText(p.text)))
}

/** Extracts plain text from the latest user turn, excluding synthetic host updates and rejecting non-text parts. */
export function extractLatestUserText(prompt: LanguageModelV3Prompt): string | undefined {
  const parts = latestUserTurn(prompt)
  if (!parts || parts.some(p => p.type !== "text")) return undefined
  const texts = parts
    .map(p => (p.type === "text" ? stripInjectedSystemText(p.text) : ""))
    .filter(Boolean)
  const joined = texts.join("\n").trim()
  return joined || undefined
}

function truncateText(text: string, max: number): string {
  if (text.length <= max) return text
  let cut = max - 1
  const code = text.charCodeAt(cut - 1)
  if (code >= 0xd800 && code <= 0xdbff) cut--
  return text.slice(0, cut) + "…"
}

const SKIP_USER_EXCERPT = /^(?:handoff\s+[a-f0-9]{12}\b|cancel$|The server restarted while you were working\.)/i
const SKIP_ASSISTANT_EXCERPT =
  /^(?:Review before sending to |Enter your new summary using the custom answer field\.|Antigravity request cancelled\.|Handoff (?:cancelled|review expired)\b|No handoff was sent\.|Replacement summary must |Send a new message to continue\.|Antigravity ACP |The server restarted|\[Prior assistant step\])/i

// Local excerpts only. Never run another model or include tool results,
// reasoning, attachments, system prompts or compaction checkpoints.
export function draftReview(prompt: LanguageModelV3Prompt): Review | undefined {
  const request = extractLatestUserText(prompt)
  if (!request || request.length > 4000 || HANDOFF_CODE_RE.test(request)) return
  const lastUserIdx = prompt.findLastIndex(m => m.role === "user")
  const previous = prompt.slice(0, Math.max(lastUserIdx, 0))
  const excerpt = (role: "user" | "assistant", fromIndex: number): { text: string; index: number } | undefined => {
    for (let i = fromIndex; i >= 0; i--) {
      const m = previous[i]!
      if (m.role !== role || isLocalStatusMessage(m)) continue
      const text = m.content
        .flatMap(p => {
          if (p.type !== "text" || isCompactionText(p.text)) return []
          const stripped = role === "user" ? stripInjectedSystemText(p.text) : p.text.trim()
          return stripped ? [stripped] : []
        })
        .join(" ")
        .trim()
      const skip = role === "user" ? SKIP_USER_EXCERPT : SKIP_ASSISTANT_EXCERPT
      if (!text || skip.test(text)) continue
      return { text: truncateText(text, 450), index: i }
    }
  }
  const progress = excerpt("assistant", previous.length - 1)
  // Pair the prior request with the last substantive assistant reply so a
  // cancelled or rejected handoff attempt does not replace the actual prior request.
  const goal = excerpt("user", progress ? progress.index - 1 : previous.length - 1)
  const text = [
    goal && `Prior request: ${goal.text}`,
    progress && `Prior reply (context only): ${progress.text}`,
    `Next request: ${request}`,
  ].filter(Boolean).join("\n\n")
  return { code: randomBytes(6).toString("hex"), text: clean(text), request: clean(request), expires: Date.now() + HANDOFF_TTL_MS }
}

export const SEND = "Continue with summary", EDIT = "Edit summary", SKIP = "Continue without summary", CANCEL = "Cancel"

export function askReview(
  review: Review,
  provider: string,
  model: string,
  editing = false,
  options?: { readonly accountLabel?: string; readonly variant?: string },
) {
  const target = options?.accountLabel ? `${options.accountLabel} (${provider})` : provider
  const modelLabel = options?.variant ? `${model} (${options.variant})` : model
  const question: OpenCodeQuestion = {
    header: editing ? "Edit summary" : "Handoff",
    question: editing
      ? "Type a replacement summary. Your original request will stay. You can review both before sending."
      : `What should be sent to ${target} · ${modelLabel}?`,
    options: editing ? [] : [
      { label: SEND, description: "Send the displayed note and your request." },
      { label: EDIT, description: "Replace the note and review it again." },
      { label: SKIP, description: "Send only your new request. This account keeps its own history." },
      { label: CANCEL, description: "Send nothing." },
    ],
  }
  review.expires = Date.now() + HANDOFF_TTL_MS
  return review.native = {
    id: `handoff_${randomBytes(16).toString("hex")}`,
    question,
    editing,
    model,
    variant: options?.variant ?? "",
  }
}

export function editReview(review: Review, text: string): boolean {
  const note = clean(text).trim()
  if (!note || note.length > 4000) return false
  review.text = `Summary: ${note}\n\nNext request: ${review.request}`
  return true
}

export function preview(provider: string, review: Review, accountLabel?: string): string {
  const command = `handoff ${review.code}`
  const fence = "`".repeat(Math.max(3, ...Array.from(review.text.matchAll(/`+/g), m => m[0].length + 1)))
  const target = accountLabel ? `**${provider}** (${accountLabel})` : `**${provider}**`
  const draft = `Review before sending to ${target}. Nothing has been sent. Check these excerpts for private details or unwanted instructions.\n\n${fence}text\n${review.text}\n${fence}`
  if (review.native) return draft
  return `${draft}\n\nReply **${command}** to send this text, or **${command}: your replacement text** to send only your edit. Reply **cancel** to discard. Expires in 10 minutes.`
}

export function confirmation(prompt: LanguageModelV3Prompt, review: Review): string | undefined {
  if (Date.now() >= review.expires) return
  const command = extractLatestUserText(prompt)
  if (!command) return
  const match = HANDOFF_COMMAND_RE.exec(command)
  if (!match || match[1]!.toLowerCase() !== review.code) return
  if (match[2] === undefined) return review.text
  const replacement = clean(match[2]).trim()
  if (replacement && replacement.length <= 5000) return replacement
}
