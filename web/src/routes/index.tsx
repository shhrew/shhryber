import { noop, useQuery } from '@tanstack/react-query'
import {
  createFileRoute,
  Link,
  redirect,
  useNavigate,
} from '@tanstack/react-router'
import { LoginForm } from '#/components/LoginForm'
import {
  currentUserQuery,
  setupStatusQuery,
  useLogin,
} from '#/lib/queries/auth'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export const Route = createFileRoute('/')({
  beforeLoad: async ({ context }) => {
    if (
      await context.queryClient.query({
        ...currentUserQuery,
        staleTime: 'static',
      })
    ) {
      throw redirect({ to: '/dashboard' })
    }
  },
  // Prefetch rather than ensure: a failing setup check shouldn't hide the login form.
  loader: ({ context }) =>
    context.queryClient.query(setupStatusQuery).catch(noop),
  component: Login,
})

function Login() {
  const setupStatus = useQuery(setupStatusQuery)
  const loginMutation = useLogin()
  const navigate = useNavigate()

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Sign in to shhryber</CardTitle>
          <CardDescription>Enter your username and password.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm
            onSubmit={loginMutation.mutateAsync}
            onSuccess={() => navigate({ to: '/dashboard' })}
          />
        </CardContent>
      </Card>

      {setupStatus.data?.required && (
        <Card className="w-full max-w-sm" size="sm">
          <CardHeader>
            <CardTitle>First time here?</CardTitle>
            <CardDescription>
              No accounts exist yet. Create the first one with the setup token
              from the API logs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full">
              <Link to="/setup">Run first-time setup</Link>
            </Button>
          </CardContent>
        </Card>
      )}
      {setupStatus.isError && (
        <Alert variant="destructive" className="max-w-sm">
          <AlertDescription>{setupStatus.error.message}</AlertDescription>
        </Alert>
      )}
    </main>
  )
}
