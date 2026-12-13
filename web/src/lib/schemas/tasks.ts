import { z } from 'zod'

import { programIdSchema } from '#/lib/schemas/scope'

export const taskSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(100, 'Name must be at most 100 characters'),
  initial_assets: z
    .array(z.string())
    .min(1, 'Choose at least one asset')
    .max(50, 'Choose at most 50 assets'),
  objective: z
    .string()
    .trim()
    .min(1, 'Objective is required')
    .max(10_000, 'Objective must be at most 10000 characters'),
})
export type TaskInput = z.output<typeof taskSchema>

export const createTaskSchema = taskSchema.extend(programIdSchema.shape)
