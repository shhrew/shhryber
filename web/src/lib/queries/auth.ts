import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import {
  getCurrentUser,
  getSetupStatus,
  login,
  logout,
  setupAccount,
} from '#/lib/auth'
import type { LoginInput, SetupInput } from '#/lib/schemas/auth'

const authKey = ['auth'] as const

export const currentUserQuery = queryOptions({
  queryKey: [...authKey, 'me'],
  queryFn: () => getCurrentUser(),
})

export const setupStatusQuery = queryOptions({
  queryKey: [...authKey, 'setup'],
  queryFn: () => getSetupStatus(),
})

// Guards cache the user with staleTime 'static', so drop it when the session changes.
function useAuthMutation<TInput, TResult>(
  mutationFn: (input: TInput) => Promise<TResult>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.removeQueries({ queryKey: authKey }),
  })
}

export const useLogin = () =>
  useAuthMutation((data: LoginInput) => login({ data }))

export const useSetupAccount = () =>
  useAuthMutation((data: SetupInput) => setupAccount({ data }))

export const useLogout = () => useAuthMutation(() => logout())
