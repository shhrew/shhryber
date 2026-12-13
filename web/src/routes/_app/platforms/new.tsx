import { createFileRoute } from '@tanstack/react-router'

import { CreatePlatformCard } from '#/components/CreateCards'

export const Route = createFileRoute('/_app/platforms/new')({
  staticData: { title: 'New platform', section: 'Platforms' },
  component: () => (
    <CreatePlatformCard
      title="Add a platform"
      description="e.g. HackerOne, Bugcrowd or Intigriti."
    />
  ),
})
