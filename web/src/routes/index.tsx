import { noop, useQuery } from '@tanstack/react-query'
import {
  createFileRoute,
  Link,
  redirect,
  useNavigate,
} from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'

import { AuthShell } from '#/components/AuthShell'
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
    <AuthShell>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Welcome back</CardTitle>
          <CardDescription>Sign in to continue.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm
            onSubmit={loginMutation.mutateAsync}
            onSuccess={() => navigate({ to: '/dashboard' })}
          />
        </CardContent>
      </Card>

      {setupStatus.data?.required && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-dashed p-4">
          <div>
            <p className="font-medium text-sm">First time here?</p>
            <p className="text-muted-foreground text-sm">
              No accounts exist yet.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/setup">
              Run setup
              <ArrowRight />
            </Link>
          </Button>
        </div>
      )}
      {setupStatus.isError && (
        <Alert variant="destructive">
          <AlertDescription>{setupStatus.error.message}</AlertDescription>
        </Alert>
      )}
    </AuthShell>
  )
}
