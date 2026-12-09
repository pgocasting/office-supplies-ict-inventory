import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Download,
  Eye,
  MoreHorizontal,
  Package,
  PackageMinus,
  PackagePlus,
  Pencil,
  Plus,
  Trash2,
  Layers,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { FilterSelect, SearchInput } from '@/components/common/filters'
import { PageHeader } from '@/components/common/page-header'
import { StatCard, StatGrid } from '@/components/common/stat-card'
import { EmptyState } from '@/components/common/states'
import { StatusBadge } from '@/components/common/status-badge'
import { DataTable } from '@/components/data-table'
import { SupplyFormDialog } from '@/components/forms/supply-form-dialog'
import { useAuth } from '@/hooks/use-auth'
import { useAppMutation, useLookups, useSupplies, useTransactions } from '@/hooks/use-data'
import { services } from '@/services'
import { SUPPLY_STATUSES, SUPPLY_STATUS_TONE, TXN_LABEL, supplyStatus } from '@/lib/constants'
import { columnHelper, type Columns } from '@/lib/table'
import { downloadCsv, formatDate, matches, num, today } from '@/lib/util'
import { cn } from '@/lib/utils'
import type { Supply, SupplyStatus } from '@/types'

const STATUS_ORDER: Record<SupplyStatus, number> = { 'Out of Stock': 0, 'In Stock': 1 }

