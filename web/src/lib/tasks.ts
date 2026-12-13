import { createServerFn } from '@tanstack/react-start'

import { api } from '#/lib/api.server'
import { programIdSchema } from '#/lib/schemas/scope'
import { createTaskSchema } from '#/lib/schemas/tasks'

export type Task = {
  id: number
  program_id: number
  name: string
  objective: string
  initial_assets: string[]
  created_at: string
}

export const listTasks = createServerFn({ method: 'GET' })
  .validator(programIdSchema)
  .handler(({ data }) => api<Task[]>(`/api/programs/${data.programId}/tasks`))

export const createTask = createServerFn({ method: 'POST' })
  .validator(createTaskSchema)
  .handler(({ data: { programId, ...body } }) =>
    api<Task>(`/api/programs/${programId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  )
