import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { ApiStatus } from '#/components/ApiStatus'
import { currentUserQuery, useLogout } from '#/lib/queries/auth'
import { apiHelloQuery } from '#/lib/queries/health'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export const Route = createFileRoute('/dashboard')({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.query({
      ...currentUserQuery,
      staleTime: 'static',
    })
    if (!user) throw redirect({ to: '/' })
    return { user }
  },
  loader: ({ context }) =>
    context.queryClient.query({ ...apiHelloQuery, staleTime: 'static' }),
  component: Dashboard,
})

function Dashboard() {
  const { user } = Route.useRouteContext()
  const { data } = useSuspenseQuery(apiHelloQuery)
  const logoutMutation = useLogout()
  const navigate = useNavigate()

  async function signOut() {
    await logoutMutation.mutateAsync(undefined)
    navigate({ to: '/' })
  }

  return (
    <div className="min-h-svh">
      <header className="flex items-center justify-between border-b px-6 py-3">
        <span className="font-semibold">shhryber</span>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">
            Signed in as{' '}
            <strong className="text-foreground">{user.username}</strong>
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={signOut}
            disabled={logoutMutation.isPending}
          >
            Sign out
          </Button>
        </div>
      </header>
      <main className="p-6">
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>API status</CardTitle>
            <CardDescription>Live response from the Go API.</CardDescription>
          </CardHeader>
          <CardContent>
            <ApiStatus data={data} />
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
