import { FileSpreadsheet, Upload } from 'lucide-react'
import { useState } from 'react'
import { errorMessage } from '#/lib/errors'
import { useImportScope } from '#/lib/queries/scope'
import {
  IMPORT_FORMATS,
  type ImportFormat,
  MAX_IMPORT_BYTES,
} from '#/lib/schemas/scope'
import type { ImportResult } from '#/lib/scope'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/native-select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

export function ImportScopeSheet({
  open,
  programId,
  onOpenChange,
  onImported,
}: {
  open: boolean
  programId: number
  onOpenChange: (open: boolean) => void
  onImported: (result: ImportResult) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Import scope</SheetTitle>
          <SheetDescription>
            Conflicting assets already in the scope are updated.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-4">
          {open && (
            <ImportForm
              programId={programId}
              onDone={(result) => {
                onOpenChange(false)
                onImported(result)
              }}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function ImportForm({
  programId,
  onDone,
}: {
  programId: number
  onDone: (result: ImportResult) => void
}) {
  const importScope = useImportScope(programId)
  const [format, setFormat] = useState<ImportFormat>('hackerone')
  const [file, setFile] = useState<File>()
  const [error, setError] = useState<string>()

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(undefined)
    if (!file) return setError('Choose a CSV file')
    if (file.size > MAX_IMPORT_BYTES) return setError('The file is too large')
    try {
      onDone(
        await importScope.mutateAsync({ format, content: await file.text() }),
      )
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="import-format">Platform</FieldLabel>
          <NativeSelect
            id="import-format"
            value={format}
            onChange={(e) => setFormat(e.target.value as ImportFormat)}
          >
            {Object.entries(IMPORT_FORMATS).map(([id, { label }]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </Field>

        <Field>
          <FieldLabel htmlFor="import-file">CSV file</FieldLabel>
          <FileDrop id="import-file" file={file} onFile={setFile} />
        </Field>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Button
          type="submit"
          disabled={importScope.isPending}
          className="w-full"
        >
          {importScope.isPending ? 'Importing…' : 'Import'}
        </Button>
      </FieldGroup>
    </form>
  )
}

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`

function FileDrop({
  id,
  file,
  onFile,
}: {
  id: string
  file?: File
  onFile: (file?: File) => void
}) {
  const [dragging, setDragging] = useState(false)
  const Icon = file ? FileSpreadsheet : Upload

  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        const dropped = e.dataTransfer.files[0]
        if (dropped) onFile(dropped)
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-input border-dashed px-4 py-6 text-center transition-colors hover:border-ring hover:bg-muted/40 has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50 dark:bg-input/30',
        dragging && 'border-ring bg-muted/40',
      )}
    >
      <input
        id={id}
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </span>
      {file ? (
        <span className="grid gap-0.5">
          <span className="break-all font-medium text-sm">{file.name}</span>
          <span className="text-muted-foreground text-xs">
            {formatSize(file.size)} · Click to choose another file
          </span>
        </span>
      ) : (
        <span className="grid gap-0.5">
          <span className="font-medium text-sm">Choose a CSV file</span>
          <span className="text-muted-foreground text-xs">
            or drag and drop it here
          </span>
        </span>
      )}
    </label>
  )
}
