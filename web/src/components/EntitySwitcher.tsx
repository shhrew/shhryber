import { Check, ChevronsUpDown, Plus } from 'lucide-react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'

type Tone = 'primary' | 'muted'

function Initial({
  name,
  tone,
  className,
}: {
  name?: string
  tone: Tone
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-md font-semibold',
        tone === 'primary'
          ? 'bg-primary/15 text-primary'
          : 'bg-sidebar-accent text-sidebar-accent-foreground',
        className,
      )}
    >
      {name?.[0]?.toUpperCase() ?? '?'}
    </span>
  )
}

export function EntitySwitcher({
  label,
  tone,
  items,
  selectedId,
  onSelect,
  addLabel,
  onAdd,
}: {
  label: string
  tone: Tone
  items: { id: number; name: string }[]
  selectedId?: number
  onSelect: (id: number) => void
  addLabel: string
  onAdd: () => void
}) {
  const selected = items.find((item) => item.id === selectedId)

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              aria-label={`Switch ${label.toLowerCase()}`}
              className="data-[state=open]:bg-sidebar-accent"
            >
              <Initial
                name={selected?.name}
                tone={tone}
                className="size-8 text-sm"
              />
              <div className="grid flex-1 text-left leading-tight">
                <span className="text-muted-foreground text-xs">{label}</span>
                <span className="truncate font-medium text-sm">
                  {selected?.name ?? `Select ${label.toLowerCase()}`}
                </span>
              </div>
              <ChevronsUpDown className="ml-auto text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
          >
            <DropdownMenuLabel className="text-muted-foreground text-xs">
              {label}s
            </DropdownMenuLabel>
            {items.map((item) => (
              <DropdownMenuItem
                key={item.id}
                onSelect={() => onSelect(item.id)}
              >
                <Initial
                  name={item.name}
                  tone={tone}
                  className="size-5 text-[10px]"
                />
                <span className="truncate">{item.name}</span>
                {item.id === selectedId && <Check className="ml-auto" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={onAdd}
              className="text-muted-foreground"
            >
              <Plus />
              {addLabel}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
