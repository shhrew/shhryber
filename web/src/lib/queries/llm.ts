import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import { errorMessage } from '#/lib/errors'
import {
  createProvider,
  deleteProvider,
  listProviders,
  refreshProvider,
  setDefaultModel,
  updateModel,
  updateProvider,
} from '#/lib/llm'
import type {
  ModelSettings,
  ProviderInput,
  UpdateProviderInput,
} from '#/lib/schemas/llm'

export const llmProvidersQuery = queryOptions({
  queryKey: ['llm', 'providers'],
  queryFn: () => listProviders(),
})

function useLLMMutation<TInput, TResult>(
  mutationFn: (input: TInput) => Promise<TResult>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: llmProvidersQuery.queryKey }),
  })
}

export const useCreateProvider = () =>
  useLLMMutation((data: ProviderInput) => createProvider({ data }))

export const useUpdateProvider = () =>
  useLLMMutation((data: UpdateProviderInput) => updateProvider({ data }))

export const useDeleteProvider = () =>
  useLLMMutation((id: number) => deleteProvider({ data: { id } }))

export const useRefreshProvider = () =>
  useLLMMutation((id: number) => refreshProvider({ data: { id } }))

export const useRefreshAllProviders = () =>
  useLLMMutation(async (providers: { id: number; name: string }[]) => {
    const results = await Promise.allSettled(
      providers.map((p) => refreshProvider({ data: { id: p.id } })),
    )
    const failed = providers.flatMap((p, i) => {
      const r = results[i]
      return r.status === 'rejected'
        ? [`${p.name}: ${errorMessage(r.reason)}`]
        : []
    })
    if (failed.length > 0) throw new Error(failed.join('\n'))
  })

export const useUpdateModel = () =>
  useLLMMutation((data: ModelSettings & { id: number }) =>
    updateModel({ data }),
  )

export const useSetDefaultModel = () =>
  useLLMMutation((id: number) => setDefaultModel({ data: { id } }))
