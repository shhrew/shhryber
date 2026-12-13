import { Link, useMatchRoute, useNavigate } from '@tanstack/react-router'
import { Bot, Crosshair, ListTodo, LogOut } from 'lucide-react'

import { Brand } from '#/components/Brand'
import { EntitySwitcher } from '#/components/EntitySwitcher'
import type { User } from '#/lib/auth'
import { useLogout } from '#/lib/queries/auth'
import type { Selection } from '#/lib/selection'
import { Button } from '@/components/ui/button'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'

const programNav = [
  {
    label: undefined,
    items: [
      {
        to: '/platforms/$platformId/programs/$programId/tasks',
        label: 'Tasks',
        icon: ListTodo,
      },
    ],
  },
  {
    label: 'Configuration',
    items: [
      {
        to: '/platforms/$platformId/programs/$programId/scope',
        label: 'Scope',
        icon: Crosshair,
      },
    ],
  },
] as const

export function AppSidebar({
  user,
  selection: { platforms, programs, platform, program },
}: {
  user: User
  selection: Selection
}) {
  const navigate = useNavigate()
  const matchRoute = useMatchRoute()
  const logout = useLogout()

  return (
    <Sidebar variant="inset">
      <SidebarHeader className="gap-3">
        <div className="px-2 pt-1">
          <Brand />
        </div>
        {platforms.length > 0 && (
          <div className="flex flex-col gap-1">
            <EntitySwitcher
              label="Platform"
              tone="primary"
              items={platforms}
              selectedId={platform?.id}
              onSelect={(id) =>
                navigate({
                  to: '/platforms/$platformId',
                  params: { platformId: String(id) },
                })
              }
              addLabel="Add platform"
              onAdd={() => navigate({ to: '/platforms/new' })}
            />
            {platform && programs.length > 0 && (
              <EntitySwitcher
                label="Program"
                tone="muted"
                items={programs}
                selectedId={program?.id}
                onSelect={(id) =>
                  navigate({
                    to: '/platforms/$platformId/programs/$programId/tasks',
                    params: {
                      platformId: String(platform.id),
                      programId: String(id),
                    },
                  })
                }
                addLabel="Add program"
                onAdd={() =>
                  navigate({
                    to: '/platforms/$platformId/programs/new',
                    params: { platformId: String(platform.id) },
                  })
                }
              />
            )}
          </div>
        )}
      </SidebarHeader>

      <SidebarContent>
        {platform &&
          program &&
          programNav.map((group) => (
            <SidebarGroup key={group.label ?? 'main'}>
              {group.label && (
                <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              )}
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map(({ to, label, icon: Icon }) => (
                    <SidebarMenuItem key={to}>
                      <SidebarMenuButton
                        asChild
                        isActive={!!matchRoute({ to })}
                      >
                        <Link
                          to={to}
                          params={{
                            platformId: String(platform.id),
                            programId: String(program.id),
                          }}
                        >
                          <Icon />
                          {label}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}

        <SidebarGroup className="mt-auto">
          <SidebarGroupLabel>Settings</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={!!matchRoute({ to: '/settings/llm' })}
                >
                  <Link to="/settings/llm">
                    <Bot />
                    LLM Setup
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <div className="flex items-center gap-2.5 rounded-lg border border-sidebar-border px-2 py-2">
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-accent font-medium text-sm"
          >
            {user.username[0]?.toUpperCase()}
          </span>
          <div className="grid flex-1 leading-tight">
            <span className="truncate font-medium text-sm">
              {user.username}
            </span>
            <span className="text-muted-foreground text-xs">Signed in</span>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Sign out"
            disabled={logout.isPending}
            onClick={async () => {
              await logout.mutateAsync(undefined)
              await navigate({ to: '/' })
            }}
          >
            <LogOut />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
