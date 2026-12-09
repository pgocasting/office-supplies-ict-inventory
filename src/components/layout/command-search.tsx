import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Monitor, Package, Search, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { useAuth } from '@/hooks/use-auth'
import { useEmployees, useEquipment, useSupplies } from '@/hooks/use-data'
import { NAV_ITEMS } from '@/routes/nav'

/** Global search (Ctrl/⌘ + K): pages, supplies, equipment and employees. */
export function CommandSearch() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { can } = useAuth()
  const supplies = useSupplies()
  const equipment = useEquipment()
  const employees = useEmployees()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const go = (to: string) => {
    setOpen(false)
    navigate(to)
  }

  return (
    <>
      <Button
        variant="ghost"
        onClick={() => setOpen(true)}
        className="h-9 w-9 justify-start gap-2 px-0 text-muted-foreground sm:w-60 sm:bg-muted/70 sm:px-3 sm:hover:bg-muted lg:w-72"
        aria-label="Search (Ctrl+K)"
      >
        <Search className="mx-auto sm:mx-0" />
        <span className="hidden flex-1 text-left font-normal sm:inline">Search inventory…</span>
        <KbdGroup className="hidden sm:inline-flex">
          <Kbd>Ctrl</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Search pages, items, equipment and employees">
        <CommandInput placeholder="Type an item, asset no., employee or page…" />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Pages">
            {NAV_ITEMS.filter((i) => !i.permission || can(i.permission)).map((i) => (
              <CommandItem key={i.path} value={`page ${i.title} ${i.description}`} onSelect={() => go(i.path)}>
                <i.icon />
                <span>{i.title}</span>
                <span className="ml-auto truncate text-xs text-muted-foreground">{i.description}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Office supplies">
            {(supplies.data ?? []).map((s) => (
              <CommandItem
                key={s.id}
                value={`supply ${s.code} ${s.name} ${s.description}`}
                onSelect={() => go(`/office-supplies?q=${encodeURIComponent(s.code)}`)}
              >
                <Package />
                <span className="truncate">{s.name}</span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">{s.code}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="ICT equipment">
            {(equipment.data ?? []).map((q) => (
              <CommandItem
                key={q.id}
                value={`equipment ${q.assetNo} ${q.name} ${q.brand} ${q.model} ${q.serialNo}`}
                onSelect={() => go(`/ict-equipment?q=${encodeURIComponent(q.assetNo)}`)}
              >
                <Monitor />
                <span className="truncate">
                  {q.name} — {q.brand} {q.model}
                </span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">{q.assetNo}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Employees">
            {(employees.data ?? []).map((e) => (
              <CommandItem
                key={e.id}
                value={`employee ${e.employeeNo} ${e.name} ${e.office} ${e.position}`}
                onSelect={() => go(`/employees?q=${encodeURIComponent(e.employeeNo)}`)}
              >
                <User />
                <span className="truncate">{e.name}</span>
                <span className="ml-auto truncate text-xs text-muted-foreground">{e.office}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  )
}
