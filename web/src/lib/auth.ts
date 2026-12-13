import { createServerFn } from '@tanstack/react-start'
import {
  deleteCookie,
  getCookie,
  getRequestProtocol,
  setCookie,
} from '@tanstack/react-start/server'

import { api, SESSION_COOKIE } from '#/lib/api.server'
import { loginSchema, setupSchema } from '#/lib/schemas/auth'

export type User = { id: number; username: string; created_at: string }

export const getSetupStatus = createServerFn({ method: 'GET' }).handler(() =>
  api<{ required: boolean }>('/api/auth/setup'),
)

export const setupAccount = createServerFn({ method: 'POST' })
  .validator(setupSchema)
  .handler(({ data }) =>
    api<User>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  )

export const login = createServerFn({ method: 'POST' })
  .validator(loginSchema)
  .handler(async ({ data }) => {
    const session = await api<{ token: string; expires_at: string }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(data) },
    )
    setCookie(SESSION_COOKIE, session.token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      expires: new Date(session.expires_at),
      secure: getRequestProtocol({ xForwardedProto: true }) === 'https',
    })
  })

export const logout = createServerFn({ method: 'POST' }).handler(async () => {
  if (getCookie(SESSION_COOKIE)) {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {})
  }
  deleteCookie(SESSION_COOKIE, { path: '/' })
})

export const getCurrentUser = createServerFn({ method: 'GET' }).handler(
  async (): Promise<User | null> => {
    const token = getCookie(SESSION_COOKIE)
    if (!token) return null
    try {
      return await api<User>('/api/auth/me')
    } catch (err) {
      if ((err as { status?: number }).status !== 401) throw err
      deleteCookie(SESSION_COOKIE, { path: '/' })
      return null
    }
  },
)
