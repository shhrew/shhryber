import { z } from 'zod'

import { idSchema } from '#/lib/schemas/llm'

export const ASSET_TYPES = {
  url: 'URL',
  wildcard: 'Wildcard',
  ip: 'IP address',
  cidr: 'CIDR',
  other: 'Other',
} as const
export type AssetType = keyof typeof ASSET_TYPES

export const IMPORT_FORMATS = {
  hackerone: {
    label: 'HackerOne',
  },
} as const
export type ImportFormat = keyof typeof IMPORT_FORMATS
const formats = Object.keys(IMPORT_FORMATS) as [ImportFormat, ...ImportFormat[]]

export const MAX_IMPORT_BYTES = 8 * 1024 * 1024

export const programIdSchema = z.object({
  programId: z.number().int().positive(),
})

export const scopeItemSchema = z.object({
  asset: z
    .string()
    .trim()
    .min(1, 'Asset is required')
    .max(500, 'Asset must be at most 500 characters'),
  in_scope: z.boolean(),
  notes: z
    .string()
    .trim()
    .max(10_000, 'Notes must be at most 10000 characters'),
})
export type ScopeItemInput = z.output<typeof scopeItemSchema>

export const createScopeItemSchema = scopeItemSchema.extend(
  programIdSchema.shape,
)
export const updateScopeItemSchema = scopeItemSchema.extend(idSchema.shape)

export const deleteScopeItemsSchema = programIdSchema.extend({
  ids: z.array(z.number().int().positive()).min(1),
})

export const checkScopeSchema = programIdSchema.extend({
  assets: z.array(z.string()).min(1).max(100),
})

export const importScopeSchema = programIdSchema.extend({
  format: z.enum(formats),
  content: z.string().min(1, 'The file is empty').max(MAX_IMPORT_BYTES),
})
export type ImportScopeInput = z.output<typeof importScopeSchema>

export const scopeItemFormSchema = scopeItemSchema.extend({
  in_scope: z.enum(['true', 'false']).transform((v) => v === 'true'),
})
