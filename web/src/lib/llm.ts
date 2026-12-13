import { createServerFn } from '@tanstack/react-start'

import { api } from '#/lib/api.server'
import {
  type Effort,
  idSchema,
  type ProviderKind,
  providerSchema,
  updateModelSchema,
  updateProviderSchema,
} from '#/lib/schemas/llm'

export type LLMModel = {
  id: number
  provider_id: number
  model: string
  display_name: string | null
  available: boolean
  is_default: boolean
  // null = provider doesn't report levels; [] = model has no effort control
  supported_efforts: Effort[] | null
  reported_max_context: number | null
  reported_max_output: number | null
  effort: Effort | null
  max_context: number | null
  max_output_tokens: number | null
  temperature: number | null
}

export type LLMProvider = {
  id: number
  name: string
  kind: ProviderKind
  base_url: string
  has_api_key: boolean
  last_error: string | null
  created_at: string
  models: LLMModel[]
}

export const listProviders = createServerFn({ method: 'GET' }).handler(() =>
  api<LLMProvider[]>('/api/llm/providers'),
)

export const createProvider = createServerFn({ method: 'POST' })
  .validator(providerSchema)
  .handler(({ data }) =>
    api<LLMProvider>('/api/llm/providers', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  )

export const updateProvider = createServerFn({ method: 'POST' })
  .validator(updateProviderSchema)
  .handler(({ data: { id, ...body } }) =>
    api<LLMProvider>(`/api/llm/providers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  )

export const deleteProvider = createServerFn({ method: 'POST' })
  .validator(idSchema)
  .handler(async ({ data }) => {
    await api(`/api/llm/providers/${data.id}`, { method: 'DELETE' })
  })

export const refreshProvider = createServerFn({ method: 'POST' })
  .validator(idSchema)
  .handler(({ data }) =>
    api<LLMProvider>(`/api/llm/providers/${data.id}/refresh`, {
      method: 'POST',
    }),
  )

export const updateModel = createServerFn({ method: 'POST' })
  .validator(updateModelSchema)
  .handler(({ data: { id, ...body } }) =>
    api<LLMModel>(`/api/llm/models/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  )

export const setDefaultModel = createServerFn({ method: 'POST' })
  .validator(idSchema)
  .handler(async ({ data }) => {
    await api(`/api/llm/models/${data.id}/default`, { method: 'PUT' })
  })
