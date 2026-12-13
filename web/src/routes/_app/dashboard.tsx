import { createFileRoute, redirect } from '@tanstack/react-router'

import { CreatePlatformCard } from '#/components/CreateCards'
import { platformsQuery } from '#/lib/queries/platforms'

export const Route = createFileRoute('/_app/dashboard')({
  loader: async ({ context }) => {
    const [first] = await context.queryClient.query(platformsQuery)
    if (first) {
      throw redirect({
        to: '/platforms/$platformId',
        params: { platformId: String(first.id) },
      })
    }
  },
  staticData: { title: 'Get started' },
  component: () => (
    <CreatePlatformCard
      step={1}
      title="Add your first platform"
      description="Create a platform to group your bug bounty programs."
    />
  ),
})
