import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { tokenStore } from './token-store'
import type { TokenPair } from './types'

const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

/** Used for every API call. Attaches the token and refreshes it on 401. */
export const api = axios.create({ baseURL })

/** Bare instance for /auth/refresh, so a failing refresh can't loop. */
const plain = axios.create({ baseURL })

api.interceptors.request.use((config) => {
  const token = tokenStore.getAccess()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// --- Refresh flow ------------------------------------------------------------

/** Set by AuthProvider: what to do when the session can't be recovered. */
let onSessionExpired: () => void = () => {}
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler
}

/**
 * Only one refresh at a time. If five requests fail with 401 together,
 * they all wait for the same refresh instead of each sending the (single
 * use) refresh token, which the server would treat as reuse.
 */
let refreshing: Promise<string> | null = null

export function refreshAccessToken(): Promise<string> {
  refreshing ??= (async () => {
    const refreshToken = tokenStore.getRefresh()
    if (!refreshToken) throw new Error('No refresh token')
    const { data } = await plain.post<TokenPair>('/auth/refresh', {
      refreshToken,
    })
    tokenStore.set(data)
    return data.accessToken
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean }

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined
    const isAuthCall = config?.url?.startsWith('/auth/login')

    if (error.response?.status !== 401 || !config || config._retried || isAuthCall) {
      throw error
    }

    config._retried = true
    try {
      const token = await refreshAccessToken()
      config.headers.Authorization = `Bearer ${token}`
      return api(config)
    } catch {
      tokenStore.clear()
      onSessionExpired()
      throw error
    }
  },
)
