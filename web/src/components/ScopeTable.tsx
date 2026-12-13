import { MoreHorizontal } from 'lucide-react'

import { ASSET_TYPES } from '#/lib/schemas/scope'
import type { ScopeItem } from '#/lib/scope'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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

export function ScopeTable({
  title,
  items,
  selected,
  onSelect,
  onEdit,
  onDelete,
}: {
  title: string
  items: ScopeItem[]
  selected: Set<number>
  onSelect: (ids: number[], checked: boolean) => void
  onEdit: (item: ScopeItem) => void
  onDelete: (item: ScopeItem) => void
}) {
  const count = items.filter((i) => selected.has(i.id)).length
  const allChecked =
    count === 0 ? false : count === items.length ? true : 'indeterminate'

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-medium">
        {title}{' '}
        <span className="text-muted-foreground text-sm">({items.length})</span>
      </h2>
      <div className="rounded-xl border">
        <Table className="table-fixed">
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  aria-label={`Select all ${title.toLowerCase()} assets`}
                  checked={allChecked}
                  disabled={items.length === 0}
                  onCheckedChange={() =>
                    onSelect(
                      items.map((i) => i.id),
                      allChecked !== true,
                    )
                  }
                />
              </TableHead>
              <TableHead className="w-[40%]">Asset</TableHead>
              <TableHead className="w-28">Type</TableHead>
              <TableHead>Notes</TableHead>
              <TableHead className="w-14">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-6 text-center text-muted-foreground"
                >
                  None
                </TableCell>
              </TableRow>
            )}
            {items.map((item) => (
              <TableRow
                key={item.id}
                data-state={selected.has(item.id) ? 'selected' : undefined}
              >
                <TableCell>
                  <Checkbox
                    aria-label={`Select ${item.asset}`}
                    checked={selected.has(item.id)}
                    onCheckedChange={(checked) =>
                      onSelect([item.id], checked === true)
                    }
                  />
                </TableCell>
                <TableCell
                  className="truncate font-mono text-xs"
                  title={item.asset}
                >
                  {item.asset}
                </TableCell>
                <TableCell>
                  <Badge variant="muted">{ASSET_TYPES[item.asset_type]}</Badge>
                </TableCell>
                <TableCell
                  className="truncate text-muted-foreground"
                  title={item.notes ?? undefined}
                >
                  {item.notes}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Actions for ${item.asset}`}
                        >
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => onEdit(item)}>
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onSelect={() => onDelete(item)}
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}
