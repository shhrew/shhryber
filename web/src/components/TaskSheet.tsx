import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'

import { AssetPicker } from '#/components/AssetPicker'
import { errorMessage } from '#/lib/errors'
import { useCreateTask } from '#/lib/queries/tasks'
import { taskSchema } from '#/lib/schemas/tasks'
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'

export function TaskSheet({
  open,
  programId,
  onOpenChange,
}: {
  open: boolean
  programId: number
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>New task</SheetTitle>
          <SheetDescription>
            Outlines a new engagement objective.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-4">
          {open && (
            <TaskForm
              programId={programId}
              onDone={() => onOpenChange(false)}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function TaskForm({
  programId,
  onDone,
}: {
  programId: number
  onDone: () => void
}) {
  const createTask = useCreateTask(programId)
  const form = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: { name: '', initial_assets: [], objective: '' },
  })
  const { errors, isSubmitting } = form.formState

  const submit = form.handleSubmit(async (values) => {
    try {
      await createTask.mutateAsync(values)
      onDone()
    } catch (err) {
      form.setError('root', { message: errorMessage(err) })
    }
  })

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="task-name">Name</FieldLabel>
          <Input
            id="task-name"
            placeholder="Enter a task name"
            autoComplete="off"
            aria-invalid={!!errors.name}
            {...form.register('name')}
          />
          <FieldError errors={[errors.name]} />
        </Field>

        <Field data-invalid={!!errors.initial_assets}>
          <FieldLabel htmlFor="task-assets">Initial assets</FieldLabel>
          <Controller
            control={form.control}
            name="initial_assets"
            render={({ field }) => (
              <AssetPicker
                id="task-assets"
                programId={programId}
                value={field.value}
                onChange={field.onChange}
                invalid={!!errors.initial_assets}
              />
            )}
          />
          <FieldDescription>
            These assets will be used for initial enumeration, but the
            engagement may navigate to other in-scope assets if needed.
          </FieldDescription>
          <FieldError errors={[errors.initial_assets]} />
        </Field>

        <Field data-invalid={!!errors.objective}>
          <FieldLabel htmlFor="task-objective">Objective</FieldLabel>
          <Textarea
            id="task-objective"
            placeholder="What are the objectives for this task?"
            className="min-h-32 max-h-80"
            aria-invalid={!!errors.objective}
            {...form.register('objective')}
          />
          <FieldDescription>
            The engagement will continue until all objectives have been
            achieved.
          </FieldDescription>
          <FieldError errors={[errors.objective]} />
        </Field>

        {errors.root && (
          <Alert variant="destructive">
            <AlertDescription>{errors.root.message}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? 'Creating…' : 'Create task'}
        </Button>
      </FieldGroup>
    </form>
  )
}
