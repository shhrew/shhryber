import { createFileRoute, notFound } from '@tanstack/react-router'

import { CreateProgramCard } from '#/components/CreateCards'
import { platformsQuery } from '#/lib/queries/platforms'

export const Route = createFileRoute(
  '/_app/platforms/$platformId/programs/new',
)({
  loader: async ({ context, params }) => {
    const platforms = await context.queryClient.query(platformsQuery)
    const platform = platforms.find((p) => p.id === Number(params.platformId))
    if (!platform) throw notFound()
    return { platform }
  },
  staticData: { title: 'New program' },
  component: NewProgram,
})

function NewProgram() {
  const { platform } = Route.useLoaderData()
  return (
    <CreateProgramCard
      platformId={platform.id}
      title="Add a program"
      description={`New program on ${platform.name}.`}
    />
  )
}
