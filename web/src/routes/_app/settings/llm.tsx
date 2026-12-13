import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Bot, Plus, RefreshCw } from 'lucide-react'
import { useRef, useState } from 'react'

import { ModelSettingsSheet } from '#/components/ModelSettingsSheet'
import { ModelsTable } from '#/components/ModelsTable'
import { EmptyState, PageHeader } from '#/components/Page'
import { ProviderSheet } from '#/components/ProviderSheet'
import { ProvidersTable } from '#/components/ProvidersTable'
import { errorMessage } from '#/lib/errors'
import { llmProvidersQuery, useRefreshAllProviders } from '#/lib/queries/llm'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/_app/settings/llm')({
  staticData: { title: 'LLM Setup', section: 'Settings' },
  loader: ({ context }) => context.queryClient.query(llmProvidersQuery),
  component: LLMSetup,
})

type SheetState = { open: boolean; id?: number }
const closed: SheetState = { open: false }

function LLMSetup() {
  const { data: providers } = useSuspenseQuery(llmProvidersQuery)
  const [providerSheet, setProviderSheet] = useState<SheetState>(closed)
  const [modelSheet, setModelSheet] = useState<SheetState>(closed)
  const [providerFilter, setProviderFilter] = useState<number>()
  const modelsRef = useRef<HTMLElement>(null)
  const refreshAll = useRefreshAllProviders()

  const editing = providers.find((p) => p.id === providerSheet.id)
  const modelProvider = providers.find((p) =>
    p.models.some((m) => m.id === modelSheet.id),
  )
  const model = modelProvider?.models.find((m) => m.id === modelSheet.id)
  const filter = providers.some((p) => p.id === providerFilter)
    ? providerFilter
    : undefined

  const addButton = (
    <Button onClick={() => setProviderSheet({ open: true })}>
      <Plus data-icon="inline-start" />
      Add provider
    </Button>
  )

  return (
    <>
      <PageHeader
        title="LLM Setup"
        description="Configure the model providers that power your tasks."
        action={
          providers.length > 0 && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={refreshAll.isPending}
                onClick={() => refreshAll.mutate(providers)}
              >
                <RefreshCw
                  data-icon="inline-start"
                  className={cn(refreshAll.isPending && 'animate-spin')}
                />
                Refresh models
              </Button>
              {addButton}
            </div>
          )
        }
      />
      {refreshAll.error && (
        <Alert variant="destructive" className="mt-6">
          <AlertDescription className="whitespace-pre-line">
            {errorMessage(refreshAll.error)}
          </AlertDescription>
        </Alert>
      )}
      {providers.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="No providers configured"
          description="Add an OpenAI or Anthropic compatible provider."
          action={addButton}
        />
      ) : (
        <div className="mt-6 flex flex-col gap-10">
          <ProvidersTable
            providers={providers}
            onEdit={(p) => setProviderSheet({ open: true, id: p.id })}
            onShowModels={(p) => {
              setProviderFilter(p.id)
              modelsRef.current?.scrollIntoView({ behavior: 'smooth' })
            }}
          />
          <section ref={modelsRef} className="scroll-mt-6">
            <ModelsTable
              providers={providers}
              providerId={filter}
              onProviderChange={setProviderFilter}
              onConfigure={(m) => setModelSheet({ open: true, id: m.id })}
            />
          </section>
        </div>
      )}

      <ProviderSheet
        open={providerSheet.open}
        provider={editing}
        onOpenChange={(open) => setProviderSheet((s) => ({ ...s, open }))}
      />
      <ModelSettingsSheet
        open={modelSheet.open && !!model}
        model={model}
        provider={modelProvider}
        onOpenChange={(open) => setModelSheet((s) => ({ ...s, open }))}
      />
    </>
  )
}
