import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import type { TaskInput } from '#/lib/schemas/tasks'
import { createTask, listTasks } from '#/lib/tasks'

export const tasksQuery = (programId: number) =>
  queryOptions({
    queryKey: ['programs', programId, 'tasks'],
    queryFn: () => listTasks({ data: { programId } }),
  })

export function useCreateTask(programId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: TaskInput) =>
      createTask({ data: { ...data, programId } }),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: tasksQuery(programId).queryKey,
      }),
  })
}
