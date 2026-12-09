import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, Eye, MoreHorizontal, Pencil, Phone, Plus, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { FilterSelect, SearchInput } from '@/components/common/filters'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState } from '@/components/common/states'
import { StatusBadge } from '@/components/common/status-badge'
import { TxnTypeBadge } from '@/components/common/txn-type-badge'
import { DataTable } from '@/components/data-table'
import { EmployeeFormDialog } from '@/components/forms/master-data-dialogs'
import { useAuth } from '@/hooks/use-auth'
import { useAppMutation, useEmployees, useEquipment, useTransactions } from '@/hooks/use-data'
import { services } from '@/services'
import { CONDITION_TONE } from '@/lib/constants'
import { columnHelper, type Columns } from '@/lib/table'
import { downloadCsv, formatDate, initials, matches, num, peso, today } from '@/lib/util'
import type { Employee, Equipment } from '@/types'

export default function EmployeesPage() {
  const [params, setParams] = useSearchParams()
  const { can } = useAuth()
  const employees = useEmployees()
  const equipment = useEquipment()
  const txns = useTransactions()

  const q = params.get('q') ?? ''
  const office = params.get('office') ?? ''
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
  const [editing, setEditing] = useState<Employee | null>(null)
  const [viewing, setViewing] = useState<Employee | null>(null)
  const [deleting, setDeleting] = useState<Employee | null>(null)
  const remove = useAppMutation((e: Employee) => services.employees.remove(e.id), {
    success: (_d, e) => `${e.name} deleted`,
    onSuccess: () => setDeleting(null),
  })

  const held = useMemo(() => {
    const m = new Map<string, Equipment[]>()
    for (const e of equipment.data ?? []) {
      if (e.status === 'Issued' && e.employeeId) m.set(e.employeeId, [...(m.get(e.employeeId) ?? []), e])
    }
    return m
  }, [equipment.data])

  const all = useMemo(() => employees.data ?? [], [employees.data])
  const offices = useMemo(() => [...new Set(all.map((e) => e.office))].sort(), [all])
  const rows = useMemo(
    () =>
      all.filter(
        (e) =>
          matches(q, e.employeeNo, e.name, e.office) &&
          (!office || e.office === office) &&
          (!status || e.status === status),
      ),
    [all, q, office, status],
  )

  const openEdit = (e: Employee | null) => {
    setEditing(e)
    setFormOpen(true)
  }

  const columns = useMemo<Columns<Employee>>(() => {
    const col = columnHelper<Employee>()
    return [
      col.accessor('employeeNo', { header: 'Employee No.', sortFn: 'alphanumeric', meta: { className: 'font-mono text-xs whitespace-nowrap' } }),
      col.accessor('name', {
        header: 'Name',
        sortFn: 'text',
        enableHiding: false,
        cell: ({ row }) => (
          <div className="flex min-w-48 items-center gap-3">
            <Avatar className="size-8">
              <AvatarFallback className="bg-muted text-xs font-medium">{initials(row.original.name)}</AvatarFallback>
            </Avatar>
            <div className="font-medium">{row.original.name}</div>
          </div>
        ),
      }),
      col.accessor('office', { header: 'Office / Department', sortFn: 'text', meta: { label: 'Office', className: 'whitespace-nowrap' } }),
      col.accessor('phone', { header: 'Phone', enableSorting: false, meta: { className: 'whitespace-nowrap text-muted-foreground' }, cell: ({ getValue }) => getValue() || '—' }),
      col.accessor((e) => held.get(e.id)?.length ?? 0, {
        id: 'equipment',
        header: 'Equipment Held',
        sortFn: 'basic',
        sortDescFirst: true,
        meta: { className: 'text-right tabular-nums', headClassName: 'text-right' },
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
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.original.name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setViewing(row.original)}>
                <Eye /> View accountability
              </DropdownMenuItem>
              {can('masterdata.write') && (
                <DropdownMenuItem onSelect={() => openEdit(row.original)}>
                  <Pencil /> Edit
                </DropdownMenuItem>
              )}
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
        ),
      }),
    ]
  }, [held, can])

  const exportCsv = () => {
    downloadCsv(
      `employees-${today()}.csv`,
      rows.map((e) => ({
        'Employee No.': e.employeeNo,
        Name: e.name,
        Office: e.office,
        Phone: e.phone,
        'Equipment Held': held.get(e.id)?.length ?? 0,
        Status: e.status,
      })),
    )
    toast.success(`Exported ${rows.length} employees to CSV`)
  }

  const filtered = q || office || status
  const viewingHeld = viewing ? (held.get(viewing.id) ?? []) : []
  // everything issued to (or returned by) this person, newest first
  const viewingHistory = viewing
    ? (txns.data ?? [])
        .filter((t) => t.employeeId === viewing.id)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    : []

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Employees / End Users"
        description="People who request supplies and hold accountable equipment"
        actions={
          <>
            <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
              <Download /> Export
            </Button>
            {can('masterdata.write') && (
              <Button onClick={() => openEdit(null)}>
                <Plus /> Add employee
              </Button>
            )}
          </>
        }
      />
      <Card className="gap-0 overflow-hidden py-0">
        <DataTable
          columns={columns}
          data={rows}
          getRowId={(e) => e.id}
          initialSort={[{ id: 'name', desc: false }]}
          initialHidden={{ phone: false }}
          storageKey="employees"
          itemLabel="employees"
          isLoading={employees.isLoading}
          error={employees.error}
          onRetry={() => employees.refetch()}
          onRowClick={setViewing}
          toolbar={
            <>
              <SearchInput value={q} onChange={(v) => setParam('q', v)} placeholder="Search name, no., office…" />
              <FilterSelect label="Office" allLabel="All offices" value={office} onChange={(v) => setParam('office', v)} options={offices} className="sm:w-56" />
              <FilterSelect label="Status" allLabel="All statuses" value={status} onChange={(v) => setParam('status', v)} options={['Active', 'Inactive']} className="sm:w-36" />
              {filtered && (
                <Button variant="ghost" size="sm" className="h-9 self-start sm:self-auto" onClick={() => setParams({}, { replace: true })}>
                  Clear filters
                </Button>
              )}
            </>
          }
          empty={<EmptyState icon={Users} title={filtered ? 'No employees match your filters' : 'No employees yet'} />}
        />
      </Card>

      <EmployeeFormDialog open={formOpen} onOpenChange={setFormOpen} employee={editing} />

      <Sheet open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
          {viewing && (
            <>
              <SheetHeader className="border-b">
                <div className="flex items-center gap-3">
                  <Avatar className="size-11">
                    <AvatarFallback className="bg-brand-soft font-semibold text-brand">{initials(viewing.name)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <SheetTitle>{viewing.name}</SheetTitle>
                    <SheetDescription>
                      {viewing.office || 'No office set'}
                    </SheetDescription>
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-sm text-muted-foreground">
                  <span className="font-mono text-xs">{viewing.employeeNo}</span>
                  {viewing.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="size-3.5" /> {viewing.phone}
                    </span>
                  )}
                </div>
              </SheetHeader>
              <div className="p-4">
                <div className="mb-3 flex items-baseline justify-between">
                  <h3 className="text-sm font-semibold">Accountable equipment</h3>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {peso.format(viewingHeld.reduce((a, e) => a + e.cost, 0))}
                  </span>
                </div>
                {viewingHeld.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No equipment issued.</p>
                ) : (
                  <ul className="divide-y rounded-lg border">
                    {viewingHeld.map((e) => (
                      <li key={e.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">
                            {e.name} — {e.brand} {e.model}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">{e.assetNo}</p>
                        </div>
                        <StatusBadge tone={CONDITION_TONE[e.condition]}>{e.condition}</StatusBadge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="border-t p-4">
                <div className="mb-3 flex items-baseline justify-between">
                  <h3 className="text-sm font-semibold">History</h3>
                  <span className="text-sm text-muted-foreground">
                    {viewingHistory.length} {viewingHistory.length === 1 ? 'record' : 'records'}
                  </span>
                </div>
                {txns.isLoading ? (
                  <p className="text-sm text-muted-foreground">Loading…</p>
                ) : viewingHistory.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nothing issued to this person yet.</p>
                ) : (
                  <ul className="divide-y rounded-lg border">
                    {viewingHistory.map((t) => (
                      <li key={t.id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
                        <div className="w-20 shrink-0 text-xs text-muted-foreground tabular-nums">{formatDate(t.date)}</div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{t.itemName}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                            <TxnTypeBadge type={t.type} />
                            <span className="font-mono">{t.refNo}</span>
                          </p>
                        </div>
                        <span className="shrink-0 font-medium tabular-nums">
                          {num.format(t.quantity)} {t.unit}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? 'employee'}?`}
        description="Employees holding equipment can't be deleted. Consider setting them to Inactive to keep their history."
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  )
}
