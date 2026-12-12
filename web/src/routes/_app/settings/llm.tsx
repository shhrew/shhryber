import { createFileRoute } from '@tanstack/react-router'
import { Bot } from 'lucide-react'
import { EmptyState, PageHeader } from '#/components/Page'

export const Route = createFileRoute('/_app/settings/llm')({
  staticData: { title: 'LLM Setup', section: 'Settings' },
  component: () => (
    <>
      <PageHeader
        title="LLM Setup"
        description="Configure the model providers that power your tasks."
      />
      <EmptyState
        icon={Bot}
        title="No providers configured"
        description="Provider configuration is coming soon."
      />
    </>
  ),
})
