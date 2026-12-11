import { createServerFn } from '@tanstack/react-start'
import { api } from '#/lib/api.server'
import { errorMessage } from '#/lib/errors'

export type ApiHello = {
  message: string
  postgres: string
}

export const getApiHello = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ApiHello | { error: string }> => {
    try {
      return await api<ApiHello>('/api/hello')
    } catch (err) {
      return { error: errorMessage(err) }
    }
  },
)
