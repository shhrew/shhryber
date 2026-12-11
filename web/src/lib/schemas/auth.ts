import { z } from 'zod'

export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters')
  .max(32, 'Username must be at most 32 characters')
  .regex(
    /^[a-zA-Z0-9._-]+$/,
    "Only letters, digits, '.', '_' and '-' are allowed",
  )

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  // bcrypt only uses the first 72 bytes, so the API rejects anything longer.
  .refine(
    (v) => new TextEncoder().encode(v).length <= 72,
    'Password must be at most 72 bytes',
  )

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
})

export const setupSchema = z.object({
  token: z.string().trim().min(1, 'Setup token is required'),
  username: usernameSchema,
  password: passwordSchema,
})

export const setupFormSchema = setupSchema
  .extend({ confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    message: 'Passwords do not match',
    path: ['confirm'],
  })

export type LoginInput = z.output<typeof loginSchema>
export type SetupInput = z.output<typeof setupSchema>
