import { getCookie } from '@tanstack/react-start/server'

export const SESSION_COOKIE = 'session'

const apiUrl = () => process.env.API_URL ?? 'http://localhost:8080'

export async function api<T>(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers)
  if (init?.body) headers.set('Content-Type', 'application/json')
  const token = getCookie(SESSION_COOKIE)
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let res: Response
  try {
    res = await fetch(`${apiUrl()}${path}`, { ...init, headers })
  } catch {
    throw new Error('Could not reach the API')
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw Object.assign(
      new Error(body.error ?? `API responded with ${res.status}`),
      { status: res.status },
    )
  }
  return body as T
}
