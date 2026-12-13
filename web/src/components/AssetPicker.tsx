import { useQuery } from '@tanstack/react-query'
import { Loader2, Plus, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'

import { useScopeApproval } from '#/components/AssetApproval'
import { errorMessage } from '#/lib/errors'
import { scopeQuery } from '#/lib/queries/scope'
import { ASSET_TYPES } from '#/lib/schemas/scope'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

type Option = { key: string; asset: string; detail?: string }

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

export function AssetPicker({
  id,
  programId,
  value,
  onChange,
  invalid,
}: {
  id: string
  programId: number
  value: string[]
  onChange: (value: string[]) => void
  invalid?: boolean
}) {
  const { data: scope = [] } = useQuery(scopeQuery(programId))
  const { ensureInScope, dialog } = useScopeApproval(programId)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string>()
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()

  const typed = query.trim()
  const options: Option[] = scope
    .filter((i) => i.in_scope && !value.some((v) => same(v, i.asset)))
    .filter((i) => i.asset.toLowerCase().includes(typed.toLowerCase()))
    .map((i) => ({
      key: `scope-${i.id}`,
      asset: i.asset,
      detail: ASSET_TYPES[i.asset_type],
    }))
  if (
    typed &&
    !options.some((o) => same(o.asset, typed)) &&
    !value.some((v) => same(v, typed))
  ) {
    options.push({ key: 'new', asset: typed })
  }
  const showList = open && options.length > 0
  const current = Math.min(active, options.length - 1)

  const add = (asset: string) => {
    if (!value.some((v) => same(v, asset))) onChange([...value, asset])
    setQuery('')
    setActive(0)
    setOpen(true)
  }

  const choose = async (option: Option) => {
    setError(undefined)
    if (option.key !== 'new') return add(option.asset)
    setChecking(true)
    setOpen(false)
    try {
      const check = await ensureInScope(option.asset)
      if (check.status === 'in_scope') add(check.asset)
      if (check.status === 'out_of_scope') {
        const by = check.matched_by?.asset
        setError(
          by && !same(by, check.asset)
            ? `${check.asset} is out of scope (excluded by ${by})`
            : `${check.asset} is out of scope`,
        )
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setChecking(false)
      input.current?.focus()
    }
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        e.preventDefault()
        setOpen(true)
        const step = e.key === 'ArrowDown' ? 1 : -1
        setActive((current + step + options.length) % options.length)
        break
      }
      case 'Enter':
        e.preventDefault()
        if (showList && !checking) choose(options[current])
        break
      case 'Escape':
        setOpen(false)
        break
      case 'Backspace':
        if (!query && value.length > 0) onChange(value.slice(0, -1))
        break
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        {/* biome-ignore lint/a11y/noStaticElementInteractions: focuses the input on click, like a textbox */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: the input inside handles the keyboard */}
        <div
          onClick={() => input.current?.focus()}
          aria-invalid={invalid}
          className="flex min-h-10 w-full cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-input bg-transparent px-2 py-1.5 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30"
        >
          {value.map((asset) => (
            <span
              key={asset}
              className="inline-flex max-w-full items-center gap-1 rounded-md bg-primary/12 py-1 pr-1 pl-2 font-medium font-mono text-primary text-xs ring-1 ring-primary/25 ring-inset"
            >
              <span className="truncate" title={asset}>
                {asset}
              </span>
              <button
                type="button"
                aria-label={`Remove ${asset}`}
                className="rounded p-0.5 text-primary/70 hover:bg-primary/20 hover:text-primary"
                onClick={(e) => {
                  e.stopPropagation()
                  onChange(value.filter((v) => v !== asset))
                }}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          <input
            ref={input}
            id={id}
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              showList ? `${listId}-${options[current].key}` : undefined
            }
            autoComplete="off"
            placeholder={
              value.length ? '' : 'Select or type an in-scope Domain/IP/CIDR'
            }
            className="min-w-32 flex-1 bg-transparent px-1 font-mono text-sm outline-none placeholder:font-sans placeholder:text-muted-foreground"
            value={query}
            readOnly={checking}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
              setOpen(true)
              setError(undefined)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
          />
          {checking && (
            <Loader2 className="mr-1 size-4 animate-spin text-muted-foreground" />
          )}
        </div>

        {showList && (
          <div
            id={listId}
            role="listbox"
            aria-multiselectable
            className="absolute inset-x-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10"
          >
            {options.map((option, i) => (
              // biome-ignore lint/a11y/useKeyWithClickEvents: the combobox input drives options from the keyboard
              <div
                key={option.key}
                id={`${listId}-${option.key}`}
                role="option"
                aria-selected={i === current}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => setActive(i)}
                onClick={() => choose(option)}
                ref={(el) => {
                  if (i === current) el?.scrollIntoView({ block: 'nearest' })
                }}
                className={cn(
                  'flex cursor-default items-center justify-between gap-3 rounded-md px-2 py-1.5',
                  i === current && 'bg-muted',
                )}
              >
                {option.key === 'new' ? (
                  <span className="flex min-w-0 items-center gap-2">
                    <Plus className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">Add “{option.asset}”</span>
                  </span>
                ) : (
                  <span className="truncate font-mono text-xs">
                    {option.asset}
                  </span>
                )}
                {option.detail && (
                  <Badge variant="muted">{option.detail}</Badge>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {error && <p className="text-destructive text-sm">{error}</p>}
      {dialog}
    </div>
  )
}
