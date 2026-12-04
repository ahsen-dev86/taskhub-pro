/**
 * Where the tokens live:
 * - access token: in memory only (gone on reload, never readable from storage)
 * - refresh token: localStorage, so a reload can silently sign back in
 *
 * The refresh token is single use (the server rotates it and detects reuse),
 * which limits the damage if it ever leaks. It is read from localStorage at
 * the moment of use, so another tab's newer token is always picked up.
 */
const REFRESH_KEY = 'taskhub.refreshToken'

let accessToken: string | null = null

export const tokenStore = {
  getAccess: () => accessToken,
  getRefresh: () => localStorage.getItem(REFRESH_KEY),

  set(tokens: { accessToken: string; refreshToken: string }) {
    accessToken = tokens.accessToken
    localStorage.setItem(REFRESH_KEY, tokens.refreshToken)
  },

  clear() {
    accessToken = null
    localStorage.removeItem(REFRESH_KEY)
  },
}
