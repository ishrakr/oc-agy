import { Plugin } from "@opencode/plugin/effect"
import { Effect, Stream } from "effect"
import { isLegacyAcpModel, resolveAcpAuthConfig, type AcpDiscoveredModel } from "./acp-client.js"
import { STORAGE_PLUGIN_ID, oldProviderIDs } from "./account-ids.js"
import {
  MAIN_ACCOUNT_ID,
  MAIN_PROVIDER_ID,
  accountProviderID,
  hasSavedLogin,
  readRegistry,
  prepareAccountHome,
} from "./accounts.js"
import { AUTO_COMPACTION_SUMMARY, CompactionRequests } from "./compaction.js"
import { sanitizeForAcpModel, sanitizeForNonAcpModel } from "./history-sanitizer.js"
import { AcpRpc, isAcpSessionID } from "./rpc.js"
import { ACP_CONTEXT_WINDOW, ANTIGRAVITY_WARNING_METADATA_KEY, deleteSessionData, SessionBridgeManager } from "./session-bridge.js"

const SDK_PACKAGE = `aisdk:${MAIN_PROVIDER_ID}`

function buildModelEntries(
  models: readonly AcpDiscoveredModel[],
  bridgeGeneration: string,
  providerID: string,
): any[] {
  return models.map((m) => ({
    id: m.id,
    modelID: m.id,
    providerID,
    type: "chat",
    family: m.family ?? m.id,
    name: m.name,
    package: SDK_PACKAGE,
    // Per-bridge-generation marker. OpenCode caches LanguageModelV3 objects
    // keyed by {providerID, id, modelID, package, settings, headers, body,
    // limit} and never evicts on plugin reload, so a reloaded plugin would
    // otherwise keep resolving to the disposed bridge's stale LM. Bumping this
    // inert settings field forces a cache miss so turns resolve to the live
    // bridge. Ignored semantically (our sdk/language hooks override everything).
    settings: { antigravityBridgeGeneration: bridgeGeneration },
    capabilities: {
      tools: true,
      // PDFs are linked and text files embedded; agy declines audio.
      input: ["text", "image", "pdf"],
      output: ["text"],
    },
    variants: m.variants.map((v) => ({ id: v.id })),
    time: { released: 0 },
    cost: [],
    status: isLegacyAcpModel(m.id) ? "deprecated" : "active",
    enabled: true,
    limit: {
      context: ACP_CONTEXT_WINDOW,
      output: 65536,
    },
  }))
}

function requireAcpSessionID(sessionID: unknown): string {
  if (!isAcpSessionID(sessionID)) throw new Error("Invalid OpenCode session ID.")
  return sessionID
}

