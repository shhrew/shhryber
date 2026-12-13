import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import {
  createPlatform,
  createProgram,
  listPlatforms,
  listPrograms,
} from '#/lib/platforms'
import type { NameInput } from '#/lib/schemas/platforms'

export const platformsQuery = queryOptions({
  queryKey: ['platforms'],
  queryFn: () => listPlatforms(),
  staleTime: Number.POSITIVE_INFINITY,
})

export const programsQuery = (platformId: number) =>
  queryOptions({
    queryKey: ['platforms', platformId, 'programs'],
    queryFn: () => listPrograms({ data: { platformId } }),
    staleTime: Number.POSITIVE_INFINITY,
  })

export function useCreatePlatform() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: NameInput) => createPlatform({ data }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: platformsQuery.queryKey,
        exact: true,
      }),
  })
}

export function useCreateProgram(platformId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: NameInput) =>
      createProgram({ data: { ...data, platformId } }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: programsQuery(platformId).queryKey,
      }),
  })
}
