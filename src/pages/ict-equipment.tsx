import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  CheckCircle2,
  Download,
  Eye,
  Monitor,
  MoreHorizontal,
  Pencil,
  Plus,
  Send,
  Trash2,
  Undo2,
  UserCheck,
  Wrench,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { FilterSelect, SearchInput } from '@/components/common/filters'
import { PageHeader } from '@/components/common/page-header'
import { StatCard, StatGrid } from '@/components/common/stat-card'
import { EmptyState } from '@/components/common/states'
import { StatusBadge } from '@/components/common/status-badge'
import { DataTable } from '@/components/data-table'
import { EquipmentFormDialog } from '@/components/forms/equipment-form-dialog'
import { ReturnEquipmentDialog } from '@/components/forms/return-equipment-dialog'
import { useAuth } from '@/hooks/use-auth'
import { useAppMutation, useEquipment, useLookups, useTransactions } from '@/hooks/use-data'
import { services } from '@/services'
import { CONDITIONS, CONDITION_TONE, EQUIPMENT_STATUSES, EQUIPMENT_STATUS_TONE } from '@/lib/constants'
import { columnHelper, type Columns } from '@/lib/table'
import { downloadCsv, formatDate, matches, num, peso, today } from '@/lib/util'
import type { Condition, Equipment } from '@/types'

const CONDITION_ORDER = Object.fromEntries(CONDITIONS.map((c, i) => [c, i])) as Record<Condition, number>

