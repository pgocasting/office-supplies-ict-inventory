import { useState, type ReactNode } from 'react'
import { Check, ChevronsUpDown, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'

export interface ComboOption {
  value: string
  label: string
  /** Extra text that search also matches (e.g. a code). */
  keywords?: string
  hint?: ReactNode
  disabled?: boolean
}

/**
 * Searchable select (Popover + Command), for long lists like items or employees.
 * With `onCreate`, text that matches no option can be added as a new one.
 */
export function Combobox({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyText = 'No match found.',
  invalid,
  describedBy,
  className,
  onCreate,
  createLabel = (text) => `Add “${text}”`,
}: {
  id?: string
  value: string
  onChange: (v: string) => void
  options: ComboOption[]
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  invalid?: boolean
  describedBy?: string
  className?: string
  /** Creates a new option from the typed text and resolves with its value. */
  onCreate?: (text: string) => Promise<string>
  createLabel?: (text: string) => string
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const text = search.trim().replace(/\s+/g, ' ')
  const canCreate = !!onCreate && text.length > 1 && !options.some((o) => o.label.trim().toLowerCase() === text.toLowerCase())
  const create = async () => {
    if (!onCreate || creating) return
    setCreating(true)
    try {
      onChange(await onCreate(text))
      setOpen(false)
      setSearch('')
    } catch {
      // the caller reports the error
    } finally {
      setCreating(false)
    }
  }
  const selected = options.find((o) => o.value === value)
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) setSearch('')
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cn('w-full justify-between px-3 font-normal', !selected && 'text-muted-foreground', className)}
        >
          <span className="truncate">{selected?.label ?? placeholder}</span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-72 p-0" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} value={search} onValueChange={setSearch} />
          <CommandList>
            {!canCreate && <CommandEmpty>{emptyText}</CommandEmpty>}
            <CommandGroup>
              {options.map((o) => (
                <CommandItem
                  key={o.value}
                  value={`${o.label} ${o.keywords ?? ''}`}
                  disabled={o.disabled}
                  onSelect={() => {
                    onChange(o.value)
                    setOpen(false)
                  }}
                >
                  <Check className={cn('size-4', o.value === value ? 'opacity-100' : 'opacity-0')} />
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.hint && <span className="ml-2 shrink-0 text-xs text-muted-foreground">{o.hint}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
            {canCreate && (
              <CommandGroup forceMount>
                <CommandItem forceMount value={`__create__ ${text}`} disabled={creating} onSelect={create}>
                  {creating ? <Spinner /> : <Plus className="size-4" />}
                  <span className="min-w-0 flex-1 truncate">{createLabel(text)}</span>
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
