import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import type { ImportScopeInput, ScopeItemInput } from '#/lib/schemas/scope'
import {
  createScopeItem,
  deleteScopeItem,
  deleteScopeItems,
  importScope,
  listScope,
  updateScopeItem,
} from '#/lib/scope'

export const scopeQuery = (programId: number) =>
  queryOptions({
    queryKey: ['programs', programId, 'scope'],
    queryFn: () => listScope({ data: { programId } }),
  })

function useScopeMutation<TInput, TResult>(
  programId: number,
  mutationFn: (input: TInput) => Promise<TResult>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: scopeQuery(programId).queryKey,
      }),
  })
}

export const useCreateScopeItem = (programId: number) =>
  useScopeMutation(programId, (data: ScopeItemInput) =>
    createScopeItem({ data: { ...data, programId } }),
  )

export const useUpdateScopeItem = (programId: number) =>
  useScopeMutation(programId, (data: ScopeItemInput & { id: number }) =>
    updateScopeItem({ data }),
  )

export const useDeleteScopeItem = (programId: number) =>
  useScopeMutation(programId, (id: number) => deleteScopeItem({ data: { id } }))

export const useDeleteScopeItems = (programId: number) =>
  useScopeMutation(programId, (ids: number[]) =>
    deleteScopeItems({ data: { programId, ids } }),
  )

export const useImportScope = (programId: number) =>
  useScopeMutation(programId, (data: Omit<ImportScopeInput, 'programId'>) =>
    importScope({ data: { ...data, programId } }),
  )
