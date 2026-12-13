import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'

import { errorMessage } from '#/lib/errors'
import type { LLMProvider } from '#/lib/llm'
import { useCreateProvider, useUpdateProvider } from '#/lib/queries/llm'
import {
  PROVIDER_KINDS,
  type ProviderInput,
  providerSchema,
} from '#/lib/schemas/llm'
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
import { NativeSelect } from '@/components/ui/native-select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

// `provider` undefined = create, otherwise edit.
export function ProviderSheet({
  open,
  provider,
  onOpenChange,
}: {
  open: boolean
  provider?: LLMProvider
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{provider ? 'Edit provider' : 'Add provider'}</SheetTitle>
          <SheetDescription>
            Models are fetched from the provider when you save.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-4">
          <ProviderForm
            key={provider?.id ?? 'new'}
            provider={provider}
            onDone={() => onOpenChange(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}

function ProviderForm({
  provider,
  onDone,
}: {
  provider?: LLMProvider
  onDone: () => void
}) {
  const createProvider = useCreateProvider()
  const updateProvider = useUpdateProvider()
  const defaultValues: ProviderInput = {
    name: provider?.name ?? '',
    kind: provider?.kind ?? 'openai_chat',
    base_url: provider?.base_url ?? '',
    api_key: '',
  }
  const form = useForm({
    resolver: zodResolver(providerSchema),
    defaultValues,
  })
  const { errors, isSubmitting } = form.formState

  const submit = form.handleSubmit(async (values: ProviderInput) => {
    try {
      if (provider) {
        await updateProvider.mutateAsync({ ...values, id: provider.id })
      } else {
        await createProvider.mutateAsync(values)
      }
      onDone()
    } catch (err) {
      form.setError('root', { message: errorMessage(err) })
    }
  })

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="provider-name">Name</FieldLabel>
          <Input
            id="provider-name"
            placeholder="e.g. OpenRouter"
            autoComplete="off"
            aria-invalid={!!errors.name}
            {...form.register('name')}
          />
          <FieldError errors={[errors.name]} />
        </Field>

        <Field>
          <FieldLabel htmlFor="provider-kind">API type</FieldLabel>
          <NativeSelect id="provider-kind" {...form.register('kind')}>
            {Object.entries(PROVIDER_KINDS).map(([kind, { label }]) => (
              <option key={kind} value={kind}>
                {label}
              </option>
            ))}
          </NativeSelect>
          <FieldDescription>
            The request format used to call the provider. Most OpenAI-compatible
            servers (OpenRouter, vLLM, LM Studio, Ollama) support Chat
            Completions.
          </FieldDescription>
        </Field>

        <Field data-invalid={!!errors.base_url}>
          <FieldLabel htmlFor="provider-url">Base URL</FieldLabel>
          <Input
            id="provider-url"
            type="url"
            placeholder="https://example.com/v1"
            autoComplete="off"
            aria-invalid={!!errors.base_url}
            {...form.register('base_url')}
          />
          <FieldDescription>The base URL of the provider.</FieldDescription>
          <FieldError errors={[errors.base_url]} />
        </Field>

        <Field data-invalid={!!errors.api_key}>
          <FieldLabel htmlFor="provider-key">API key</FieldLabel>
          <Input
            id="provider-key"
            type="password"
            autoComplete="off"
            placeholder={
              provider?.has_api_key
                ? 'Leave blank to keep the saved key'
                : 'Optional'
            }
            aria-invalid={!!errors.api_key}
            {...form.register('api_key')}
          />
          <FieldDescription>
            Stored encrypted and never shown again.
          </FieldDescription>
          <FieldError errors={[errors.api_key]} />
        </Field>

        {errors.root && (
          <Alert variant="destructive">
            <AlertDescription>{errors.root.message}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting
            ? 'Fetching models…'
            : provider
              ? 'Save changes'
              : 'Add provider'}
        </Button>
      </FieldGroup>
    </form>
  )
}
