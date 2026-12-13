import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { Crosshair, Plus, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'

import { ImportScopeSheet } from '#/components/ImportScopeSheet'
import { EmptyState, PageHeader } from '#/components/Page'
import { ScopeItemSheet } from '#/components/ScopeItemSheet'
import { ScopeTable } from '#/components/ScopeTable'
import { errorMessage } from '#/lib/errors'
import { programsQuery } from '#/lib/queries/platforms'
import {
  scopeQuery,
  useDeleteScopeItem,
  useDeleteScopeItems,
} from '#/lib/queries/scope'
import type { ImportResult, ScopeItem } from '#/lib/scope'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute(
  '/_app/platforms/$platformId/programs/$programId/scope',
)({
  loader: async ({ context, params }) => {
    const programId = Number(params.programId)
    const [programs] = await Promise.all([
      context.queryClient.query(programsQuery(Number(params.platformId))),
      context.queryClient.query(scopeQuery(programId)),
    ])
    const program = programs.find((p) => p.id === programId)
    if (!program) throw notFound()
    return { program }
  },
  staticData: { title: 'Scope' },
  component: Scope,
})

type SheetState = { open: boolean; id?: number }
const closed: SheetState = { open: false }

function Scope() {
  const { program } = Route.useLoaderData()
  const { data: items } = useSuspenseQuery(scopeQuery(program.id))
  const [itemSheet, setItemSheet] = useState<SheetState>(closed)
  const [importOpen, setImportOpen] = useState(false)
  const [imported, setImported] = useState<ImportResult>()
  const [error, setError] = useState<string>()
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const remove = useDeleteScopeItem(program.id)
  const removeMany = useDeleteScopeItems(program.id)

  const editing = items.find((i) => i.id === itemSheet.id)
  const inScope = items.filter((i) => i.in_scope)
  const outOfScope = items.filter((i) => !i.in_scope)
  // Derived from items so deleted rows never count as selected.
  const selectedIds = items.filter((i) => selected.has(i.id)).map((i) => i.id)

  const onSelect = (ids: number[], checked: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (checked) next.add(id)
        else next.delete(id)
      }
      return next
    })

  const onDeleteSelected = () => {
    const n = selectedIds.length
    if (
      !window.confirm(`Remove ${n} asset${n === 1 ? '' : 's'} from the scope?`)
    )
      return
    setError(undefined)
    removeMany
      .mutateAsync(selectedIds)
      .then(() => setSelected(new Set()))
      .catch((err) => setError(errorMessage(err)))
  }

  const onDelete = (item: ScopeItem) => {
    if (!window.confirm(`Remove ${item.asset} from the scope?`)) return
    setError(undefined)
    remove.mutateAsync(item.id).catch((err) => setError(errorMessage(err)))
  }

  const actions = (
    <div className="flex gap-2">
      <Button variant="outline" onClick={() => setImportOpen(true)}>
        <Upload data-icon="inline-start" />
        Import CSV
      </Button>
      <Button onClick={() => setItemSheet({ open: true })}>
        <Plus data-icon="inline-start" />
        Add asset
      </Button>
    </div>
  )

  return (
    <>
      <PageHeader
        title="Scope"
        description={`The assets you may test for your engagements.`}
        action={items.length > 0 && actions}
      />
      {imported && (
        <Alert className="mt-6">
          <AlertDescription>
            Imported {imported.created + imported.updated} assets (
            {imported.created} new, {imported.updated} updated).
          </AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive" className="mt-6">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {items.length === 0 ? (
        <EmptyState
          icon={Crosshair}
          title="No scope yet"
          description="Add an asset or import a platforms scope export."
          action={actions}
        />
      ) : (
        <div className="mt-6 flex flex-col gap-10">
          {selectedIds.length > 0 && (
            <div className="sticky top-4 z-10 -mb-6 flex items-center justify-between gap-4 rounded-xl border bg-popover px-4 py-2.5 shadow-lg">
              <span className="font-medium text-sm">
                {selectedIds.length} selected
              </span>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelected(new Set())}
                >
                  Clear
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={removeMany.isPending}
                  onClick={onDeleteSelected}
                >
                  <Trash2 data-icon="inline-start" />
                  {removeMany.isPending ? 'Deleting…' : 'Delete selected'}
                </Button>
              </div>
            </div>
          )}
          {[
            { title: 'In scope', items: inScope },
            { title: 'Out of scope', items: outOfScope },
          ].map((section) => (
            <ScopeTable
              key={section.title}
              {...section}
              selected={selected}
              onSelect={onSelect}
              onEdit={(i) => setItemSheet({ open: true, id: i.id })}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}

      <ScopeItemSheet
        open={itemSheet.open}
        programId={program.id}
        item={editing}
        onOpenChange={(open) => setItemSheet((s) => ({ ...s, open }))}
      />
      <ImportScopeSheet
        open={importOpen}
        programId={program.id}
        onOpenChange={setImportOpen}
        onImported={setImported}
      />
    </>
  )
}
