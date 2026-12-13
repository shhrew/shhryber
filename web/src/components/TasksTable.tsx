import type { Task } from '#/lib/tasks'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const MAX_ASSETS = 3
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export function TasksTable({ tasks }: { tasks: Task[] }) {
  return (
    <div className="mt-6 rounded-xl border">
      <Table className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[22%]">Name</TableHead>
            <TableHead className="w-[32%]">Initial assets</TableHead>
            <TableHead>Objective</TableHead>
            <TableHead className="w-32">Created</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tasks.map((task) => {
            const more = task.initial_assets.length - MAX_ASSETS
            return (
              <TableRow key={task.id}>
                <TableCell className="truncate font-medium" title={task.name}>
                  {task.name}
                </TableCell>
                <TableCell>
                  <div
                    className="flex flex-wrap gap-1"
                    title={task.initial_assets.join('\n')}
                  >
                    {task.initial_assets.slice(0, MAX_ASSETS).map((t) => (
                      <span
                        key={t}
                        className="max-w-full truncate rounded-md bg-primary/12 px-1.5 py-0.5 font-medium font-mono text-primary text-xs ring-1 ring-primary/25 ring-inset"
                      >
                        {t}
                      </span>
                    ))}
                    {more > 0 && (
                      <span className="px-1 py-0.5 text-muted-foreground text-xs">
                        +{more} more
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell
                  className="truncate text-muted-foreground"
                  title={task.objective}
                >
                  {task.objective}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <time dateTime={task.created_at} suppressHydrationWarning>
                    {date.format(new Date(task.created_at))}
                  </time>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
