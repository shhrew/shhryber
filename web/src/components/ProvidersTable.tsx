import { MoreHorizontal, RefreshCw } from 'lucide-react'
import { useState } from 'react'

import { errorMessage } from '#/lib/errors'
import type { LLMProvider } from '#/lib/llm'
import { useDeleteProvider, useRefreshProvider } from '#/lib/queries/llm'
import { PROVIDER_KINDS } from '#/lib/schemas/llm'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

export function ProvidersTable({
  providers,
  onEdit,
  onShowModels,
}: {
  providers: LLMProvider[]
  onEdit: (provider: LLMProvider) => void
  onShowModels: (provider: LLMProvider) => void
}) {
  const refresh = useRefreshProvider()
  const remove = useDeleteProvider()
  const [error, setError] = useState<string>()

  const run = (action: () => Promise<unknown>) => {
    setError(undefined)
    action().catch((err) => setError(errorMessage(err)))
  }

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>API type</TableHead>
              <TableHead>Base URL</TableHead>
              <TableHead>API key</TableHead>
              <TableHead>Models</TableHead>
              <TableHead className="w-0">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {providers.map((p) => {
              const unavailable = p.models.filter((m) => !m.available).length
              const refreshing = refresh.isPending && refresh.variables === p.id
              return (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell>
                    {p.last_error === null ? (
                      <Badge>Online</Badge>
                    ) : (
                      <Badge variant="destructive" title={p.last_error}>
                        Offline
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>{PROVIDER_KINDS[p.kind].label}</TableCell>
                  <TableCell
                    className="max-w-64 truncate font-mono text-muted-foreground text-xs"
                    title={p.base_url}
                  >
                    {p.base_url}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {p.has_api_key ? 'Saved' : 'None'}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="link"
                      className="h-auto px-0"
                      onClick={() => onShowModels(p)}
                    >
                      {p.models.length.toLocaleString()}
                    </Button>
                    {unavailable > 0 && (
                      <span className="text-muted-foreground text-xs">
                        {' '}
                        ({unavailable} unavailable)
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Refresh ${p.name} models`}
                        title="Refresh models"
                        disabled={refreshing}
                        onClick={() => run(() => refresh.mutateAsync(p.id))}
                      >
                        <RefreshCw
                          className={cn(refreshing && 'animate-spin')}
                        />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`More actions for ${p.name}`}
                          >
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => onEdit(p)}>
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => {
                              if (
                                window.confirm(
                                  `Delete ${p.name} and its model settings?`,
                                )
                              ) {
                                run(() => remove.mutateAsync(p.id))
                              }
                            }}
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
