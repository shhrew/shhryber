import { z } from 'zod'

export const nameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(100, 'Name must be at most 100 characters'),
})

export const platformIdSchema = z.object({
  platformId: z.number().int().positive(),
})

export const createProgramSchema = nameSchema.extend(platformIdSchema.shape)

export type NameInput = z.output<typeof nameSchema>
