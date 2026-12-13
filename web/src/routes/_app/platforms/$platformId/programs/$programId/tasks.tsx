import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { ArrowRight, Crosshair, ListTodo, Plus } from 'lucide-react'
import { useState } from 'react'

import { EmptyState, PageHeader } from '#/components/Page'
import { TaskSheet } from '#/components/TaskSheet'
import { TasksTable } from '#/components/TasksTable'
import { programsQuery } from '#/lib/queries/platforms'
import { scopeQuery } from '#/lib/queries/scope'
import { tasksQuery } from '#/lib/queries/tasks'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute(
  '/_app/platforms/$platformId/programs/$programId/tasks',
)({
  loader: async ({ context, params }) => {
    const programId = Number(params.programId)
    const [programs] = await Promise.all([
      context.queryClient.query(programsQuery(Number(params.platformId))),
      context.queryClient.query(tasksQuery(programId)),
      context.queryClient.query(scopeQuery(programId)),
    ])
    const program = programs.find((p) => p.id === programId)
    if (!program) throw notFound()
    return { program }
  },
  staticData: { title: 'Tasks' },
  component: Tasks,
})

function Tasks() {
  const { program } = Route.useLoaderData()
  const params = Route.useParams()
  const { data: tasks } = useSuspenseQuery(tasksQuery(program.id))
  const { data: scope } = useSuspenseQuery(scopeQuery(program.id))
  const [sheetOpen, setSheetOpen] = useState(false)
  const hasScope = scope.some((i) => i.in_scope)

  const newTask = (
    <Button onClick={() => setSheetOpen(true)}>
      <Plus data-icon="inline-start" />
      New task
    </Button>
  )

  return (
    <>
      <PageHeader
        title="Tasks"
        description={`Engagements against ${program.name}.`}
        action={tasks.length > 0 && newTask}
      />
      {tasks.length > 0 ? (
        <TasksTable tasks={tasks} />
      ) : (
        <>
          {!hasScope && (
            <div className="mt-6 flex items-center gap-4 rounded-xl border bg-card px-4 py-3.5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary ring-1 ring-primary/20">
                <Crosshair className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium">Configure authorized assets</p>
                <p className="text-muted-foreground text-sm">
                  We recommend configuring the in-scope assets before creating a
                  task.
                </p>
              </div>
              <Button asChild variant="outline">
                <Link
                  to="/platforms/$platformId/programs/$programId/scope"
                  params={params}
                >
                  Add scope
                  <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
            </div>
          )}
          <EmptyState
            icon={ListTodo}
            title="No tasks yet"
            description="A task outlines an objective and initial assets."
            action={newTask}
          />
        </>
      )}

      <TaskSheet
        open={sheetOpen}
        programId={program.id}
        onOpenChange={setSheetOpen}
      />
    </>
  )
}
