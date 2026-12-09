import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ClipboardList,
  Download,
  FileSpreadsheet,
  Monitor,
  PenLine,
  Printer,
  Send,
  SlidersHorizontal,
  UserCheck,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { FilterSelect } from '@/components/common/filters'
import { PageHeader } from '@/components/common/page-header'
import { ErrorState } from '@/components/common/states'
import { useAuth } from '@/hooks/use-auth'
import { useEquipment, useLookups, useSettings, useSupplies, useTransactions } from '@/hooks/use-data'
import { CONDITIONS, EQUIPMENT_STATUSES, signedQty, supplyStatus } from '@/lib/constants'
import { downloadCsv, formatDate, num, peso, today } from '@/lib/util'
import { cn } from '@/lib/utils'
import type { Supply, Transaction } from '@/types'

type ReportKey = 'equipment' | 'accountability' | 'count' | 'issued' | 'card' | 'reorder'

const REPORTS: { key: ReportKey; label: string; desc: string; icon: LucideIcon }[] = [
  { key: 'equipment', label: 'ICT Equipment Inventory', desc: 'All equipment with condition, status and cost', icon: Monitor },
  { key: 'accountability', label: 'Equipment Accountability', desc: 'Equipment held per employee (PAR)', icon: UserCheck },
  { key: 'count', label: 'Physical Count of Supplies', desc: 'Balance of every item as of a date', icon: ClipboardList },
  { key: 'issued', label: 'Supplies Issued', desc: 'Issuances (RIS) within a date range', icon: Send },
  { key: 'card', label: 'Stock Card', desc: 'One item’s receipts, issuances and balance', icon: FileSpreadsheet },
  { key: 'reorder', label: 'Reorder Report', desc: 'Low and out-of-stock items to purchase', icon: AlertTriangle },
]

type Cell = string | number
interface Col {
  label: string
  kind?: 'num' | 'money' | 'mono' | 'date'
}
interface ReportData {
  title: string
  period: string
  cols: Col[]
  rows: Cell[][]
  footer?: Cell[]
  summary: { label: string; value: string }[]
  empty: string
  filename: string
}

const firstOfMonth = () => today().slice(0, 8) + '01'

/** Quantity on hand at the end of `date`, worked back from the current balance. */
function balanceAsOf(s: Supply, txns: Transaction[], date: string) {
  let q = s.quantity
  for (const t of txns) if (t.itemId === s.id && t.date > date) q -= signedQty(t)
  return q
}

