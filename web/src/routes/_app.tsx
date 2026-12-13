import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'

import { AppBreadcrumb } from '#/components/AppBreadcrumb'
import { AppSidebar } from '#/components/AppSidebar'
import { currentUserQuery } from '#/lib/queries/auth'
import { platformsQuery } from '#/lib/queries/platforms'
import { useSelection } from '#/lib/selection'
import { Separator } from '@/components/ui/separator'
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'

export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.query({
      ...currentUserQuery,
      staleTime: 'static',
    })
    if (!user) throw redirect({ to: '/' })
    return { user }
  },
  loader: ({ context }) => context.queryClient.query(platformsQuery),
  component: AppLayout,
})

function AppLayout() {
  const { user } = Route.useRouteContext()
  const selection = useSelection()

  return (
    <SidebarProvider>
      <AppSidebar user={user} selection={selection} />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
          <SidebarTrigger className="-ml-1 text-muted-foreground" />
          <Separator
            orientation="vertical"
            className="data-vertical:h-4 data-vertical:self-center"
          />
          <AppBreadcrumb selection={selection} />
        </header>
        <div className="flex-1 p-6 md:p-8">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
