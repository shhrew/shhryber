import { noop, useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { SetupForm } from '#/components/SetupForm'
import { setupStatusQuery, useSetupAccount } from '#/lib/queries/auth'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export const Route = createFileRoute('/setup')({
  loader: ({ context }) =>
    context.queryClient.query(setupStatusQuery).catch(noop),
  component: Setup,
})

function Setup() {
  const status = useQuery(setupStatusQuery)
  const setupMutation = useSetupAccount()
  // Keep showing the form (and its success message) after this setup succeeds.
  const required = status.data?.required || setupMutation.isSuccess

  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Create the first account</CardTitle>
          <CardDescription>
            {status.isSuccess && !required
              ? 'Setup is already complete.'
              : 'Use the one-time setup token printed in the API logs at startup.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {status.isError ? (
            <Alert variant="destructive">
              <AlertDescription>{status.error.message}</AlertDescription>
            </Alert>
          ) : required ? (
            <SetupForm onSubmit={setupMutation.mutateAsync} />
          ) : (
            status.isSuccess && (
              <Button asChild className="w-full">
                <Link to="/">Sign in</Link>
              </Button>
            )
          )}
        </CardContent>
      </Card>
    </main>
  )
}
