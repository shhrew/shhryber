import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import type { User } from '#/lib/auth'
import { errorMessage } from '#/lib/errors'
import { type SetupInput, setupFormSchema } from '#/lib/schemas/auth'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'

export function SetupForm({
  onSubmit,
}: {
  onSubmit: (input: SetupInput) => Promise<Pick<User, 'username'>>
}) {
  const [created, setCreated] = useState<string>()
  const form = useForm({
    resolver: zodResolver(setupFormSchema),
    defaultValues: { token: '', username: '', password: '', confirm: '' },
  })
  const { errors, isSubmitting } = form.formState

  const submit = form.handleSubmit(async ({ token, username, password }) => {
    try {
      const user = await onSubmit({ token, username, password })
      setCreated(user.username)
    } catch (err) {
      form.setError('root', { message: errorMessage(err) })
    }
  })

  if (created) {
    return (
      <div className="grid gap-4">
        <Alert role="status">
          <AlertDescription>
            <p>
              Account <strong>{created}</strong> created.
            </p>
          </AlertDescription>
        </Alert>
        <Button asChild className="w-full">
          <a href="/">Sign in</a>
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field data-invalid={!!errors.token}>
          <FieldLabel htmlFor="setup-token">Setup token</FieldLabel>
          <Input
            id="setup-token"
            autoComplete="one-time-code"
            aria-invalid={!!errors.token}
            aria-describedby="setup-token-help"
            className="font-mono"
            {...form.register('token')}
          />
          <FieldDescription id="setup-token-help">
            Printed in the API logs at startup (
            <code>docker compose logs api | grep setup_token</code>).
          </FieldDescription>
          <FieldError errors={[errors.token]} />
        </Field>
        <Field data-invalid={!!errors.username}>
          <FieldLabel htmlFor="setup-username">Username</FieldLabel>
          <Input
            id="setup-username"
            autoComplete="username"
            aria-invalid={!!errors.username}
            {...form.register('username')}
          />
          <FieldError errors={[errors.username]} />
        </Field>
        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="setup-password">Password</FieldLabel>
          <Input
            id="setup-password"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...form.register('password')}
          />
          <FieldError errors={[errors.password]} />
        </Field>
        <Field data-invalid={!!errors.confirm}>
          <FieldLabel htmlFor="setup-confirm">Confirm password</FieldLabel>
          <Input
            id="setup-confirm"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.confirm}
            {...form.register('confirm')}
          />
          <FieldError errors={[errors.confirm]} />
        </Field>

        {errors.root && (
          <Alert variant="destructive">
            <AlertDescription>{errors.root.message}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </Button>
      </FieldGroup>
    </form>
  )
}
