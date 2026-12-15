/**
 * Tells a compaction the user asked for apart from one OpenCode started on
 * its own. OpenCode's compaction hook doesn't say why it runs, but OpenCode
 * publishes `session.compaction.started` with the reason just before it runs
 * the hook (background precomputes publish nothing). Only a compaction the
 * user asked for is passed on to agy: the plugin never prompts agy on its own.
 */

export type CompactionReason = "manual" | "auto"

/**
 * How long a started event stays usable for the hook that follows it. Short,
 * so an event whose compaction never ran the hook (OpenCode applied a summary
 * it had written ahead) can't be taken by a later background summary.
 */
const EVENT_TTL_MS = 10_000

export class CompactionRequests {
  private readonly seen = new Map<string, { readonly reason: CompactionReason; readonly at: number }>()
  private readonly waiters = new Map<string, Set<(reason?: CompactionReason) => void>>()

  constructor(private readonly now: () => number = Date.now) {}

  /** Records a `session.compaction.started` event. */
  note(sessionID: string, reason: unknown): void {
    if (reason !== "manual" && reason !== "auto") return
    // Events arrive for every session, most never asked about: keep the map small.
    const now = this.now()
    for (const [id, entry] of this.seen) if (now - entry.at > EVENT_TTL_MS) this.seen.delete(id)
    const waiting = this.waiters.get(sessionID)
    if (waiting && waiting.size > 0) {
      // The hook carries no operation ID. Never guess which concurrent
      // request was manual, and never authorize two prompts with one event.
      const single = waiting.size === 1
      for (const resolve of waiting) resolve(single ? reason : undefined)
      return
    }
    this.seen.set(sessionID, { reason, at: now })
  }

  end(sessionID: string): void {
    this.seen.delete(sessionID)
    for (const resolve of this.waiters.get(sessionID) ?? []) resolve()
  }

  /**
   * The reason of the compaction now running in `sessionID`, waiting up to
   * `waitMs` for its event. `undefined` when none arrives, as for a
   * background precompute; callers treat that like "auto".
   */
  take(sessionID: string, waitMs = 1_500): Promise<CompactionReason | undefined> {
    const hit = this.seen.get(sessionID)
    this.seen.delete(sessionID)
    if (hit && this.now() - hit.at <= EVENT_TTL_MS) return Promise.resolve(hit.reason)
    return new Promise((resolve) => {
      const waiting = this.waiters.get(sessionID) ?? new Set()
      this.waiters.set(sessionID, waiting)
      const done = (reason: CompactionReason | undefined) => {
        clearTimeout(timer)
        waiting.delete(done)
        if (waiting.size === 0 && this.waiters.get(sessionID) === waiting) this.waiters.delete(sessionID)
        resolve(reason)
      }
      const timer = setTimeout(() => done(undefined), waitMs)
      waiting.add(done)
    })
  }
}

/** The checkpoint OpenCode keeps when it compacts on its own. */
export const AUTO_COMPACTION_SUMMARY =
  "Antigravity keeps and compacts its own conversation, so OpenCode's history was not summarized. Run /compact to have Antigravity compact its conversation now."
