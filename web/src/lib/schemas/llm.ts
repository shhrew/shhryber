import { z } from 'zod'

import { nameSchema } from '#/lib/schemas/platforms'

// Must match the CHECK constraint on llm_models.effort.
export const EFFORTS = [
  'none',
  'minimal',
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
] as const
export type Effort = (typeof EFFORTS)[number]

// Must match the CHECK constraint on llm_providers.kind.
export const PROVIDER_KINDS = {
  openai_chat: { label: 'OpenAI (Chat Completions)', maxTemperature: 2 },
  openai_responses: { label: 'OpenAI (Responses)', maxTemperature: 2 },
  anthropic_messages: { label: 'Anthropic (Messages)', maxTemperature: 1 },
} as const
export type ProviderKind = keyof typeof PROVIDER_KINDS
const kinds = Object.keys(PROVIDER_KINDS) as [ProviderKind, ...ProviderKind[]]

export const providerSchema = nameSchema.extend({
  kind: z.enum(kinds),
  base_url: z
    .string()
    .trim()
    .pipe(z.url({ protocol: /^https?$/, error: 'Enter an http(s) URL' })),
  api_key: z.string().trim().max(4096, 'API key is too long'),
})
export type ProviderInput = z.output<typeof providerSchema>

export const idSchema = z.object({ id: z.number().int().positive() })

// A blank api_key keeps the saved key.
export const updateProviderSchema = providerSchema.extend(idSchema.shape)
export type UpdateProviderInput = z.output<typeof updateProviderSchema>

// null = use the provider's default
export const modelSettingsSchema = z.object({
  effort: z.enum(EFFORTS).nullable(),
  max_context: z.number().int().positive().nullable(),
  max_output_tokens: z.number().int().positive().nullable(),
  temperature: z.number().min(0).max(2).nullable(),
})
export type ModelSettings = z.output<typeof modelSettingsSchema>

export const updateModelSchema = modelSettingsSchema.extend(idSchema.shape)

const optionalInt = (label: string, max?: number | null) =>
  z
    .string()
    .trim()
    .refine(
      (v) => v === '' || /^[1-9]\d*$/.test(v),
      `${label} must be a positive whole number`,
    )
    .refine(
      (v) => v === '' || max == null || Number(v) <= max,
      `${label} cannot exceed the model's limit of ${max?.toLocaleString()}`,
    )
    .transform((v) => (v === '' ? null : Number(v)))

export const modelSettingsFormSchema = (limits: {
  maxContext: number | null
  maxOutput: number | null
  maxTemperature: number
}) =>
  z.object({
    effort: z
      .union([z.literal(''), z.enum(EFFORTS)])
      .transform((v) => v || null),
    max_context: optionalInt('Max context', limits.maxContext),
    max_output_tokens: optionalInt('Max output tokens', limits.maxOutput),
    temperature: z
      .string()
      .trim()
      .refine(
        (v) =>
          v === '' ||
          (/^\d*\.?\d+$/.test(v) && Number(v) <= limits.maxTemperature),
        `Temperature must be between 0 and ${limits.maxTemperature}`,
      )
      .transform((v) => (v === '' ? null : Number(v))),
  })