function prevDay(iso: string) {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function display(v: Cell | undefined, col: Col) {
  if (v === '' || v === null || v === undefined) return ''
  switch (col.kind) {
    case 'money':
      return peso.format(Number(v))
    case 'num':
      return num.format(Number(v))
    case 'date':
      return formatDate(String(v))
    default:
      return String(v)
  }
}

export default function ReportsPage() {
  const { can } = useAuth()
  const supplies = useSupplies()
  const equipment = useEquipment()
  const txnsQ = useTransactions()
  const settingsQ = useSettings()
  const { category, categories, employee, employees, supplier } = useLookups()

  const [report, setReport] = useState<ReportKey>('equipment')
  const [office, setOffice] = useState('')
  const [status, setStatus] = useState('')
  const [condition, setCondition] = useState('')
  const [cat, setCat] = useState('')
  const [empId, setEmpId] = useState('')
  const [asOf, setAsOf] = useState(today())
  const [from, setFrom] = useState(firstOfMonth())
  const [to, setTo] = useState(today())
  const [itemId, setItemId] = useState('')

  const sup = useMemo(() => supplies.data ?? [], [supplies.data])
  const eqs = useMemo(() => equipment.data ?? [], [equipment.data])
  const txns = useMemo(() => txnsQ.data ?? [], [txnsQ.data])
  const settings = settingsQ.data
  const offices = useMemo(() => [...new Set(employees.map((e) => e.office))].sort(), [employees])
  const sortedSupplies = useMemo(() => [...sup].sort((a, b) => a.code.localeCompare(b.code)), [sup])
  const cardItem = sup.find((s) => s.id === itemId) ?? sortedSupplies[0]

  const data: ReportData = useMemo(() => {
    const holder = (id: string | null) => (id ? employee.get(id) : undefined)

    if (report === 'equipment') {
      const list = eqs
        .filter((e) => (!cat || e.categoryId === cat) && (!condition || e.condition === condition) && (!status || e.status === status))
        .sort((a, b) => a.assetNo.localeCompare(b.assetNo))
      const total = list.reduce((s, e) => s + e.cost, 0)
      const scope = [category.get(cat)?.name, condition, status].filter(Boolean).join(' · ')
      return {
        title: 'Inventory Report of ICT Equipment',
        period: `As of ${formatDate(today())}${scope ? ` · ${scope}` : ''}`,
        cols: [
          { label: 'Asset No.', kind: 'mono' },
          { label: 'Item' },
          { label: 'Brand / Model' },
          { label: 'Serial No.', kind: 'mono' },
          { label: 'Accountable' },
          { label: 'Date Acquired', kind: 'date' },
          { label: 'Condition' },
          { label: 'Status' },
          { label: 'Cost', kind: 'money' },
        ],
        rows: list.map((e) => [
          e.assetNo, e.name, `${e.brand} ${e.model}`, e.serialNo, holder(e.employeeId)?.name ?? '', e.acquisitionDate, e.condition, e.status, e.cost,
        ]),
        footer: ['Total', '', '', '', '', '', '', `${list.length} units`, total],
        summary: [
          { label: 'Units', value: num.format(list.length) },
          { label: 'Total cost', value: peso.format(total) },
          ...EQUIPMENT_STATUSES.map((st) => ({ label: st, value: num.format(list.filter((e) => e.status === st).length) })),
        ],
        empty: 'No equipment matches the selected filters.',
        filename: `ict-equipment-inventory-${today()}.csv`,
      }
    }

    if (report === 'accountability') {
      const list = eqs
        .filter((e) => e.status === 'Issued' && e.employeeId)
        .map((e) => ({ e, emp: holder(e.employeeId)! }))
        .filter(({ emp }) => emp && (!empId || emp.id === empId) && (!office || emp.office === office))
        .sort((a, b) => a.emp.office.localeCompare(b.emp.office) || a.emp.name.localeCompare(b.emp.name) || a.e.assetNo.localeCompare(b.e.assetNo))
      const issuedOn = new Map<string, string>()
      for (const t of txns) if (t.type === 'EQUIPMENT_ISSUE' && (issuedOn.get(t.itemId) ?? '') < t.date) issuedOn.set(t.itemId, t.date)
      const total = list.reduce((s, x) => s + x.e.cost, 0)
      const people = new Set(list.map((x) => x.emp.id))
      return {
        title: 'Equipment Accountability Report',
        period: `As of ${formatDate(today())}${empId ? ` · ${employee.get(empId)?.name}` : office ? ` · ${office}` : ''}`,
        cols: [
          { label: 'Employee' },
          { label: 'Office' },
          { label: 'Asset No.', kind: 'mono' },
          { label: 'Item' },
          { label: 'Serial No.', kind: 'mono' },
          { label: 'Date Issued', kind: 'date' },
          { label: 'Condition' },
          { label: 'Cost', kind: 'money' },
        ],
        rows: list.map(({ e, emp }) => [
          emp.name, emp.office, e.assetNo, `${e.name} — ${e.brand} ${e.model}`, e.serialNo, issuedOn.get(e.id) ?? '', e.condition, e.cost,
        ]),
        footer: ['Total', '', '', '', '', '', `${list.length} units`, total],
        summary: [
          { label: 'Employees', value: num.format(people.size) },
          { label: 'Units issued', value: num.format(list.length) },
          { label: 'Total cost', value: peso.format(total) },
        ],
        empty: 'No equipment is issued to the selected employee or office.',
        filename: `equipment-accountability-${today()}.csv`,
      }
    }

    if (report === 'count') {
      const list = sortedSupplies
        .filter((s) => !cat || s.categoryId === cat)
        .map((s) => {
          const bal = balanceAsOf(s, txns, asOf)
          return { s, bal, level: supplyStatus({ quantity: bal, reorderLevel: s.reorderLevel }) }
        })
      return {
        title: 'Report on the Physical Count of Supplies',
        period: `As of ${formatDate(asOf)}${cat ? ` · ${category.get(cat)?.name}` : ''}`,
        cols: [
          { label: 'Item Code', kind: 'mono' },
          { label: 'Item' },
          { label: 'Unit' },
          { label: 'Balance', kind: 'num' },
          { label: 'Remarks' },
        ],
        rows: list.map(({ s, bal, level }) => [s.code, s.name, s.unit, bal, level === 'In Stock' ? '' : level]),
        summary: [
          { label: 'Items', value: num.format(list.length) },
          { label: 'Low stock', value: num.format(list.filter((x) => x.level === 'Low Stock').length) },
          { label: 'Out of stock', value: num.format(list.filter((x) => x.level === 'Out of Stock').length) },
        ],
        empty: 'No supply items to report.',
        filename: `supplies-physical-count-${asOf}.csv`,
      }
    }

    if (report === 'issued') {
      const list = txns
        .filter((t) => t.type === 'STOCK_OUT' && t.date >= from && t.date <= to && (!office || t.office === office))
        .sort((a, b) => a.date.localeCompare(b.date) || a.refNo.localeCompare(b.refNo))
      const rows = list.map((t) => [t.date, t.refNo, holder(t.employeeId)?.name ?? '', t.office, t.itemCode, t.itemName, t.unit, t.quantity] as Cell[])
      const totalQty = list.reduce((a, t) => a + t.quantity, 0)
      return {
        title: 'Report of Supplies and Materials Issued',
        period: `For the period ${formatDate(from)} – ${formatDate(to)}${office ? ` · ${office}` : ''}`,
        cols: [
          { label: 'Date', kind: 'date' },
          { label: 'RIS No.', kind: 'mono' },
          { label: 'Requested by' },
          { label: 'Office' },
          { label: 'Item Code', kind: 'mono' },
          { label: 'Item' },
          { label: 'Unit' },
          { label: 'Qty', kind: 'num' },
        ],
        rows,
        footer: ['Total', '', '', '', '', '', '', totalQty],
        summary: [
          { label: 'RIS documents', value: num.format(new Set(list.map((t) => t.refNo)).size) },
          { label: 'Offices served', value: num.format(new Set(list.map((t) => t.office)).size) },
          { label: 'Total quantity', value: num.format(totalQty) },
        ],
        empty: 'No issuances in this period.',
        filename: `supplies-issued-${from}-to-${to}.csv`,
      }
    }

    if (report === 'reorder') {
      const list = sortedSupplies
        .filter((s) => s.quantity <= s.reorderLevel && (!cat || s.categoryId === cat))
        .map((s) => ({ s, order: Math.max(s.reorderLevel * 2 - s.quantity, 1) }))
      return {
        title: 'Reorder Report — Supplies for Purchase',
        period: `As of ${formatDate(today())}${cat ? ` · ${category.get(cat)?.name}` : ''}`,
        cols: [
          { label: 'Item Code', kind: 'mono' },
          { label: 'Item' },
          { label: 'Unit' },
          { label: 'On Hand', kind: 'num' },
          { label: 'Reorder Level', kind: 'num' },
          { label: 'Suggested Qty', kind: 'num' },
          { label: 'Preferred Supplier' },
        ],
        rows: list.map(({ s, order }) => [
          s.code, s.name, s.unit, s.quantity, s.reorderLevel, order, s.supplierId ? (supplier.get(s.supplierId)?.name ?? '') : '',
        ]),
        summary: [
          { label: 'Items to reorder', value: num.format(list.length) },
          { label: 'Out of stock', value: num.format(list.filter((x) => x.s.quantity <= 0).length) },
        ],
        empty: 'Every item is above its reorder level.',
        filename: `reorder-report-${today()}.csv`,
      }
    }

    // stock card
    const s = cardItem
    if (!s) return { title: 'Stock Card', period: '', cols: [], rows: [], summary: [], empty: 'Add a supply item first.', filename: 'stock-card.csv' }
    const opening = balanceAsOf(s, txns, prevDay(from))
    let bal = opening
    let rin = 0
    let rout = 0
    const moves = txns
      .filter((t) => t.itemId === s.id && t.date >= from && t.date <= to)
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    const rows: Cell[][] = [[from, '', 'Balance forward', '', '', opening]]
    for (const t of moves) {
      const d = signedQty(t)
      bal += d
      if (d > 0) rin += d
      else rout -= d
      const party =
        t.type === 'ADJUSTMENT' ? t.remarks : t.supplierId ? (supplier.get(t.supplierId)?.name ?? '') : `${holder(t.employeeId)?.name ?? ''} · ${t.office}`
      rows.push([t.date, t.refNo, party, d > 0 ? d : '', d < 0 ? -d : '', bal])
    }
    return {
      title: 'Stock Card',
      period: `${s.code} · ${s.name} (${s.unit}) · ${formatDate(from)} – ${formatDate(to)}`,
      cols: [
        { label: 'Date', kind: 'date' },
        { label: 'Reference', kind: 'mono' },
        { label: 'Supplier / Requested by' },
        { label: 'Receipt Qty', kind: 'num' },
        { label: 'Issue Qty', kind: 'num' },
        { label: 'Balance', kind: 'num' },
      ],
      rows,
      footer: ['Total', '', '', rin, rout, bal],
      summary: [
        { label: 'Beginning balance', value: `${num.format(opening)} ${s.unit}` },
        { label: 'Received', value: `${num.format(rin)} ${s.unit}` },
        { label: 'Issued', value: `${num.format(rout)} ${s.unit}` },
        { label: 'Ending balance', value: `${num.format(bal)} ${s.unit}` },
      ],
      empty: '',
      filename: `stock-card-${s.code}-${from}-to-${to}.csv`,
    }
  }, [report, eqs, txns, sortedSupplies, cardItem, cat, condition, status, empId, office, asOf, from, to, category, employee, supplier])

  const exportCsv = () => {
    const rows = [...data.rows, ...(data.footer ? [data.footer] : [])]
    downloadCsv(data.filename, rows.map((r) => Object.fromEntries(data.cols.map((c, i) => [c.label, r[i] ?? '']))))
    toast.success('Report exported to CSV')
  }

  const pick = (k: ReportKey) => {
    setReport(k)
    setOffice('')
    setCat('')
  }

  const loading = supplies.isLoading || equipment.isLoading || txnsQ.isLoading || settingsQ.isLoading
  const error = supplies.error ?? equipment.error ?? txnsQ.error ?? settingsQ.error
  const supplyCats = categories.filter((c) => c.type === 'Supply').map((c) => ({ value: c.id, label: c.name }))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="print:hidden"
        title="Reports"
        description="Printable reports for ICT equipment and office supplies"
        actions={
          <>
            {can('settings.manage') && (
              <Button variant="outline" asChild>
                <Link to="/settings?tab=signatories">
                  <PenLine /> Signatories
                </Link>
              </Button>
            )}
            <Button variant="outline" onClick={exportCsv} disabled={!data.rows.length || loading}>
              <Download /> Export CSV
            </Button>
            <Button onClick={() => window.print()} disabled={loading || !!error}>
              <Printer /> Print / Save PDF
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 print:hidden">
        {REPORTS.map((r) => {
          const active = report === r.key
          return (
            <button
              key={r.key}
              type="button"
              aria-pressed={active}
              onClick={() => pick(r.key)}
              className={cn(
                'flex items-start gap-3 rounded-xl border bg-card p-4 text-left shadow-xs transition-colors hover:border-primary/50',
                active && 'border-primary bg-brand-soft ring-1 ring-primary',
              )}
            >
              <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground', active && 'bg-primary text-primary-foreground')}>
                <r.icon className="size-4" />
              </span>
              <span className="grid gap-0.5">
                <span className={cn('text-sm font-semibold', active && 'text-brand')}>{r.label}</span>
                <span className="text-xs text-muted-foreground">{r.desc}</span>
              </span>
            </button>
          )
        })}
      </div>

      <Card className="flex-row flex-wrap items-end gap-3 px-4 py-4 print:hidden">
        <span className="flex items-center gap-1.5 self-center text-sm font-medium text-muted-foreground">
          <SlidersHorizontal className="size-4" /> Filters
        </span>
        {report === 'equipment' && (
          <>
            <LabeledFilter label="Category">
              <FilterSelect
                label="Category"
                allLabel="All categories"
                value={cat}
                onChange={setCat}
                options={categories.filter((c) => c.type === 'Equipment').map((c) => ({ value: c.id, label: c.name }))}
              />
            </LabeledFilter>
            <LabeledFilter label="Condition">
              <FilterSelect label="Condition" allLabel="All conditions" value={condition} onChange={setCondition} options={CONDITIONS} />
            </LabeledFilter>
            <LabeledFilter label="Status">
              <FilterSelect label="Status" allLabel="All statuses" value={status} onChange={setStatus} options={EQUIPMENT_STATUSES} />
            </LabeledFilter>
          </>
        )}
        {report === 'accountability' && (
          <>
            <LabeledFilter label="Office">
              <FilterSelect label="Office" allLabel="All offices" value={office} onChange={(v) => (setOffice(v), setEmpId(''))} options={offices} className="sm:w-56" />
            </LabeledFilter>
            <LabeledFilter label="Employee">
              <FilterSelect
                label="Employee"
                allLabel="All employees"
                value={empId}
                onChange={setEmpId}
                options={employees.filter((e) => !office || e.office === office).map((e) => ({ value: e.id, label: e.name }))}
                className="sm:w-56"
              />
            </LabeledFilter>
          </>
        )}
        {(report === 'count' || report === 'reorder') && (
          <>
            {report === 'count' && <DateField id="asOf" label="As of" value={asOf} max={today()} onChange={setAsOf} />}
            <LabeledFilter label="Category">
              <FilterSelect label="Category" allLabel="All categories" value={cat} onChange={setCat} options={supplyCats} />
            </LabeledFilter>
          </>
        )}
        {report === 'card' && sortedSupplies.length > 0 && (
          <LabeledFilter label="Item">
            <FilterSelect
              label="Item"
              className="sm:w-80"
              value={cardItem?.id ?? ''}
              onChange={setItemId}
              options={sortedSupplies.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }))}
            />
          </LabeledFilter>
        )}
        {(report === 'issued' || report === 'card') && (
          <>
            <DateField id="from" label="From" value={from} max={to} onChange={setFrom} />
            <DateField id="to" label="To" value={to} min={from} max={today()} onChange={setTo} />
          </>
        )}
        {report === 'issued' && (
          <LabeledFilter label="Office">
            <FilterSelect label="Office" allLabel="All offices" value={office} onChange={setOffice} options={offices} className="sm:w-56" />
          </LabeledFilter>
        )}
      </Card>

      {error ? (
        <Card>
          <ErrorState error={error} onRetry={() => [supplies, equipment, txnsQ, settingsQ].forEach((q) => q.refetch())} />
        </Card>
      ) : loading ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : (
        <Card className="paper gap-0 px-6 py-8 sm:px-10">
          <header className="paper-head">
            {settings?.agencyName && <div className="paper-agency">{settings.agencyName}</div>}
            {settings?.officeName && <div className="paper-office">{settings.officeName}</div>}
            <h2>{data.title}</h2>
            <p className="text-muted-foreground">{data.period}</p>
          </header>

          {data.summary.length > 0 && (
            <dl className="paper-summary">
              {data.summary.map((x) => (
                <div key={x.label}>
                  <dt>{x.label}</dt>
                  <dd>{x.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="overflow-x-auto">
            <table className="report-table">
              <thead>
                <tr>
                  {data.cols.map((c) => (
                    <th key={c.label} className={c.kind === 'num' || c.kind === 'money' ? 'num' : ''}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r, i) => (
                  <tr key={i}>
                    {data.cols.map((c, j) => (
                      <td
                        key={j}
                        className={c.kind === 'num' || c.kind === 'money' ? 'num' : c.kind === 'mono' ? 'mono' : c.kind === 'date' ? 'whitespace-nowrap' : ''}
                      >
                        {display(r[j], c)}
                      </td>
                    ))}
                  </tr>
                ))}
                {data.rows.length === 0 && (
                  <tr>
                    <td colSpan={data.cols.length || 1} className="py-8 text-center text-muted-foreground">
                      {data.empty}
                    </td>
                  </tr>
                )}
              </tbody>
              {data.footer && data.rows.length > 0 && (
                <tfoot>
                  <tr>
                    {data.cols.map((c, j) => (
                      <td key={j} className={c.kind === 'num' || c.kind === 'money' ? 'num' : ''}>
                        {display(data.footer![j], c)}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          <footer className="signatures">
            <div>
              <span className="text-xs text-muted-foreground">Prepared by:</span>
              <div className="sig-name">{settings?.signatories.preparedBy || ' '}</div>
              <div className="text-xs">{settings?.signatories.preparedByPosition}</div>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">Approved by:</span>
              <div className="sig-name">{settings?.signatories.approvedBy || ' '}</div>
              <div className="text-xs">{settings?.signatories.approvedByPosition}</div>
            </div>
          </footer>
          <p className="printed-on text-xs text-muted-foreground">Generated {formatDate(today())}</p>
        </Card>
      )}
    </div>
  )
}

function LabeledFilter({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid w-full gap-1 sm:w-auto">
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}

function DateField({
  id,
  label,
  value,
  onChange,
  min,
  max,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  min?: string
  max?: string
}) {
  return (
    <div className="grid gap-1">
      <Label htmlFor={id} className="text-xs font-normal text-muted-foreground">
        {label}
      </Label>
      <Input id={id} type="date" className="w-40" value={value} min={min} max={max} onChange={(e) => e.target.value && onChange(e.target.value)} />
    </div>
  )
}
