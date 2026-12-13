import { createServerFn } from '@tanstack/react-start'

import { api } from '#/lib/api.server'
import {
  createProgramSchema,
  nameSchema,
  platformIdSchema,
} from '#/lib/schemas/platforms'

export type Platform = { id: number; name: string; created_at: string }
export type Program = Platform & { platform_id: number }

export const listPlatforms = createServerFn({ method: 'GET' }).handler(() =>
  api<Platform[]>('/api/platforms'),
)

export const createPlatform = createServerFn({ method: 'POST' })
  .validator(nameSchema)
  .handler(({ data }) =>
    api<Platform>('/api/platforms', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  )

export const listPrograms = createServerFn({ method: 'GET' })
  .validator(platformIdSchema)
  .handler(({ data }) =>
    api<Program[]>(`/api/platforms/${data.platformId}/programs`),
  )

export const createProgram = createServerFn({ method: 'POST' })
  .validator(createProgramSchema)
  .handler(({ data: { platformId, name } }) =>
    api<Program>(`/api/platforms/${platformId}/programs`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),
  )
