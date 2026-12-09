import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, MoreHorizontal, Pencil, Plus, Trash2, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { FilterSelect, SearchInput } from '@/components/common/filters'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState } from '@/components/common/states'
import { StatusBadge } from '@/components/common/status-badge'
import { DataTable } from '@/components/data-table'
import { SupplierFormDialog } from '@/components/forms/master-data-dialogs'
import { useAuth } from '@/hooks/use-auth'
import { useAppMutation, useEquipment, useSuppliers, useSupplies, useTransactions } from '@/hooks/use-data'
import { services } from '@/services'
import { columnHelper, type Columns } from '@/lib/table'
import { downloadCsv, formatDate, matches, today } from '@/lib/util'
import type { Supplier } from '@/types'

export default function SuppliersPage() {
  const [params, setParams] = useSearchParams()
  const { can } = useAuth()
  const suppliers = useSuppliers()
  const supplies = useSupplies()
  const equipment = useEquipment()
  const txns = useTransactions()

  const q = params.get('q') ?? ''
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
  const [editing, setEditing] = useState<Supplier | null>(null)
  const [deleting, setDeleting] = useState<Supplier | null>(null)
  const remove = useAppMutation((s: Supplier) => services.suppliers.remove(s.id), {
    success: (_d, s) => `${s.name} deleted`,
    onSuccess: () => setDeleting(null),
  })

  const stats = useMemo(() => {
    const items = new Map<string, number>()
    for (const s of supplies.data ?? []) if (s.supplierId) items.set(s.supplierId, (items.get(s.supplierId) ?? 0) + 1)
    for (const e of equipment.data ?? []) if (e.supplierId) items.set(e.supplierId, (items.get(e.supplierId) ?? 0) + 1)
    const last = new Map<string, string>()
    for (const t of txns.data ?? []) {
      if (t.type === 'STOCK_IN' && t.supplierId && (last.get(t.supplierId) ?? '') < t.date) last.set(t.supplierId, t.date)
    }
    return { items, last }
  }, [supplies.data, equipment.data, txns.data])

  const all = useMemo(() => suppliers.data ?? [], [suppliers.data])
  const rows = useMemo(
    () => all.filter((s) => matches(q, s.name, s.contactPerson, s.email, s.tin, s.address) && (!status || s.status === status)),
    [all, q, status],
  )

  const openEdit = (s: Supplier | null) => {
    setEditing(s)
    setFormOpen(true)
  }

  const columns = useMemo<Columns<Supplier>>(() => {
    const col = columnHelper<Supplier>()
    return [
      col.accessor('name', {
        header: 'Supplier',
        sortFn: 'text',
        enableHiding: false,
        cell: ({ row }) => (
          <div className="min-w-44">
            <div className="font-medium">{row.original.name}</div>
            <div className="text-xs text-muted-foreground">{row.original.address}</div>
          </div>
        ),
      }),
      col.accessor('contactPerson', { header: 'Contact Person', sortFn: 'text', cell: ({ getValue }) => getValue() || '—' }),
      col.accessor('phone', { header: 'Phone', enableSorting: false, meta: { className: 'whitespace-nowrap' }, cell: ({ getValue }) => getValue() || '—' }),
      col.accessor('email', { header: 'Email', sortFn: 'text', meta: { className: 'text-muted-foreground' }, cell: ({ getValue }) => getValue() || '—' }),
      col.accessor('tin', { header: 'TIN', enableSorting: false, meta: { className: 'font-mono text-xs whitespace-nowrap' }, cell: ({ getValue }) => getValue() || '—' }),
      col.accessor((s) => stats.items.get(s.id) ?? 0, {
        id: 'items',
        header: 'Items',
        sortFn: 'basic',
        sortDescFirst: true,
        meta: { className: 'text-right tabular-nums', headClassName: 'text-right' },
      }),
      col.accessor((s) => stats.last.get(s.id) ?? '', {
        id: 'lastDelivery',
        header: 'Last Delivery',
        sortFn: 'basic',
        sortDescFirst: true,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ getValue }) => formatDate(getValue()),
      }),
      col.accessor('status', {
        header: 'Status',
        sortFn: 'text',
        cell: ({ row }) => <StatusBadge tone={row.original.status === 'Active' ? 'good' : 'neutral'}>{row.original.status}</StatusBadge>,
      }),
      col.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        meta: { className: 'w-12 text-right' },
        cell: ({ row }) =>
          can('masterdata.write') ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.original.name}`}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => openEdit(row.original)}>
                  <Pencil /> Edit
                </DropdownMenuItem>
                {can('masterdata.delete') && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(row.original)}>
                      <Trash2 /> Delete
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null,
      }),
    ]
  }, [stats, can])

  const exportCsv = () => {
    downloadCsv(
      `suppliers-${today()}.csv`,
      rows.map((s) => ({
        Supplier: s.name,
        'Contact Person': s.contactPerson,
        Phone: s.phone,
        Email: s.email,
        TIN: s.tin,
        Address: s.address,
        Status: s.status,
      })),
    )
    toast.success(`Exported ${rows.length} suppliers to CSV`)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Suppliers"
        description="Vendors for supplies and equipment"
        actions={
          <>
            <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
              <Download /> Export
            </Button>
            {can('masterdata.write') && (
              <Button onClick={() => openEdit(null)}>
                <Plus /> Add supplier
              </Button>
            )}
          </>
        }
      />
      <Card className="gap-0 overflow-hidden py-0">
        <DataTable
          columns={columns}
          data={rows}
          getRowId={(s) => s.id}
          initialSort={[{ id: 'name', desc: false }]}
          initialHidden={{ email: false }}
          storageKey="suppliers"
          itemLabel="suppliers"
          isLoading={suppliers.isLoading}
          error={suppliers.error}
          onRetry={() => suppliers.refetch()}
          toolbar={
            <>
              <SearchInput value={q} onChange={(v) => setParam('q', v)} placeholder="Search name, contact, TIN…" />
              <FilterSelect label="Status" allLabel="All statuses" value={status} onChange={(v) => setParam('status', v)} options={['Active', 'Inactive']} className="sm:w-36" />
            </>
          }
          empty={<EmptyState icon={Truck} title={q || status ? 'No suppliers match' : 'No suppliers yet'} />}
        />
      </Card>
      <SupplierFormDialog open={formOpen} onOpenChange={setFormOpen} supplier={editing} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? 'supplier'}?`}
        description="Suppliers linked to items can't be deleted; set them to Inactive instead."
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  )
}
