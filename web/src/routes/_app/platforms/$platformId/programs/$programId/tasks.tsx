import { createFileRoute, notFound } from '@tanstack/react-router'
import { ListTodo } from 'lucide-react'

import { EmptyState, PageHeader } from '#/components/Page'
import { programsQuery } from '#/lib/queries/platforms'

export const Route = createFileRoute(
  '/_app/platforms/$platformId/programs/$programId/tasks',
)({
  loader: async ({ context, params }) => {
    const programs = await context.queryClient.query(
      programsQuery(Number(params.platformId)),
    )
    const program = programs.find((p) => p.id === Number(params.programId))
    if (!program) throw notFound()
    return { program }
  },
  staticData: { title: 'Tasks' },
  component: Tasks,
})

function Tasks() {
  const { program } = Route.useLoaderData()
  return (
    <>
      <PageHeader
        title="Tasks"
        description={`Automation work for ${program.name}.`}
      />
      <EmptyState
        icon={ListTodo}
        title="No tasks yet"
        description={`Tasks you run against ${program.name} will show up here.`}
      />
    </>
  )
}
