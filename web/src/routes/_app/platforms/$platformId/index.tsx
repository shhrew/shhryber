import { createFileRoute, notFound, redirect } from '@tanstack/react-router'

import { CreateProgramCard } from '#/components/CreateCards'
import { platformsQuery, programsQuery } from '#/lib/queries/platforms'

export const Route = createFileRoute('/_app/platforms/$platformId/')({
  loader: async ({ context, params }) => {
    const platformId = Number(params.platformId)
    const platforms = await context.queryClient.query(platformsQuery)
    const platform = platforms.find((p) => p.id === platformId)
    if (!platform) throw notFound()

    const [first] = await context.queryClient.query(programsQuery(platformId))
    if (first) {
      throw redirect({
        to: '/platforms/$platformId/programs/$programId/tasks',
        params: { platformId: params.platformId, programId: String(first.id) },
      })
    }
    return { platform }
  },
  staticData: { title: 'Get started' },
  component: CreateFirstProgram,
})

function CreateFirstProgram() {
  const { platform } = Route.useLoaderData()
  return (
    <CreateProgramCard
      platformId={platform.id}
      step={2}
      title="Add your first program"
      description={`Create a ${platform.name} program for your tasks.`}
    />
  )
}
