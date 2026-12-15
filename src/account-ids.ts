// Provider IDs of the Antigravity accounts. No Node imports: browser bundles use it too.

/** The provider of your normal `agy` login in `~/.gemini`. */
export const MAIN_PROVIDER_ID = "oc-agy-acp"
export const MAIN_ACCOUNT_ID = "main"
/** The server plugin ID doubles as the namespace for existing OpenCode storage. */
export const STORAGE_PLUGIN_ID = "antigravity-acp"

export function isExtraAccountId(id: unknown): id is string {
  return typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,31}$/.test(id) && id !== MAIN_ACCOUNT_ID
}

/** True for the main provider and every account's provider. */
export function isAntigravityProvider(providerID: unknown): providerID is string {
  return accountIdOfProvider(providerID) !== null
}

export function accountProviderID(accountId: string): string {
  return accountId === MAIN_ACCOUNT_ID ? MAIN_PROVIDER_ID : `${MAIN_PROVIDER_ID}-${accountId}`
}

/** The account a provider belongs to: "main", an account ID, or null for other providers. */
export function accountIdOfProvider(providerID: unknown): string | null {
  if (typeof providerID !== "string") return null
  for (const base of [MAIN_PROVIDER_ID, STORAGE_PLUGIN_ID]) {
    if (providerID === base) return MAIN_ACCOUNT_ID
    if (providerID.startsWith(`${base}-`)) {
      const id = providerID.slice(base.length + 1)
      return isExtraAccountId(id) ? id : null
    }
  }
  return null
}