export default function IctEquipmentPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { can } = useAuth()
  const equipment = useEquipment()
  const { category, categories, employee } = useLookups()

  const q = params.get('q') ?? ''
  const cat = params.get('category') ?? ''
  const condition = params.get('condition') ?? ''
  const status = params.get('status') ?? ''
  const setParam = (k: string, v: string) =>
    setParams(
      (p) => {
        if (v) p.set(k, v)
        else p.delete(k)
        return p
      },
      { replace: true },
    )

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Equipment | null>(null)
  const [viewing, setViewing] = useState<Equipment | null>(null)
  const [returning, setReturning] = useState<Equipment | null>(null)
  const [deleting, setDeleting] = useState<Equipment | null>(null)

  const remove = useAppMutation((e: Equipment) => services.equipment.remove(e.id), {
    success: (_d, e) => `${e.assetNo} deleted`,
    onSuccess: () => setDeleting(null),
  })

  const all = useMemo(() => equipment.data ?? [], [equipment.data])
  const rows = useMemo(
    () =>
      all.filter((e) => {
        const holder = e.employeeId ? employee.get(e.employeeId)?.name : ''
        return (
          matches(q, e.assetNo, e.name, e.brand, e.model, e.serialNo, holder, e.location) &&
          (!cat || e.categoryId === cat) &&
          (!condition || e.condition === condition) &&
          (!status || e.status === status)
        )
      }),
    [all, q, cat, condition, status, employee],
  )

  const stats = useMemo(
    () => ({
      total: all.filter((e) => e.status !== 'Disposed').length,
      issued: all.filter((e) => e.status === 'Issued').length,
      available: all.filter((e) => e.status === 'Available').length,
      repair: all.filter((e) => (e.condition === 'For Repair' || e.condition === 'Damaged') && e.status !== 'Disposed').length,
    }),
    [all],
  )

  const openEdit = (e: Equipment | null) => {
    setEditing(e)
    setFormOpen(true)
  }

  const columns = useMemo<Columns<Equipment>>(() => {
    const col = columnHelper<Equipment>()
    return [
      col.accessor('assetNo', {
        header: 'Asset Number',
        sortFn: 'alphanumeric',
        enableHiding: false,
        meta: { className: 'font-mono text-xs whitespace-nowrap' },
      }),
      col.accessor('name', {
        header: 'Item Name',
        sortFn: 'text',
        enableHiding: false,
        cell: ({ row }) => (
          <div className="min-w-36">
            <div className="font-medium">{row.original.name}</div>
            <div className="text-xs text-muted-foreground">{category.get(row.original.categoryId)?.name}</div>
          </div>
        ),
      }),
      col.accessor('brand', { header: 'Brand', sortFn: 'text' }),
      col.accessor('model', { header: 'Model', sortFn: 'text', meta: { className: 'whitespace-nowrap' } }),
      col.accessor('serialNo', {
        header: 'Serial Number',
        enableSorting: false,
        meta: { className: 'font-mono text-xs text-muted-foreground' },
        cell: ({ getValue }) => getValue() || '—',
      }),
      col.accessor('acquisitionDate', {
        header: 'Acquisition Date',
        sortFn: 'basic',
        sortDescFirst: true,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ getValue }) => formatDate(getValue()),
      }),
      col.accessor('cost', {
        header: 'Cost',
        sortFn: 'basic',
        sortDescFirst: true,
        meta: { className: 'text-right tabular-nums whitespace-nowrap', headClassName: 'text-right' },
        cell: ({ getValue }) => peso.format(getValue()),
      }),
      col.accessor('condition', {
        header: 'Condition',
        sortFn: (a, b) => CONDITION_ORDER[a.original.condition] - CONDITION_ORDER[b.original.condition],
        cell: ({ row }) => <StatusBadge tone={CONDITION_TONE[row.original.condition]}>{row.original.condition}</StatusBadge>,
      }),
      col.accessor((e) => (e.employeeId ? (employee.get(e.employeeId)?.name ?? '') : ''), {
        id: 'employee',
        header: 'Assigned Employee',
        sortFn: 'text',
        cell: ({ row }) => {
          const emp = row.original.employeeId ? employee.get(row.original.employeeId) : undefined
          return emp ? (
            <div className="min-w-32">
              <div>{emp.name}</div>
              <div className="text-xs text-muted-foreground">{emp.office}</div>
            </div>
          ) : (
            <span className="text-muted-foreground">—</span>
          )
        },
      }),
      col.accessor('location', { header: 'Location', sortFn: 'text', meta: { className: 'whitespace-nowrap text-muted-foreground' } }),
      col.accessor('status', {
        header: 'Status',
        sortFn: 'text',
        cell: ({ row }) => <StatusBadge tone={EQUIPMENT_STATUS_TONE[row.original.status]}>{row.original.status}</StatusBadge>,
      }),
      col.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        meta: { className: 'w-12 text-right' },
        cell: ({ row }) => {
          const e = row.original
          const issuable = e.status === 'Available' && e.condition !== 'Damaged' && e.condition !== 'For Repair'
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${e.assetNo}`}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuLabel className="font-mono text-xs text-muted-foreground">{e.assetNo}</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => setViewing(e)}>
                  <Eye /> View details
                </DropdownMenuItem>
                {can('inventory.write') && (
                  <DropdownMenuItem onSelect={() => openEdit(e)}>
                    <Pencil /> Edit
                  </DropdownMenuItem>
                )}
                {can('transactions.write') && (
                  <>
                    <DropdownMenuSeparator />
                    {e.status === 'Issued' ? (
                      <DropdownMenuItem onSelect={() => setReturning(e)}>
                        <Undo2 /> Return
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem disabled={!issuable} onSelect={() => navigate(`/stock-out?tab=equipment&equipment=${e.id}`)}>
                        <Send /> Issue
                      </DropdownMenuItem>
                    )}
                  </>
                )}
                {can('inventory.delete') && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" disabled={e.status === 'Issued'} onSelect={() => setDeleting(e)}>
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
  }, [category, employee, can, navigate])

  const exportCsv = () => {
    downloadCsv(
      `ict-equipment-${today()}.csv`,
      rows.map((e) => ({
        'Asset Number': e.assetNo,
        'Item Name': e.name,
        Category: category.get(e.categoryId)?.name ?? '',
        Brand: e.brand,
        Model: e.model,
        'Serial Number': e.serialNo,
        'Acquisition Date': e.acquisitionDate,
        Cost: e.cost,
        Condition: e.condition,
        'Assigned Employee': e.employeeId ? (employee.get(e.employeeId)?.name ?? '') : '',
        Office: e.employeeId ? (employee.get(e.employeeId)?.office ?? '') : '',
        Status: e.status,
        Location: e.location,
        Remarks: e.remarks,
      })),
    )
    toast.success(`Exported ${rows.length} records to CSV`)
  }

  const filtered = q || cat || condition || status

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="ICT Equipment"
        description="Computers, printers, network and other ICT assets"
        actions={
          <>
            <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
              <Download /> Export
            </Button>
            {can('inventory.write') && (
              <Button onClick={() => openEdit(null)}>
                <Plus /> Add equipment
              </Button>
            )}
          </>
        }
      />

      <StatGrid className="grid-cols-2 xl:grid-cols-4">
        <StatCard label="Equipment in service" value={num.format(stats.total)} icon={Monitor} loading={equipment.isLoading} hint="Excludes disposed units" />
        <StatCard label="Issued" value={num.format(stats.issued)} icon={UserCheck} loading={equipment.isLoading} hint="With accountable employees" />
        <StatCard label="Available" value={num.format(stats.available)} icon={CheckCircle2} tone="good" loading={equipment.isLoading} hint="In the stockroom" />
        <StatCard label="Damaged / for repair" value={num.format(stats.repair)} icon={Wrench} tone="serious" loading={equipment.isLoading} hint="Needs attention" />
      </StatGrid>

      <Card className="gap-0 overflow-hidden py-0">
        <DataTable
          columns={columns}
          data={rows}
          getRowId={(e) => e.id}
          initialSort={[{ id: 'assetNo', desc: false }]}
          initialHidden={{ cost: false, location: false }}
          storageKey="equipment"
          itemLabel="units"
          isLoading={equipment.isLoading}
          error={equipment.error}
          onRetry={() => equipment.refetch()}
          onRowClick={setViewing}
          toolbar={
            <>
              <SearchInput value={q} onChange={(v) => setParam('q', v)} placeholder="Search equipment…" />
              <FilterSelect
                label="Category"
                allLabel="All categories"
                value={cat}
                onChange={(v) => setParam('category', v)}
                options={categories.filter((c) => c.type === 'Equipment').map((c) => ({ value: c.id, label: c.name }))}
              />
              <FilterSelect label="Condition" allLabel="All conditions" value={condition} onChange={(v) => setParam('condition', v)} options={CONDITIONS} className="sm:w-40" />
              <FilterSelect label="Status" allLabel="All statuses" value={status} onChange={(v) => setParam('status', v)} options={EQUIPMENT_STATUSES} className="sm:w-40" />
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
                title="No equipment matches your filters"
                description="Try a different search or clear the filters."
                action={
                  <Button variant="outline" size="sm" onClick={() => setParams({}, { replace: true })}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState icon={Monitor} title="No equipment yet" description="Add equipment to start tracking accountability." />
            )
          }
        />
      </Card>

      <EquipmentFormDialog open={formOpen} onOpenChange={setFormOpen} equipment={editing} />
      <EquipmentViewDialog
        equipment={viewing}
        onOpenChange={(o) => !o && setViewing(null)}
        onEdit={can('inventory.write') ? (e) => (setViewing(null), openEdit(e)) : undefined}
      />
      <ReturnEquipmentDialog equipment={returning} onOpenChange={(o) => !o && setReturning(null)} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.assetNo ?? 'equipment'}?`}
        description="This removes the equipment record. Its issuance history stays under Transactions."
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  )
}

