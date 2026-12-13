import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'

import { errorMessage } from '#/lib/errors'
import { type NameInput, nameSchema } from '#/lib/schemas/platforms'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'

export function NameForm({
  label,
  placeholder,
  submitLabel,
  onSubmit,
}: {
  label: string
  placeholder: string
  submitLabel: string
  onSubmit: (input: NameInput) => Promise<unknown>
}) {
  const form = useForm({
    resolver: zodResolver(nameSchema),
    defaultValues: { name: '' },
  })
  const { errors, isSubmitting } = form.formState

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(values)
    } catch (err) {
      form.setError('root', { message: errorMessage(err) })
    }
  })

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="entity-name">{label}</FieldLabel>
          <Input
            id="entity-name"
            placeholder={placeholder}
            autoComplete="off"
            aria-invalid={!!errors.name}
            {...form.register('name')}
          />
          <FieldError errors={[errors.name]} />
        </Field>

        {errors.root && (
          <Alert variant="destructive">
            <AlertDescription>{errors.root.message}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {submitLabel}
        </Button>
      </FieldGroup>
    </form>
  )
}
