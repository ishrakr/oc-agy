import { randomBytes } from "node:crypto"
import type { LanguageModelV3Prompt } from "@ai-sdk/provider"
import { isLocalStatusMessage, latestUserTurn } from "./history-sanitizer.js"
import { isCompactionText } from "./rewind-guard.js"
import type { OpenCodeQuestion } from "./question-bridge.js"

export interface Review {
  code: string
  text: string
  request: string
  native?: { id: string; question: OpenCodeQuestion; editing: boolean; model: string }
  expires: number
}

// Local excerpts only. Never run another model or include tool results,
// reasoning, attachments, system prompts or compaction checkpoints.
export function draftReview(prompt: LanguageModelV3Prompt): Review | undefined {
  const parts = latestUserTurn(prompt)
  if (!parts || parts.some(p => p.type !== "text")) return
  const request = parts.map(p => p.type === "text" ? p.text : "").join("\n").trim()
  if (!request || request.length > 4000 || /^handoff\b/i.test(request)) return
  const previous = prompt.slice(0, prompt.findLastIndex(m => m.role === "user"))
  const excerpt = (role: "user" | "assistant") => {
    for (let i = previous.length - 1; i >= 0; i--) {
      const m = previous[i]!
      if (m.role !== role || isLocalStatusMessage(m)) continue
      const text = m.content.flatMap(p => p.type === "text" && !isCompactionText(p.text) ? [p.text] : []).join(" ").trim()
      if (!text || /^(?:handoff\b|cancel$|Review before sending to |The server restarted|\[Prior assistant step\])/i.test(text)) continue
      return text.length > 450 ? text.slice(0, 449) + "…" : text
    }
  }
  const goal = excerpt("user"), progress = excerpt("assistant")
  const text = [goal && `Prior request: ${goal}`, progress && `Prior reply (context only): ${progress}`, `Next request: ${request}`].filter(Boolean).join("\n\n")
  return { code: randomBytes(6).toString("hex"), text: clean(text), request: clean(request), expires: Date.now() + 600_000 }
}

const clean = (text: string) => text.replace(/[\p{Cc}\p{Cf}]/gu, c => c === "\n" ? c : " ")
export const SEND = "Continue with summary", EDIT = "Edit summary", SKIP = "Continue without summary", CANCEL = "Cancel"

export function askReview(review: Review, provider: string, model: string, editing = false) {
  const question: OpenCodeQuestion = {
    header: editing ? "Edit summary" : "Handoff",
    question: editing ? "Type a replacement summary. Your original request will stay. You can review both before sending." :
      `What should be sent to ${provider} (${model})?`,
    options: editing ? [{ label: CANCEL, description: "Discard this handoff." }] : [
      { label: SEND, description: "Send the displayed note and your request." },
      { label: EDIT, description: "Replace the note and review it again." },
      { label: SKIP, description: "Send only your new request. This account keeps its own history." },
      { label: CANCEL, description: "Send nothing." },
    ],
  }
  return review.native = { id: `handoff_${randomBytes(16).toString("hex")}`, question, editing, model }
}

export function editReview(review: Review, text: string): boolean {
  const note = clean(text).trim()
  if (!note || note.length > 4000) return false
  review.text = `Summary: ${note}\n\nNext request: ${review.request}`
  return true
}

export function preview(provider: string, review: Review): string {
  const command = `handoff ${review.code}`
  const fence = "`".repeat(Math.max(3, ...Array.from(review.text.matchAll(/`+/g), m => m[0].length + 1)))
  const draft = `Review before sending to **${provider}**. Nothing has been sent. Check these excerpts for private details or unwanted instructions.\n\n${fence}text\n${review.text}\n${fence}`
  if (review.native) return draft
  return `${draft}\n\nReply **${command}** to send this text, or **${command}: your replacement text** to send only your edit. Reply **cancel** to discard. Expires in 10 minutes.`
}

export function confirmation(prompt: LanguageModelV3Prompt, review: Review): string | undefined {
  const last = prompt.findLast(m => m.role !== "system")
  if (Date.now() >= review.expires || last?.role !== "user" || last.content.length !== 1) return
  const part = last.content[0]
  if (part?.type !== "text") return
  const command = part.text.trim(), prefix = `handoff ${review.code}`
  if (command === prefix) return review.text
  if (command.startsWith(prefix + ":")) {
    const replacement = command.slice(prefix.length + 1).trim()
    if (replacement && replacement.length <= 5000) return replacement
  }
}
