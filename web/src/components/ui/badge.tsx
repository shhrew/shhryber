import { cn } from 'cn'
import type * as React from 'react'

function Badge({
  className,
  variant = 'default',
  ...props
}: React.ComponentProps<'span'> & { variant?: 'default' | 'muted' }) {
  return (
    <span
      data-slot="badge"
      className={cn(
        'inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 font-medium text-[0.7rem]',
        variant === 'muted'
          ? 'bg-muted text-muted-foreground'
          : 'bg-primary/12 text-primary ring-1 ring-primary/20',
        className,
      )}
      {...props}
    />
  )
}

export { Badge }
