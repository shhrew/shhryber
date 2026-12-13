import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'

import { errorMessage } from '#/lib/errors'
import { useCreateScopeItem, useUpdateScopeItem } from '#/lib/queries/scope'
import { scopeItemFormSchema } from '#/lib/schemas/scope'
import type { ScopeItem } from '#/lib/scope'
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
import { Textarea } from '@/components/ui/textarea'

export function ScopeItemSheet({
  open,
  programId,
  item,
  onOpenChange,
}: {
  open: boolean
  programId: number
  item?: ScopeItem
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{item ? 'Edit asset' : 'Add asset'}</SheetTitle>
          <SheetDescription>
            The asset type is detected from what you enter.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-4">
          <ScopeItemForm
            key={item?.id ?? 'new'}
            programId={programId}
            item={item}
            onDone={() => onOpenChange(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}

function ScopeItemForm({
  programId,
  item,
  onDone,
}: {
  programId: number
  item?: ScopeItem
  onDone: () => void
}) {
  const createItem = useCreateScopeItem(programId)
  const updateItem = useUpdateScopeItem(programId)
  const form = useForm({
    resolver: zodResolver(scopeItemFormSchema),
    defaultValues: {
      asset: item?.asset ?? '',
      in_scope: String(item?.in_scope ?? true) as 'true' | 'false',
      notes: item?.notes ?? '',
    },
  })
  const { errors, isSubmitting } = form.formState

  const submit = form.handleSubmit(async (values) => {
    try {
      if (item) {
        await updateItem.mutateAsync({ ...values, id: item.id })
      } else {
        await createItem.mutateAsync(values)
      }
      onDone()
    } catch (err) {
      form.setError('root', { message: errorMessage(err) })
    }
  })

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field data-invalid={!!errors.asset}>
          <FieldLabel htmlFor="scope-asset">Asset</FieldLabel>
          <Input
            id="scope-asset"
            placeholder="*.example.com"
            autoComplete="off"
            className="font-mono"
            aria-invalid={!!errors.asset}
            {...form.register('asset')}
          />
          <FieldDescription>
            A URL, host, wildcard, IP address or CIDR range.
          </FieldDescription>
          <FieldError errors={[errors.asset]} />
        </Field>

        <Field>
          <FieldLabel htmlFor="scope-status">Status</FieldLabel>
          <NativeSelect id="scope-status" {...form.register('in_scope')}>
            <option value="true">In scope</option>
            <option value="false">Out of scope</option>
          </NativeSelect>
          <FieldDescription>
            Out of scope assets are excluded even when an in scope wildcard or
            range covers them.
          </FieldDescription>
        </Field>

        <Field data-invalid={!!errors.notes}>
          <FieldLabel htmlFor="scope-notes">Notes</FieldLabel>
          <Textarea
            id="scope-notes"
            placeholder="Optional"
            className="max-h-80"
            aria-invalid={!!errors.notes}
            {...form.register('notes')}
          />
          <FieldError errors={[errors.notes]} />
        </Field>

        {errors.root && (
          <Alert variant="destructive">
            <AlertDescription>{errors.root.message}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {item ? 'Save changes' : 'Add asset'}
        </Button>
      </FieldGroup>
    </form>
  )
}
