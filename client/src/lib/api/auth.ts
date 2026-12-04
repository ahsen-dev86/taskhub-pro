import { api } from './client'
import { tokenStore } from './token-store'
import type { LoginResponse, User } from './types'

export async function login(email: string, password: string): Promise<User> {
  const { data } = await api.post<LoginResponse>('/auth/login', { email, password })
  tokenStore.set(data)
  return data.user
}

export async function fetchMe(): Promise<User> {
  const { data } = await api.get<User>('/auth/me')
  return data
}

/** Revokes the refresh token on the server; local tokens are cleared either way. */
export async function logout(): Promise<void> {
  const refreshToken = tokenStore.getRefresh()
  tokenStore.clear()
  if (refreshToken) {
    await api.post('/auth/logout', { refreshToken }).catch(() => undefined)
  }
}
