import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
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
    onSuccess: () =>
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

export const useUpdateModel = () =>
  useLLMMutation((data: ModelSettings & { id: number }) =>
    updateModel({ data }),
  )

export const useSetDefaultModel = () =>
  useLLMMutation((id: number) => setDefaultModel({ data: { id } }))
