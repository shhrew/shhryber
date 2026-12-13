import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'

import { errorMessage } from '#/lib/errors'
import type { LLMModel, LLMProvider } from '#/lib/llm'
import { useUpdateModel } from '#/lib/queries/llm'
import {
  EFFORTS,
  type Effort,
  modelSettingsFormSchema,
  PROVIDER_KINDS,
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

export function ModelSettingsSheet({
  open,
  model,
  provider,
  onOpenChange,
}: {
  open: boolean
  model?: LLMModel
  provider?: LLMProvider
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="break-all">
            {model?.display_name ?? model?.model}
          </SheetTitle>
          <SheetDescription>
            Leave a field empty to use the provider's default.
          </SheetDescription>
        </SheetHeader>
        {model && provider && (
          <div className="px-4 pb-4">
            <ModelSettingsForm
              key={model.id}
              model={model}
              provider={provider}
              onDone={() => onOpenChange(false)}
            />
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

const str = (v: number | null) => (v === null ? '' : String(v))
const tokens = (v: number) => `${v.toLocaleString()} tokens`

function ModelSettingsForm({
  model,
  provider,
  onDone,
}: {
  model: LLMModel
  provider: LLMProvider
  onDone: () => void
}) {
  const updateModel = useUpdateModel()
  const { maxTemperature } = PROVIDER_KINDS[provider.kind]
  const form = useForm({
    resolver: zodResolver(
      modelSettingsFormSchema({
        maxContext: model.reported_max_context,
        maxOutput: model.reported_max_output,
        maxTemperature,
      }),
    ),
    defaultValues: {
      effort: model.effort ?? ('' as Effort | ''),
      max_context: str(model.max_context),
      max_output_tokens: str(model.max_output_tokens),
      temperature: str(model.temperature),
    },
  })
  const { errors, isSubmitting } = form.formState

  const submit = form.handleSubmit(async (values) => {
    try {
      await updateModel.mutateAsync({ ...values, id: model.id })
      onDone()
    } catch (err) {
      form.setError('root', { message: errorMessage(err) })
    }
  })

  const efforts = model.supported_efforts ?? EFFORTS
  const noEffort = model.supported_efforts?.length === 0

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field data-invalid={!!errors.effort}>
          <FieldLabel htmlFor="model-effort">Effort level</FieldLabel>
          <NativeSelect
            id="model-effort"
            disabled={noEffort}
            aria-invalid={!!errors.effort}
            {...form.register('effort')}
          >
            <option value="">Provider default</option>
            {efforts.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </NativeSelect>
          <FieldDescription>
            {noEffort
              ? "This model doesn't support effort levels."
              : model.supported_efforts
                ? 'Levels this model supports, as reported by the provider.'
                : "The provider doesn't report supported levels, so all known levels are listed. Check the model's documentation."}
          </FieldDescription>
          <FieldError errors={[errors.effort]} />
        </Field>

        <Field data-invalid={!!errors.max_context}>
          <FieldLabel htmlFor="model-context">Max context</FieldLabel>
          <Input
            id="model-context"
            inputMode="numeric"
            autoComplete="off"
            placeholder={str(model.reported_max_context) || 'Provider default'}
            aria-invalid={!!errors.max_context}
            {...form.register('max_context')}
          />
          {model.reported_max_context !== null && (
            <FieldDescription>
              Model limit: {tokens(model.reported_max_context)}
            </FieldDescription>
          )}
          <FieldError errors={[errors.max_context]} />
        </Field>

        <Field data-invalid={!!errors.max_output_tokens}>
          <FieldLabel htmlFor="model-output">Max output tokens</FieldLabel>
          <Input
            id="model-output"
            inputMode="numeric"
            autoComplete="off"
            placeholder={str(model.reported_max_output) || 'Provider default'}
            aria-invalid={!!errors.max_output_tokens}
            {...form.register('max_output_tokens')}
          />
          {model.reported_max_output !== null && (
            <FieldDescription>
              Model limit: {tokens(model.reported_max_output)}
            </FieldDescription>
          )}
          <FieldError errors={[errors.max_output_tokens]} />
        </Field>

        <Field data-invalid={!!errors.temperature}>
          <FieldLabel htmlFor="model-temperature">Temperature</FieldLabel>
          <Input
            id="model-temperature"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Provider default"
            aria-invalid={!!errors.temperature}
            {...form.register('temperature')}
          />
          <FieldDescription>
            Between 0 and {maxTemperature}. Some reasoning models ignore it.
          </FieldDescription>
          <FieldError errors={[errors.temperature]} />
        </Field>

        {errors.root && (
          <Alert variant="destructive">
            <AlertDescription>{errors.root.message}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          Save settings
        </Button>
      </FieldGroup>
    </form>
  )
}