export default function OfficeSuppliesPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { can } = useAuth()
  const supplies = useSupplies()
  const txns = useTransactions()
  const { category, categories } = useLookups()
  // total quantity issued (Stock Out) per item
  const issued = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of txns.data ?? []) if (t.type === 'STOCK_OUT') m.set(t.itemId, (m.get(t.itemId) ?? 0) + t.quantity)
    return m
  }, [txns.data])

  const q = params.get('q') ?? ''
  const status = params.get('status') ?? ''
  const cat = params.get('category') ?? ''
  const setParam = (k: string, v: string) =>
    setParams(
      (p) => {
        if (v) p.set(k, v)
        else p.delete(k)
        return p
      },
      { replace: true },
    )

  const [editing, setEditing] = useState<Supply | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [viewing, setViewing] = useState<Supply | null>(null)
  const [deleting, setDeleting] = useState<Supply | null>(null)

  const remove = useAppMutation((s: Supply) => services.supplies.remove(s.id), {
    success: (_d, s) => `${s.name} deleted`,
    onSuccess: () => setDeleting(null),
  })

  const all = useMemo(() => supplies.data ?? [], [supplies.data])
  const rows = useMemo(
    () =>
      all.filter(
        (s) =>
          matches(q, s.code, s.name, s.description, s.location) &&
          (!status || supplyStatus(s) === status) &&
          (!cat || s.categoryId === cat),
      ),
    [all, q, status, cat],
  )

  const stats = useMemo(() => {
    return {
      count: all.length,
      units: all.reduce((a, s) => a + s.quantity, 0),
      issued: all.reduce((a, s) => a + (issued.get(s.id) ?? 0), 0),
      out: all.filter((s) => supplyStatus(s) === 'Out of Stock').length,
    }
  }, [all, issued])

  const columns = useMemo<Columns<Supply>>(() => {
    const col = columnHelper<Supply>()
    return [
      col.accessor('code', {
        header: 'Item Code',
        sortFn: 'alphanumeric',
        enableHiding: false,
        meta: { className: 'font-mono text-xs whitespace-nowrap' },
      }),
      col.accessor('name', {
        header: 'Item Name',
        sortFn: 'text',
        enableHiding: false,
        cell: ({ row }) => (
          <div className="min-w-44">
            <div className="font-medium">{row.original.name}</div>
            {row.original.description && <div className="text-xs text-muted-foreground">{row.original.description}</div>}
          </div>
        ),
      }),
      col.accessor((s) => category.get(s.categoryId)?.name ?? '—', {
        id: 'category',
        header: 'Category',
        sortFn: 'text',
        meta: { className: 'whitespace-nowrap' },
      }),
      col.accessor('unit', { header: 'Unit', sortFn: 'text' }),
      col.accessor('quantity', {
        header: 'Available Qty',
        sortFn: 'basic',
        meta: { className: 'text-right tabular-nums font-medium', headClassName: 'text-right' },
        cell: ({ getValue }) => num.format(getValue()),
      }),
      col.accessor((s) => issued.get(s.id) ?? 0, {
        id: 'issued',
        header: 'Issued',
        sortFn: 'basic',
        meta: { className: 'text-right tabular-nums text-muted-foreground', headClassName: 'text-right' },
        cell: ({ getValue }) => num.format(getValue()),
      }),
      col.accessor('location', { header: 'Location', sortFn: 'text', meta: { className: 'whitespace-nowrap text-muted-foreground' } }),
      col.accessor((s) => supplyStatus(s), {
        id: 'status',
        header: 'Status',
        sortFn: (a, b) => STATUS_ORDER[supplyStatus(a.original)] - STATUS_ORDER[supplyStatus(b.original)],
        cell: ({ row }) => {
          const st = supplyStatus(row.original)
          return <StatusBadge tone={SUPPLY_STATUS_TONE[st]}>{st}</StatusBadge>
        },
      }),
      col.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        meta: { className: 'w-12 text-right' },
        cell: ({ row }) => {
          const s = row.original
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${s.name}`}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuLabel className="truncate text-xs text-muted-foreground">{s.code}</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => setViewing(s)}>
                  <Eye /> View details
                </DropdownMenuItem>
                {can('inventory.write') && (
                  <DropdownMenuItem
                    onSelect={() => {
                      setEditing(s)
                      setFormOpen(true)
                    }}
                  >
                    <Pencil /> Edit
                  </DropdownMenuItem>
                )}
                {can('transactions.write') && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => navigate(`/stock-in?item=${s.id}`)}>
                      <PackagePlus /> Receive stock
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => navigate(`/stock-out?item=${s.id}`)} disabled={s.quantity <= 0}>
                      <PackageMinus /> Issue
                    </DropdownMenuItem>
                  </>
                )}
                {can('inventory.delete') && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(s)}>
                      <Trash2 /> Delete
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
      }),
    ]
  }, [category, can, navigate, issued])

  const exportCsv = () => {
    downloadCsv(
      `office-supplies-${today()}.csv`,
      rows.map((s) => ({
        'Item Code': s.code,
        'Item Name': s.name,
        Description: s.description,
        Category: category.get(s.categoryId)?.name ?? '',
        Unit: s.unit,
        'Available Qty': s.quantity,
        Issued: issued.get(s.id) ?? 0,
        Status: supplyStatus(s),
        Location: s.location,
      })),
    )
    toast.success(`Exported ${rows.length} items to CSV`)
  }

  const filtered = q || status || cat

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Office Supplies"
        description="Consumable stock, issued quantities and availability"
        actions={
          <>
            <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
              <Download /> Export
            </Button>
            {can('inventory.write') && (
              <Button
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                <Plus /> Add item
              </Button>
            )}
          </>
        }
      />

      <StatGrid className="grid-cols-2 xl:grid-cols-4">
        <StatCard label="Supply items" value={num.format(stats.count)} icon={Package} loading={supplies.isLoading} hint={`${categories.filter((c) => c.type === 'Supply').length} categories`} />
        <StatCard label="Units on hand" value={num.format(stats.units)} icon={Layers} loading={supplies.isLoading} hint="All items combined" />
        <StatCard label="Units issued" value={num.format(stats.issued)} icon={PackageMinus} loading={supplies.isLoading || txns.isLoading} hint="All Stock Out so far" />
        <StatCard label="Out of stock" value={num.format(stats.out)} icon={XCircle} tone="critical" loading={supplies.isLoading} hint="Zero on hand" />
      </StatGrid>

      <Card className="gap-0 overflow-hidden py-0">
        <DataTable
          columns={columns}
          data={rows}
          getRowId={(s) => s.id}
          initialSort={[{ id: 'code', desc: false }]}
          initialHidden={{ location: false }}
          storageKey="supplies"
          itemLabel="items"
          isLoading={supplies.isLoading}
          error={supplies.error}
          onRetry={() => supplies.refetch()}
          onRowClick={setViewing}
          toolbar={
            <>
              <SearchInput value={q} onChange={(v) => setParam('q', v)} placeholder="Search code, name, location…" />
              <FilterSelect
                label="Category"
                allLabel="All categories"
                value={cat}
                onChange={(v) => setParam('category', v)}
                options={categories.filter((c) => c.type === 'Supply').map((c) => ({ value: c.id, label: c.name }))}
              />
              <FilterSelect label="Status" allLabel="All statuses" value={status} onChange={(v) => setParam('status', v)} options={SUPPLY_STATUSES} />
              {filtered && (
                <Button variant="ghost" size="sm" className="h-9 self-start sm:self-auto" onClick={() => setParams({}, { replace: true })}>
                  Clear filters
                </Button>
              )}
            </>
          }
          empty={
            filtered ? (
              <EmptyState
                title="No items match your filters"
                description="Try a different search or clear the filters."
                action={
                  <Button variant="outline" size="sm" onClick={() => setParams({}, { replace: true })}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={Package}
                title="No supply items yet"
                description="Add your first item to start tracking stock."
                action={
                  can('inventory.write') ? (
                    <Button size="sm" onClick={() => setFormOpen(true)}>
                      <Plus /> Add item
                    </Button>
                  ) : undefined
                }
              />
            )
          }
        />
      </Card>

      <SupplyFormDialog open={formOpen} onOpenChange={setFormOpen} supply={editing} />
      <SupplyDetailsSheet
        supply={viewing}
        onOpenChange={(o) => !o && setViewing(null)}
        onEdit={
          can('inventory.write')
            ? (s) => {
                setViewing(null)
                setEditing(s)
                setFormOpen(true)
              }
            : undefined
        }
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? 'item'}?`}
        description="The item is removed from the stock list. Its past transactions stay in the history."
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  )
}

function SupplyDetailsSheet({
  supply,
  onOpenChange,
  onEdit,
}: {
  supply: Supply | null
  onOpenChange: (o: boolean) => void
  onEdit?: (s: Supply) => void
}) {
  const txns = useTransactions()
  const { category, supplier, employee } = useLookups()
  const history = useMemo(
    () =>
      (txns.data ?? [])
        .filter((t) => t.itemId === supply?.id)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 12),
    [txns.data, supply?.id],
  )
  const issuedQty = (txns.data ?? []).filter((t) => t.itemId === supply?.id && t.type === 'STOCK_OUT').reduce((n, t) => n + t.quantity, 0)
  const st = supply ? supplyStatus(supply) : 'In Stock'
  const fields: [string, string][] = supply
    ? [
        ['Category', category.get(supply.categoryId)?.name ?? '—'],
        ['Unit', supply.unit],
        ['Total issued', `${num.format(issuedQty)} ${supply.unit}`],
        ['Preferred supplier', supply.supplierId ? (supplier.get(supply.supplierId)?.name ?? '—') : '—'],
        ['Location', supply.location || '—'],
        ['Last updated', formatDate(supply.updatedAt)],
      ]
    : []

  return (
    <Sheet open={!!supply} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
        {supply && (
          <>
            <SheetHeader className="border-b">
              <p className="font-mono text-xs text-muted-foreground">{supply.code}</p>
              <SheetTitle className="text-lg">{supply.name}</SheetTitle>
              <SheetDescription>{supply.description || 'No description'}</SheetDescription>
              <div className="flex items-center gap-3 pt-2">
                <span className="text-3xl font-semibold tabular-nums">{num.format(supply.quantity)}</span>
                <span className="text-sm text-muted-foreground">{supply.unit} on hand</span>
                <StatusBadge tone={SUPPLY_STATUS_TONE[st]} className="ml-auto">
                  {st}
                </StatusBadge>
              </div>
            </SheetHeader>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 text-sm">
              {fields.map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="truncate font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="border-t p-4">
              <h3 className="mb-3 text-sm font-semibold">Recent movements</h3>
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground">No movements recorded.</p>
              ) : (
                <ul className="space-y-2.5">
                  {history.map((t) => {
                    const inbound = t.type === 'STOCK_IN' || (t.type === 'ADJUSTMENT' && t.quantity > 0)
                    return (
                      <li key={t.id} className="flex items-start gap-3 text-sm">
                        <span
                          className={cn(
                            'mt-0.5 w-12 shrink-0 text-right font-semibold tabular-nums',
                            inbound ? 'ink-good' : 'text-foreground',
                          )}
                        >
                          {inbound ? '+' : '−'}
                          {num.format(Math.abs(t.quantity))}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block">
                            {TXN_LABEL[t.type]} · <span className="font-mono text-xs">{t.refNo}</span>
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {formatDate(t.date)}
                            {t.employeeId && ` · ${employee.get(t.employeeId)?.name ?? t.office}`}
                            {t.supplierId && ` · ${supplier.get(t.supplierId)?.name ?? ''}`}
                          </span>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            {onEdit && (
              <div className="mt-auto border-t p-4">
                <Button variant="outline" className="w-full" onClick={() => onEdit(supply)}>
                  <Pencil /> Edit item
                </Button>
              </div>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