function summarizeTitleFromMessages(messages: readonly any[]): string | undefined {
  for (const msg of messages) {
    if (msg?.role !== "user" || !Array.isArray(msg.content)) continue
    const text = msg.content
      .filter((p: any) => p?.type === "text" && typeof p.text === "string")
      .map((p: any) => p.text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim()
    if (!text) continue
    return text.length > 60 ? `${text.slice(0, 57)}...` : text
  }
  return undefined
}

export default Plugin.define({
  id: STORAGE_PLUGIN_ID,
  effect: (ctx) =>
    Effect.gen(function* () {
      const bridgeGeneration = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
      // An invalid sign-in setting stops the plugin from loading instead of
      // silently using a different method.
      const { accounts, mainEnabled, retired } = yield* Effect.try(() => readRegistry())
      const accountIds = [MAIN_ACCOUNT_ID, ...accounts.map((a) => a.id), ...retired]
      const reloadProviders = () => {
        Effect.runFork(ctx.provider.reload().pipe(Effect.catch(() => Effect.void)))
      }
      // Your normal agy login, then one provider per extra account (as in
      // T3 Code). A session uses the account whose model it picked; nothing
      // switches accounts on its own. Accounts load when OpenCode starts.
      const bridges = new Map<string, SessionBridgeManager>()
      if (mainEnabled) {
        const auth = yield* Effect.try(() => resolveAcpAuthConfig(ctx.options))
        bridges.set(MAIN_PROVIDER_ID, new SessionBridgeManager(ctx, ctx.location.directory, {
          auth, accountIds, onCatalogChanged: reloadProviders,
        }))
      }
      for (const account of accounts) {
        let home: string
        try {
          home = prepareAccountHome(account.id)
          if (!hasSavedLogin(home)) continue
        } catch {
          continue
        }
        bridges.set(
          accountProviderID(account.id),
          new SessionBridgeManager(ctx, ctx.location.directory, {
            // Extra accounts always sign in with their own Google login.
            auth: { method: "oauth-personal" },
            accountIds,
            account: { id: account.id, name: account.name, home },
            onCatalogChanged: reloadProviders,
          }),
        )
      }
      const bridgeFor = (providerID: unknown): SessionBridgeManager | undefined =>
        typeof providerID === "string" ? bridges.get(providerID) : undefined
      const bridgeForRpc = (providerID: unknown = MAIN_PROVIDER_ID): SessionBridgeManager => {
        const target = bridgeFor(providerID)
        if (!target) throw new Error("Antigravity account is disabled, signed out or unavailable.")
        return target
      }
      const compactions = new CompactionRequests()

      yield* Effect.addFinalizer(() =>
        Effect.promise(() => Promise.all([...bridges.values()].map((b) => b.disposeAll()))),
      )

      // Each account lists only the models Google allows it, read from its
      // own agy; a stale or missing list is read again in the background.
      const staleBridges: SessionBridgeManager[] = []
      for (const b of bridges.values()) {
        const { stale } = yield* Effect.promise(() => b.loadCachedModels())
        if (stale) staleBridges.push(b)
      }

      yield* ctx.provider.transform((editor) => {
        for (const id of accountIds) {
          for (const providerID of [...oldProviderIDs(id), accountProviderID(id)]) {
            if (editor.get(providerID)) editor.remove(providerID)
          }
        }
        for (const [providerID, b] of bridges) {
          // An account whose models are not known yet (not signed in, or
          // still being read) stays out of the picker.
          if (b.getModels().length === 0) continue
          const name = b.account.home ? b.account.name : undefined
          editor.add({
            info: {
              id: providerID as any,
              name: name ? `Antigravity (${name})` : "Antigravity (ACP)",
              activation: "enabled",
              package: SDK_PACKAGE,
            } as any,
            models: buildModelEntries(b.getModels(), bridgeGeneration, providerID) as any,
          })
        }
      })

      for (const [providerID, b] of bridges) {
        // Both SDK and language hooks are required for the custom package.
        yield* ctx.aisdk.hook(
          "sdk",
          (input) =>
            Effect.sync(() => {
              input.sdk = {
                languageModel: (id: string) => b.createLanguageModel(id),
              }
            }),
          { providerID: providerID as any },
        )

        yield* ctx.aisdk.hook(
          "language",
          (input) =>
            Effect.sync(() => {
              const id = String(input.model.modelID ?? input.model.id)
              input.language = b.createLanguageModel(id)
            }),
          { providerID: providerID as any },
        )

        // Pass exact sessionID, request kind, and selected variant into LanguageModelV3.doStream via headers
        yield* ctx.session.hook(
          "model.request",
          (input) =>
            Effect.sync(() => {
              input.headers["x-opencode-session-id"] = input.sessionID
              input.headers["x-opencode-request-kind"] = input.kind
              input.headers["x-opencode-variant"] = input.model.variant ?? ""
            }),
          { providerID: providerID as any },
        )

        // Avoid burning an ACP session/turn just to auto-title new threads
        yield* ctx.session.hook(
          "title",
          (input) =>
            Effect.sync(() => {
              if (input.result) return
              const derived = summarizeTitleFromMessages(input.messages as any[])
              if (!derived) return
              input.result = derived
              b.noteAutoTitle(input.sessionID, derived)
            }),
          { providerID: providerID as any },
        )

        // Antigravity manages its own context. OpenCode's own compaction
        // would send a summarization prompt to agy as a user turn, so it is
        // never run. A compaction the user asked for (/compact) runs agy's
        // own /compact in the session's agy conversation instead; one
        // OpenCode starts on its own leaves agy alone.
        yield* ctx.session.hook(
          "compaction",
          (input) =>
            Effect.promise(async () => {
              if (input.result) return
              const reason = await compactions.take(input.sessionID)
              if (reason !== "manual") {
                input.result = { summary: AUTO_COMPACTION_SUMMARY }
                return
              }
              const { text } = await b.compactSession(input.sessionID, String(input.model.id))
              input.result = { summary: text }
            }),
          { providerID: providerID as any },
        )
      }

      // Retain only host tools supported by the bridge, subject to OpenCode's
      // agent permissions. Never manufacture a tool the host withheld.
      yield* ctx.session.hook("context", (input) =>
        Effect.sync(() => {
          const b = bridgeFor(input.model.providerID)
          if (b) {
            sanitizeForAcpModel(input.messages as any[], b.providerID)
            const question = input.tools.question
            const subagent = input.tools.subagent
            b.updateContextSnapshot(input.sessionID, {
              agent: input.agent,
              hasQuestionTool: question !== undefined,
              hasSubagentTool: subagent !== undefined,
            })
            input.system = []
            input.tools = question ? { question } : {}
            if (subagent) input.tools.subagent = subagent
          } else {
            sanitizeForNonAcpModel(input.messages as any[])
          }
        }),
      )

      // Compaction, generate and title requests are built without the
      // "context" hook, so other providers would get raw Antigravity tool
      // parts there and reject the whole request.
      const sanitizeAuxiliary = (input: { model: { providerID: unknown }; messages: unknown[] }) =>
        Effect.sync(() => {
          if (!bridgeFor(input.model.providerID)) sanitizeForNonAcpModel(input.messages as any[])
        })
      yield* ctx.session.hook("compaction", sanitizeAuxiliary)
      yield* ctx.session.hook("generate", sanitizeAuxiliary)
      yield* ctx.session.hook("title", sanitizeAuxiliary)

      // Show agy's warning on an approval that offers "Allow always".
      yield* ctx.permission.hook("evaluate", (event) =>
        Effect.sync(() => {
          const warning = event.metadata?.[ANTIGRAVITY_WARNING_METADATA_KEY]
          if (event.action.startsWith("antigravity.") && typeof warning === "string" && warning) {
            event.message = event.message ? `${event.message}\n\n${warning}` : warning
          }
        }),
      )

      yield* ctx.rpc.register(AcpRpc, {
        getState: (input) => {
          const { sessionID, providerID } = input as { sessionID: string; providerID?: string }
          return Effect.sync(() => bridgeForRpc(providerID).getState(requireAcpSessionID(sessionID)))
        },
        setMode: (input) => {
          const { sessionID, mode, providerID } = input as {
            sessionID: string
            providerID?: string
            mode: "auto" | "accept-edits" | "default" | "plan"
          }
          return Effect.promise(() => bridgeForRpc(providerID).setMode(requireAcpSessionID(sessionID), mode))
        },
        resetSession: (input) => {
          const { sessionID, providerID } = input as { sessionID: string; providerID?: string }
          return Effect.promise(() => bridgeForRpc(providerID).resetSession(requireAcpSessionID(sessionID)))
        },
        warmSession: (input) => {
          const { sessionID, providerID } = input as { sessionID?: string; providerID?: string }
          return Effect.promise(() => bridgeForRpc(providerID).warmSession(
            sessionID === undefined || sessionID === "" ? undefined : requireAcpSessionID(sessionID),
          ))
        },
        reloadModels: (input) =>
          Effect.gen(function* () {
            const { providerID } = (input ?? {}) as { providerID?: string }
            const target = bridgeForRpc(providerID)
            const { models } = yield* Effect.promise(() => target.refreshModels({ force: true }))
            yield* ctx.provider.reload()
            return { modelCount: models.length }
          }).pipe(Effect.orDie),
      })

      for (const b of staleBridges) {
        yield* Effect.forkScoped(
          Effect.promise(() => b.refreshModelsInBackground()).pipe(Effect.catch(() => Effect.void)),
        )
      }

      // Why a compaction runs: OpenCode says so only in this event.
      yield* Effect.forkScoped(
        ctx.event.subscribe({ types: ["session.compaction.started", "session.compaction.ended", "session.compaction.failed"] }).pipe(
          Stream.runForEach((evt: any) =>
            Effect.sync(() => {
              const sid = evt?.data?.sessionID
              if (typeof sid !== "string" || !sid) return
              if (evt.type === "session.compaction.started") compactions.note(sid, evt.data.reason)
              else compactions.end(sid)
            }),
          ),
          Effect.catch(() => Effect.void),
        ),
      )

      // Ensure Stop / Esc / failures / session deletion interrupt or dispose `agy acp` cleanly
      yield* Effect.forkScoped(
        ctx.event
          .subscribe({
            types: ["session.execution.interrupted", "session.execution.failed", "session.deleted"],
          })
          .pipe(
            Stream.runForEach((evt: any) => {
              const sid = evt?.data?.sessionID
              if (typeof sid !== "string" || sid.length === 0) return Effect.void
              if (evt.type === "session.deleted") {
                return Effect.promise(() => deleteSessionData(ctx, sid, accountIds, bridges))
                  .pipe(Effect.catchCause(() => Effect.logWarning("Could not clean up Antigravity session data")))
              }
              const owners = [...bridges.values()].filter((b) => b.hasSession(sid))
              if (owners.length === 0) return Effect.void
              return Effect.promise(async () => {
                for (const b of owners) {
                  await b.handleInterrupt(
                    sid,
                    evt.type === "session.execution.interrupted"
                      ? "Interrupted by user"
                      : "Session execution failed",
                  )
                }
              })
            }),
            Effect.catch(() => Effect.void),
          ),
      )

      yield* Effect.logInfo("Antigravity ACP plugin loaded", {
        directory: ctx.location.directory,
        accounts: bridges.size,
      })
    }).pipe(Effect.orDie),
})
