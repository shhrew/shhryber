import { cn } from 'cn'
import { CheckIcon, MinusIcon } from 'lucide-react'
import { Checkbox as CheckboxPrimitive } from 'radix-ui'
import type * as React from 'react'

// Unchecked-only styles are scoped to data-[state=unchecked] so they can't
// override the checked fill (dark: variants sort after data-[state] ones).
function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        'peer flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-[5px] border outline-none transition-[background-color,border-color,box-shadow] duration-150',
        'data-[state=unchecked]:border-input data-[state=unchecked]:hover:border-ring dark:data-[state=unchecked]:bg-input/30',
        'data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=checked]:shadow-[0_0_0_3px] data-[state=checked]:shadow-primary/15',
        'data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground',
        'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="group/indicator flex items-center justify-center text-current duration-150 data-[state=checked]:animate-in data-[state=checked]:zoom-in-50 data-[state=indeterminate]:animate-in data-[state=indeterminate]:zoom-in-50"
      >
        <CheckIcon
          strokeWidth={3.5}
          className="size-3 group-data-[state=indeterminate]/indicator:hidden"
        />
        <MinusIcon
          strokeWidth={3.5}
          className="hidden size-3 group-data-[state=indeterminate]/indicator:block"
        />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
