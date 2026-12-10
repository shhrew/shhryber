import { createServerFn } from '@tanstack/react-start'

export type ApiHello = {
  message: string
  postgres: string
}

// Runs on the TanStack Start server, so it can reach the API over the
// internal Docker network (API_URL=http://api:8080).
export const getApiHello = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ApiHello | { error: string }> => {
    const baseUrl = process.env.API_URL ?? 'http://localhost:8080'
    try {
      const res = await fetch(`${baseUrl}/api/hello`)
      if (!res.ok) return { error: `API responded with ${res.status}` }
      return (await res.json()) as ApiHello
    } catch {
      return { error: `Could not reach API at ${baseUrl}` }
    }
  },
)
