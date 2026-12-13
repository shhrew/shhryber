import { ShieldAlert } from 'lucide-react'
import { useState } from 'react'

import { errorMessage } from '#/lib/errors'
import { useCreateScopeItem } from '#/lib/queries/scope'
import { ASSET_TYPES } from '#/lib/schemas/scope'
import { type AssetCheck, checkScope, type ScopeItem } from '#/lib/scope'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'

type Request = {
  check: AssetCheck
  resolve: (item: ScopeItem | null) => void
}

export function useScopeApproval(programId: number) {
  const [request, setRequest] = useState<Request>()

  // shortcut: one prompt at a time, a concurrent call leaves the earlier caller pending; queue if callers can overlap
  const askApproval = (check: AssetCheck) =>
    new Promise<ScopeItem | null>((resolve) =>
      setRequest({
        check,
        resolve: (item) => {
          setRequest(undefined)
          resolve(item)
        },
      }),
    )

  const ensureInScope = async (asset: string): Promise<AssetCheck> => {
    const [check] = await checkScope({ data: { programId, assets: [asset] } })
    if (check.status !== 'unlisted') return check
    const item = await askApproval(check)
    return item ? { ...check, status: 'in_scope', matched_by: item } : check
  }

  const dialog = (
    <Dialog
      open={!!request}
      onOpenChange={(open) => !open && request?.resolve(null)}
    >
      <DialogContent>
        {request && (
          <ApprovalForm
            key={request.check.asset}
            programId={programId}
            check={request.check}
            onResolve={request.resolve}
          />
        )}
      </DialogContent>
    </Dialog>
  )

  return { ensureInScope, dialog }
}

function ApprovalForm({
  programId,
  check,
  onResolve,
}: {
  programId: number
  check: AssetCheck
  onResolve: (item: ScopeItem | null) => void
}) {
  const createItem = useCreateScopeItem(programId)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string>()

  const approve = async (e: React.FormEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setError(undefined)
    try {
      onResolve(
        await createItem.mutateAsync({
          asset: check.asset,
          in_scope: true,
          notes: notes.trim(),
        }),
      )
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form onSubmit={approve} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Add to scope?</DialogTitle>
        <DialogDescription>
          This asset isn't covered by the program's scope. Approving adds it as
          an in scope asset.
        </DialogDescription>
      </DialogHeader>

      <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 px-3 py-2.5">
        <span className="break-all font-mono text-xs">{check.asset}</span>
        <Badge variant="muted">{ASSET_TYPES[check.asset_type]}</Badge>
      </div>

      <Field>
        <FieldLabel htmlFor="approval-notes">Notes</FieldLabel>
        <Textarea
          id="approval-notes"
          placeholder="Add an optional note"
          className="max-h-40"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Field>

      <Alert>
        <ShieldAlert />
        <AlertDescription>
          Only approve assets you are authorized to test.
        </AlertDescription>
      </Alert>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onResolve(null)}>
          Cancel
        </Button>
        <Button type="submit" disabled={createItem.isPending}>
          {createItem.isPending ? 'Adding…' : 'Approve and add'}
        </Button>
      </DialogFooter>
    </form>
  )
}
