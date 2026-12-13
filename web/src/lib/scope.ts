import { createServerFn } from '@tanstack/react-start'

import { api } from '#/lib/api.server'
import { idSchema } from '#/lib/schemas/llm'
import {
  type AssetType,
  checkScopeSchema,
  createScopeItemSchema,
  deleteScopeItemsSchema,
  importScopeSchema,
  programIdSchema,
  updateScopeItemSchema,
} from '#/lib/schemas/scope'

export type ScopeItem = {
  id: number
  program_id: number
  asset: string
  asset_type: AssetType
  in_scope: boolean
  notes: string | null
  created_at: string
}

export type ImportResult = { created: number; updated: number }

export type ScopeStatus = 'in_scope' | 'out_of_scope' | 'unlisted'

export type AssetCheck = {
  asset: string
  asset_type: AssetType
  status: ScopeStatus
  matched_by: ScopeItem | null
}

export const listScope = createServerFn({ method: 'GET' })
  .validator(programIdSchema)
  .handler(({ data }) =>
    api<ScopeItem[]>(`/api/programs/${data.programId}/scope`),
  )

export const createScopeItem = createServerFn({ method: 'POST' })
  .validator(createScopeItemSchema)
  .handler(({ data: { programId, ...body } }) =>
    api<ScopeItem>(`/api/programs/${programId}/scope`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  )

export const updateScopeItem = createServerFn({ method: 'POST' })
  .validator(updateScopeItemSchema)
  .handler(({ data: { id, ...body } }) =>
    api<ScopeItem>(`/api/scope/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  )

export const deleteScopeItem = createServerFn({ method: 'POST' })
  .validator(idSchema)
  .handler(async ({ data }) => {
    await api(`/api/scope/${data.id}`, { method: 'DELETE' })
  })

export const deleteScopeItems = createServerFn({ method: 'POST' })
  .validator(deleteScopeItemsSchema)
  .handler(({ data: { programId, ids } }) =>
    api<{ deleted: number }>(`/api/programs/${programId}/scope/delete`, {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),
  )

export const checkScope = createServerFn({ method: 'POST' })
  .validator(checkScopeSchema)
  .handler(({ data: { programId, assets } }) =>
    api<AssetCheck[]>(`/api/programs/${programId}/scope/check`, {
      method: 'POST',
      body: JSON.stringify({ assets }),
    }),
  )

export const importScope = createServerFn({ method: 'POST' })
  .validator(importScopeSchema)
  .handler(({ data: { programId, ...body } }) =>
    api<ImportResult>(`/api/programs/${programId}/scope/import`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  )
