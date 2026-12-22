// Provider IDs of the Antigravity accounts. No Node imports: browser bundles use it too.

/** The provider of your normal `agy` login in `~/.gemini`. */
export const MAIN_PROVIDER_ID = "oc-agy"
/** The provider prefix before 0.9.0. Older sessions and saved data still hold it. */
const OLD_PROVIDER_ID = "oc-agy-acp"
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
  if (accountId === MAIN_ACCOUNT_ID) return MAIN_PROVIDER_ID
  // "oc-agy-" + "acp" would read as the old main provider, so such an account keeps the old prefix.
  const base = /^acp(-|$)/.test(accountId) ? OLD_PROVIDER_ID : MAIN_PROVIDER_ID
  return `${base}-${accountId}`
}

/** The IDs this account's provider had in earlier versions. */
export function oldProviderIDs(accountId: string): string[] {
  return [OLD_PROVIDER_ID, STORAGE_PLUGIN_ID].map((base) => (accountId === MAIN_ACCOUNT_ID ? base : `${base}-${accountId}`))
}

/** The account a provider belongs to: "main", an account ID, or null for other providers. */
export function accountIdOfProvider(providerID: unknown): string | null {
  if (typeof providerID !== "string") return null
  // The old prefix starts with the current one, so it is matched first.
  for (const base of [OLD_PROVIDER_ID, MAIN_PROVIDER_ID, STORAGE_PLUGIN_ID]) {
    if (providerID === base) return MAIN_ACCOUNT_ID
    if (providerID.startsWith(`${base}-`)) {
      const id = providerID.slice(base.length + 1)
      return isExtraAccountId(id) ? id : null
    }
  }
  return null
}
