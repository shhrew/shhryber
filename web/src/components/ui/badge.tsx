import { cn } from 'cn'
import type * as React from 'react'

function Badge({
  className,
  variant = 'default',
  ...props
}: React.ComponentProps<'span'> & {
  variant?: 'default' | 'muted' | 'destructive'
}) {
  return (
    <span
      data-slot="badge"
      className={cn(
        'inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 font-medium text-[0.7rem]',
        {
          default: 'bg-primary/12 text-primary ring-1 ring-primary/20',
          muted: 'bg-muted text-muted-foreground',
          destructive:
            'bg-destructive/12 text-destructive ring-1 ring-destructive/20',
        }[variant],
        className,
      )}
      {...props}
    />
  )
}

export { Badge }