function EquipmentViewDialog({
  equipment: e,
  onOpenChange,
  onEdit,
}: {
  equipment: Equipment | null
  onOpenChange: (o: boolean) => void
  onEdit?: (e: Equipment) => void
}) {
  const txns = useTransactions()
  const { category, supplier, employee } = useLookups()
  const history = useMemo(
    () =>
      (txns.data ?? [])
        .filter((t) => t.itemId === e?.id)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [txns.data, e?.id],
  )
  const holder = e?.employeeId ? employee.get(e.employeeId) : undefined
  const fields: [string, string][] = e
    ? [
        ['Category', category.get(e.categoryId)?.name ?? '—'],
        ['Brand', e.brand],
        ['Model', e.model],
        ['Serial number', e.serialNo || '—'],
        ['Acquisition date', formatDate(e.acquisitionDate)],
        ['Acquisition cost', peso.format(e.cost)],
        ['Supplier', e.supplierId ? (supplier.get(e.supplierId)?.name ?? '—') : '—'],
        ['Location', e.location || '—'],
      ]
    : []

  return (
    <Dialog open={!!e} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        {e && (
          <>
            <DialogHeader>
              <p className="font-mono text-xs text-muted-foreground">{e.assetNo}</p>
              <DialogTitle>
                {e.name} — {e.brand} {e.model}
              </DialogTitle>
              <DialogDescription asChild>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <StatusBadge tone={EQUIPMENT_STATUS_TONE[e.status]}>{e.status}</StatusBadge>
                  <StatusBadge tone={CONDITION_TONE[e.condition]}>{e.condition}</StatusBadge>
                </div>
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-lg border bg-muted/40 p-3 text-sm">
              <p className="text-xs text-muted-foreground">Accountable employee</p>
              {holder ? (
                <p className="font-medium">
                  {holder.name} <span className="font-normal text-muted-foreground">· {holder.position}, {holder.office}</span>
                </p>
              ) : (
                <p className="text-muted-foreground">Not issued</p>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
              {fields.map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="truncate font-medium" title={v}>
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
            {e.remarks && (
              <p className="text-sm">
                <span className="text-muted-foreground">Remarks: </span>
                {e.remarks}
              </p>
            )}

            <Separator />
            <div>
              <h3 className="mb-2 text-sm font-semibold">Issuance history</h3>
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground">Never issued.</p>
              ) : (
                <ol className="relative space-y-3 border-l pl-4">
                  {history.map((t) => (
                    <li key={t.id} className="relative text-sm">
                      <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-background bg-brand" aria-hidden="true" />
                      <p>
                        <span className="font-medium">{t.type === 'EQUIPMENT_ISSUE' ? 'Issued to' : 'Returned by'}</span>{' '}
                        {t.employeeId ? (employee.get(t.employeeId)?.name ?? t.office) : '—'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(t.date)} · <span className="font-mono">{t.refNo}</span>
                        {t.remarks && ` · ${t.remarks}`}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              {onEdit && (
                <Button onClick={() => onEdit(e)}>
                  <Pencil /> Edit
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
