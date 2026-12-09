import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeftRight, Download } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FilterSelect, SearchInput } from '@/components/common/filters'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState } from '@/components/common/states'
import { TxnTypeBadge } from '@/components/common/txn-type-badge'
import { DataTable } from '@/components/data-table'
import { useLookups, useTransactions } from '@/hooks/use-data'
import { TXN_LABEL, TXN_TYPES, signedQty } from '@/lib/constants'
import { columnHelper, type Columns } from '@/lib/table'
import { downloadCsv, formatDate, formatDateTime, matches, num, today } from '@/lib/util'
import { cn } from '@/lib/utils'
import type { Transaction } from '@/types'

export default function TransactionsPage() {
  const [params, setParams] = useSearchParams()
  const txns = useTransactions()
  const { employee, supplier } = useLookups()
  const [viewing, setViewing] = useState<Transaction | null>(null)

  const q = params.get('q') ?? ''
  const type = params.get('type') ?? ''
  const itemType = params.get('item') ?? ''
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const setParam = (k: string, v: string) =>
    setParams(
      (p) => {
        if (v) p.set(k, v)
        else p.delete(k)
        return p
      },
      { replace: true },
    )

  const rows = useMemo(
    () =>
      (txns.data ?? []).filter((t) => {
        const who = t.employeeId ? employee.get(t.employeeId)?.name : t.supplierId ? supplier.get(t.supplierId)?.name : ''
        return (
          matches(q, t.refNo, t.itemCode, t.itemName, who, t.office, t.remarks) &&
          (!type || t.type === type) &&
          (!itemType || t.itemType === itemType) &&
          (!from || t.date >= from) &&
          (!to || t.date <= to)
        )
      }),
    [txns.data, q, type, itemType, from, to, employee, supplier],
  )

  const columns = useMemo<Columns<Transaction>>(() => {
    const col = columnHelper<Transaction>()
    return [
      col.accessor('date', {
        header: 'Date',
        sortFn: (a, b) => a.original.date.localeCompare(b.original.date) || a.original.createdAt.localeCompare(b.original.createdAt),
        sortDescFirst: true,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ getValue }) => formatDate(getValue()),
      }),
      col.accessor('refNo', { header: 'Reference', sortFn: 'alphanumeric', meta: { className: 'font-mono text-xs whitespace-nowrap' } }),
      col.accessor('type', {
        header: 'Type',
        sortFn: 'text',
        cell: ({ row }) => <TxnTypeBadge type={row.original.type} />,
      }),
      col.accessor('itemName', {
        header: 'Item',
        sortFn: 'text',
        enableHiding: false,
        cell: ({ row }) => (
          <div className="min-w-40">
            <div className="font-medium">{row.original.itemName}</div>
            <div className="font-mono text-xs text-muted-foreground">{row.original.itemCode}</div>
          </div>
        ),
      }),
      col.accessor((t) => signedQty(t), {
        id: 'quantity',
        header: 'Qty',
        sortFn: 'basic',
        meta: { className: 'text-right tabular-nums whitespace-nowrap', headClassName: 'text-right' },
        cell: ({ row }) => {
          const v = signedQty(row.original)
          return (
            <span className={cn('font-medium', v > 0 && 'ink-good')}>
              {v > 0 ? '+' : '−'}
              {num.format(Math.abs(v))} <span className="font-normal text-muted-foreground">{row.original.unit}</span>
            </span>
          )
        },
      }),
      col.accessor(
        (t) => (t.employeeId ? (employee.get(t.employeeId)?.name ?? t.office) : t.supplierId ? (supplier.get(t.supplierId)?.name ?? '') : ''),
        {
          id: 'party',
          header: 'Employee / Supplier',
          sortFn: 'text',
          meta: { label: 'Employee / Supplier' },
          cell: ({ row, getValue }) =>
            getValue() ? (
              <div className="min-w-32">
                <div>{getValue()}</div>
                {row.original.office && <div className="text-xs text-muted-foreground">{row.original.office}</div>}
              </div>
            ) : (
              <span className="text-muted-foreground">—</span>
            ),
        },
      ),
      col.accessor('createdBy', { header: 'Encoded by', sortFn: 'text', meta: { className: 'whitespace-nowrap text-muted-foreground' } }),
      col.accessor('remarks', {
        header: 'Remarks',
        enableSorting: false,
        meta: { className: 'max-w-56 truncate text-muted-foreground' },
      }),
    ]
  }, [employee, supplier])

  const exportCsv = () => {
    downloadCsv(
      `transactions-${today()}.csv`,
      rows.map((t) => ({
        Date: t.date,
        Reference: t.refNo,
        Type: TXN_LABEL[t.type],
        'Item Code': t.itemCode,
        Item: t.itemName,
        Quantity: signedQty(t),
        Unit: t.unit,
        Employee: t.employeeId ? (employee.get(t.employeeId)?.name ?? '') : '',
        Office: t.office,
        Supplier: t.supplierId ? (supplier.get(t.supplierId)?.name ?? '') : '',
        Remarks: t.remarks,
        'Encoded by': t.createdBy,
      })),
    )
    toast.success(`Exported ${rows.length} transactions to CSV`)
  }

  const filtered = q || type || itemType || from || to

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Transactions"
        description="Every stock movement: receipts, issuances, returns and adjustments"
        actions={
          <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
            <Download /> Export
          </Button>
        }
      />
      <Card className="gap-0 overflow-hidden py-0">
        <DataTable
          columns={columns}
          data={rows}
          getRowId={(t) => t.id}
          initialSort={[{ id: 'date', desc: true }]}
          initialHidden={{ createdBy: false, remarks: false }}
          storageKey="transactions"
          itemLabel="transactions"
          pageSize={25}
          isLoading={txns.isLoading}
          error={txns.error}
          onRetry={() => txns.refetch()}
          onRowClick={setViewing}
          toolbar={
            <>
              <SearchInput value={q} onChange={(v) => setParam('q', v)} placeholder="Search transactions…" />
              <FilterSelect
                label="Type"
                allLabel="All types"
                value={type}
                onChange={(v) => setParam('type', v)}
                options={TXN_TYPES.map((t) => ({ value: t, label: TXN_LABEL[t] }))}
              />
              <FilterSelect
                label="Item type"
                allLabel="All items"
                value={itemType}
                onChange={(v) => setParam('item', v)}
                options={[
                  { value: 'supply', label: 'Supplies' },
                  { value: 'equipment', label: 'Equipment' },
                ]}
              />
              <div className="flex items-center gap-2">
                <Label htmlFor="tx-from" className="sr-only">
                  From
                </Label>
                <Input id="tx-from" type="date" value={from} max={to || undefined} onChange={(e) => setParam('from', e.target.value)} className="w-full sm:w-38" aria-label="From date" />
                <span className="text-sm text-muted-foreground">to</span>
                <Label htmlFor="tx-to" className="sr-only">
                  To
                </Label>
                <Input id="tx-to" type="date" value={to} min={from || undefined} onChange={(e) => setParam('to', e.target.value)} className="w-full sm:w-38" aria-label="To date" />
              </div>
              {filtered && (
                <Button variant="ghost" size="sm" className="h-9 self-start sm:self-auto" onClick={() => setParams({}, { replace: true })}>
                  Clear filters
                </Button>
              )}
            </>
          }
          empty={
            <EmptyState
              icon={ArrowLeftRight}
              title={filtered ? 'No transactions match your filters' : 'No transactions yet'}
              description={filtered ? 'Try a wider date range or clear the filters.' : 'Receipts and issuances will appear here.'}
            />
          }
        />
      </Card>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="sm:max-w-lg">
          {viewing && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <TxnTypeBadge type={viewing.type} />
                  <span className="font-mono text-xs text-muted-foreground">{viewing.refNo}</span>
                </div>
                <DialogTitle>{viewing.itemName}</DialogTitle>
                <DialogDescription className="font-mono">{viewing.itemCode}</DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                {(
                  [
                    ['Date', formatDate(viewing.date)],
                    ['Quantity', `${signedQty(viewing) > 0 ? '+' : '−'}${num.format(Math.abs(viewing.quantity))} ${viewing.unit}`],
                    ['Employee', viewing.employeeId ? (employee.get(viewing.employeeId)?.name ?? '—') : '—'],
                    ['Office', viewing.office || '—'],
                    ['Supplier', viewing.supplierId ? (supplier.get(viewing.supplierId)?.name ?? '—') : '—'],
                    ['Encoded by', viewing.createdBy],
                    ['Recorded', formatDateTime(viewing.createdAt)],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{k}</dt>
                    <dd className="truncate font-medium">{v}</dd>
                  </div>
                ))}
                <div className="col-span-2">
                  <dt className="text-xs text-muted-foreground">Remarks</dt>
                  <dd>{viewing.remarks || '—'}</dd>
                </div>
              </dl>
              <DialogFooter>
                <Button variant="outline" onClick={() => setViewing(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
