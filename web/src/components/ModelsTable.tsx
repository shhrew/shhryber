import { Search, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'

import { errorMessage } from '#/lib/errors'
import type { LLMModel, LLMProvider } from '#/lib/llm'
import { useSetDefaultModel } from '#/lib/queries/llm'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const PAGE_SIZE = 25
const compact = new Intl.NumberFormat(undefined, { notation: 'compact' })

type Row = LLMModel & { providerName: string }

export function ModelsTable({
  providers,
  providerId,
  onProviderChange,
  onConfigure,
}: {
  providers: LLMProvider[]
  providerId?: number // undefined = all providers
  onProviderChange: (id?: number) => void
  onConfigure: (model: LLMModel) => void
}) {
  const setDefault = useSetDefaultModel()
  const [error, setError] = useState<string>()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)

  // Back to page 1 when the provider filter changes, including from outside.
  const [lastProviderId, setLastProviderId] = useState(providerId)
  if (providerId !== lastProviderId) {
    setLastProviderId(providerId)
    setPage(0)
  }

  const all = useMemo(
    () =>
      providers
        .flatMap((p) => p.models.map((m) => ({ ...m, providerName: p.name })))
        .sort(
          (a, b) =>
            Number(b.is_default) - Number(a.is_default) ||
            Number(b.available) - Number(a.available) ||
            a.providerName.localeCompare(b.providerName) ||
            a.model.localeCompare(b.model),
        ),
    [providers],
  )

  const query = search.trim().toLowerCase()
  const rows = all.filter(
    (m) =>
      (providerId === undefined || m.provider_id === providerId) &&
      (!query ||
        m.model.toLowerCase().includes(query) ||
        m.display_name?.toLowerCase().includes(query)),
  )
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(page, pageCount - 1)
  const visible = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)
  const defaultModel = all.find((m) => m.is_default)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-semibold text-lg tracking-tight">Models</h2>
          <p className="text-muted-foreground text-sm">
            {defaultModel ? (
              <>
                Default:{' '}
                <span className="font-medium text-foreground">
                  {defaultModel.display_name ?? defaultModel.model}
                </span>{' '}
                ({defaultModel.providerName})
              </>
            ) : (
              'No default model set.'
            )}
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search models"
              aria-label="Search models"
              className="pl-9"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(0)
              }}
            />
          </div>
          <div className="w-44 shrink-0">
            <NativeSelect
              aria-label="Filter by provider"
              value={providerId ?? ''}
              onChange={(e) =>
                onProviderChange(
                  e.target.value ? Number(e.target.value) : undefined,
                )
              }
            >
              <option value="">All providers</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Model</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Effort</TableHead>
              <TableHead className="text-right">Context</TableHead>
              <TableHead className="text-right">Output</TableHead>
              <TableHead className="text-right">Temp</TableHead>
              <TableHead className="w-0">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-10 text-center text-muted-foreground"
                >
                  {all.length === 0
                    ? "Your providers didn't list any models."
                    : 'No models match your search.'}
                </TableCell>
              </TableRow>
            ) : (
              visible.map((m) => (
                <ModelRow
                  key={m.id}
                  model={m}
                  settingDefault={
                    setDefault.isPending && setDefault.variables === m.id
                  }
                  onSetDefault={() => {
                    setError(undefined)
                    setDefault
                      .mutateAsync(m.id)
                      .catch((err) => setError(errorMessage(err)))
                  }}
                  onConfigure={() => onConfigure(m)}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {rows.length > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-3 text-muted-foreground text-sm">
          <span>
            {(current * PAGE_SIZE + 1).toLocaleString()}–
            {Math.min((current + 1) * PAGE_SIZE, rows.length).toLocaleString()}{' '}
            of {rows.length.toLocaleString()}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={current >= pageCount - 1}
              onClick={() => setPage(current + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function ModelRow({
  model: m,
  settingDefault,
  onSetDefault,
  onConfigure,
}: {
  model: Row
  settingDefault: boolean
  onSetDefault: () => void
  onConfigure: () => void
}) {
  return (
    <TableRow className={m.available ? undefined : 'text-muted-foreground'}>
      <TableCell className="max-w-80">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium" title={m.model}>
            {m.display_name ?? m.model}
          </span>
          {m.is_default && <Badge>Default</Badge>}
          {!m.available && <Badge variant="muted">Unavailable</Badge>}
        </div>
        {m.display_name && (
          <div className="truncate font-mono text-muted-foreground text-xs">
            {m.model}
          </div>
        )}
      </TableCell>
      <TableCell>{m.providerName}</TableCell>
      <TableCell>{m.effort ?? <Muted>{effortHint(m)}</Muted>}</TableCell>
      <TableCell className="text-right tabular-nums">
        <Limit value={m.max_context} reported={m.reported_max_context} />
      </TableCell>
      <TableCell className="text-right tabular-nums">
        <Limit value={m.max_output_tokens} reported={m.reported_max_output} />
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {m.temperature ?? <Muted>—</Muted>}
      </TableCell>
      <TableCell>
        <div className="flex justify-end gap-1">
          {!m.is_default && m.available && (
            <Button
              variant="ghost"
              size="sm"
              disabled={settingDefault}
              onClick={onSetDefault}
            >
              Set default
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Configure ${m.model}`}
            title="Configure"
            onClick={onConfigure}
          >
            <SlidersHorizontal />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}

const effortHint = (m: LLMModel) =>
  m.supported_efforts?.length === 0 ? 'n/a' : 'default'

// The user's setting, else the provider-reported limit (muted), else a dash.
function Limit({
  value,
  reported,
}: {
  value: number | null
  reported: number | null
}) {
  if (value !== null) return <>{compact.format(value)}</>
  if (reported !== null)
    return <Muted title="Model limit">{compact.format(reported)}</Muted>
  return <Muted>—</Muted>
}

function Muted(props: React.ComponentProps<'span'>) {
  return <span className="text-muted-foreground" {...props} />
}
