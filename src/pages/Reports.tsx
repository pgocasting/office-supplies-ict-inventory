import { useMemo, useState } from 'react'
import { Field } from '../components/ui'
import { ICT_STATUSES, ICT_TYPES, SUPPLY_CATEGORIES, stockLevel } from '../lib/constants'
import { downloadCsv, formatDate, num, peso, today, usePersistentState } from '../lib/util'
import type { IctItem, StockTxn, Supply } from '../types'

type ReportKey = 'ict' | 'count' | 'issued' | 'card'

const REPORTS: { key: ReportKey; label: string; desc: string }[] = [
  { key: 'ict', label: 'ICT Equipment Inventory', desc: 'Equipment list with status, end user and cost' },
  { key: 'count', label: 'Supplies Inventory', desc: 'Physical count — stock balance as of a date' },
  { key: 'issued', label: 'Supplies Issued', desc: 'Issuances (RIS) within a date range' },
  { key: 'card', label: 'Stock Card', desc: 'In / out history of one item with running balance' },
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

interface Settings {
  agency: string
  preparedBy: string
  preparedPos: string
  approvedBy: string
  approvedPos: string
}

const firstOfMonth = () => today().slice(0, 8) + '01'

/** Quantity on hand at the end of `date`, worked back from the current balance. */
function balanceAsOf(s: Supply, txns: StockTxn[], date: string) {
  let q = s.qty
  for (const t of txns) {
    if (t.supplyId === s.id && t.date > date) q += t.kind === 'IN' ? -t.qty : t.qty
  }
  return q
}

function display(v: Cell, col: Col) {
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

export default function Reports({
  ict,
  supplies,
  txns,
}: {
  ict: IctItem[]
  supplies: Supply[]
  txns: StockTxn[]
}) {
  const [report, setReport] = useState<ReportKey>('ict')
  const [settings, setSettings] = usePersistentState<Settings>('inv.reportSettings', () => ({
    agency: '',
    preparedBy: '',
    preparedPos: 'Supply Officer',
    approvedBy: '',
    approvedPos: 'Head of Office',
  }))
  const [showSettings, setShowSettings] = useState(false)

  // filters
  const [office, setOffice] = useState('')
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const [category, setCategory] = useState('')
  const [asOf, setAsOf] = useState(today())
  const [from, setFrom] = useState(firstOfMonth())
  const [to, setTo] = useState(today())
  const [itemId, setItemId] = useState('')

  const ictOffices = useMemo(() => [...new Set(ict.map((i) => i.office).filter(Boolean))].sort(), [ict])
  const issueOffices = useMemo(
    () => [...new Set(txns.filter((t) => t.kind === 'OUT' && !t.note).map((t) => t.office))].sort(),
    [txns],
  )
  const sortedSupplies = useMemo(
    () => [...supplies].sort((a, b) => a.stockNo.localeCompare(b.stockNo)),
    [supplies],
  )
  const cardItem = supplies.find((s) => s.id === itemId) ?? sortedSupplies[0]

  const data: ReportData = useMemo(() => {
    const period = `For the period ${formatDate(from)} – ${formatDate(to)}`

    if (report === 'ict') {
      const list = ict
        .filter((i) => (!office || i.office === office) && (!status || i.status === status) && (!type || i.type === type))
        .sort((a, b) => a.office.localeCompare(b.office) || a.propertyNo.localeCompare(b.propertyNo))
      const total = list.reduce((s, i) => s + i.cost, 0)
      const scope = [office, type, status].filter(Boolean).join(' · ')
      return {
        title: 'Inventory Report of ICT Equipment',
        period: `As of ${formatDate(today())}${scope ? ` · ${scope}` : ''}`,
        cols: [
          { label: 'Property No.', kind: 'mono' },
          { label: 'Type' },
          { label: 'Brand / Model' },
          { label: 'Serial No.', kind: 'mono' },
          { label: 'Assigned To' },
          { label: 'Office' },
          { label: 'Date Acquired', kind: 'date' },
          { label: 'Status' },
          { label: 'Cost', kind: 'money' },
        ],
        rows: list.map((i) => [i.propertyNo, i.type, i.brandModel, i.serialNo, i.assignedTo, i.office, i.dateAcquired, i.status, i.cost]),
        footer: ['Total', '', '', '', '', '', '', `${list.length} units`, total],
        summary: [
          { label: 'Total units', value: num.format(list.length) },
          { label: 'Total cost', value: peso.format(total) },
          ...ICT_STATUSES.map((st) => ({
            label: st,
            value: num.format(list.filter((i) => i.status === st).length),
          })),
        ],
        empty: 'No equipment matches the selected filters.',
        filename: `ict-equipment-report-${today()}.csv`,
      }
    }

    if (report === 'count') {
      const list = sortedSupplies
        .filter((s) => !category || s.category === category)
        .map((s) => {
          const bal = balanceAsOf(s, txns, asOf)
          return { s, bal, level: stockLevel({ ...s, qty: bal }) }
        })
      const total = list.reduce((a, x) => a + x.bal * x.s.unitCost, 0)
      return {
        title: 'Report on the Physical Count of Supplies',
        period: `As of ${formatDate(asOf)}${category ? ` · ${category}` : ''}`,
        cols: [
          { label: 'Stock No.', kind: 'mono' },
          { label: 'Description' },
          { label: 'Unit' },
          { label: 'Unit Cost', kind: 'money' },
          { label: 'Balance', kind: 'num' },
          { label: 'Total Value', kind: 'money' },
          { label: 'Remarks' },
        ],
        rows: list.map(({ s, bal, level }) => [
          s.stockNo, s.description, s.unit, s.unitCost, bal, bal * s.unitCost, level === 'In stock' ? '' : level,
        ]),
        footer: ['Total', '', '', '', '', total, ''],
        summary: [
          { label: 'Items', value: num.format(list.length) },
          { label: 'Total value', value: peso.format(total) },
          { label: 'Low stock', value: num.format(list.filter((x) => x.level === 'Low stock').length) },
          { label: 'Out of stock', value: num.format(list.filter((x) => x.level === 'Out of stock').length) },
        ],
        empty: 'No supply items to report.',
        filename: `supplies-physical-count-${asOf}.csv`,
      }
    }

    if (report === 'issued') {
      const byId = new Map(supplies.map((s) => [s.id, s]))
      const list = txns
        .filter((t) => t.kind === 'OUT' && !t.note && t.date >= from && t.date <= to && (!office || t.office === office))
        .sort((a, b) => a.date.localeCompare(b.date) || a.reference.localeCompare(b.reference))
      const rows = list.map((t) => {
        const s = byId.get(t.supplyId)
        const cost = s?.unitCost ?? 0
        return [t.date, t.reference, t.office, s?.stockNo ?? '—', t.itemName, t.unit, t.qty, cost, t.qty * cost] as Cell[]
      })
      const total = rows.reduce((a, r) => a + Number(r[8]), 0)
      const offices = new Set(list.map((t) => t.office))
      return {
        title: 'Report of Supplies and Materials Issued',
        period: period + (office ? ` · ${office}` : ''),
        cols: [
          { label: 'Date', kind: 'date' },
          { label: 'RIS No.', kind: 'mono' },
          { label: 'Office' },
          { label: 'Stock No.', kind: 'mono' },
          { label: 'Item' },
          { label: 'Unit' },
          { label: 'Qty Issued', kind: 'num' },
          { label: 'Unit Cost', kind: 'money' },
          { label: 'Amount', kind: 'money' },
        ],
        rows,
        footer: ['Total', '', '', '', '', '', list.reduce((a, t) => a + t.qty, 0), '', total],
        summary: [
          { label: 'Issuances', value: num.format(list.length) },
          { label: 'Offices served', value: num.format(offices.size) },
          { label: 'Total amount', value: peso.format(total) },
        ],
        empty: 'No issuances in this period.',
        filename: `supplies-issued-${from}-to-${to}.csv`,
      }
    }

    // stock card
    const s = cardItem
    if (!s) {
      return { title: 'Stock Card', period, cols: [], rows: [], summary: [], empty: 'Add a supply item first.', filename: 'stock-card.csv' }
    }
    const opening = balanceAsOf(s, txns, prevDay(from))
    let bal = opening
    let rin = 0
    let rout = 0
    const moves = txns
      .filter((t) => t.supplyId === s.id && t.date >= from && t.date <= to)
      .sort((a, b) => a.date.localeCompare(b.date))
    const rows: Cell[][] = [[from, '', 'Balance forward', '', '', opening]]
    for (const t of moves) {
      bal += t.kind === 'IN' ? t.qty : -t.qty
      if (t.kind === 'IN') rin += t.qty
      else rout += t.qty
      rows.push([t.date, t.reference, t.office, t.kind === 'IN' ? t.qty : '', t.kind === 'OUT' ? t.qty : '', bal])
    }
    return {
      title: 'Stock Card',
      period: `${s.stockNo} · ${s.description} (${s.unit}) · ${formatDate(from)} – ${formatDate(to)}`,
      cols: [
        { label: 'Date', kind: 'date' },
        { label: 'Reference', kind: 'mono' },
        { label: 'Office / Supplier' },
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
      filename: `stock-card-${s.stockNo}-${from}-to-${to}.csv`,
    }
  }, [report, ict, supplies, sortedSupplies, txns, office, status, type, category, asOf, from, to, cardItem])

  function exportCsv() {
    const rows = [...data.rows, ...(data.footer ? [data.footer] : [])]
    downloadCsv(
      data.filename,
      rows.map((r) => Object.fromEntries(data.cols.map((c, i) => [c.label, r[i] ?? '']))),
    )
  }

  const setS = (k: keyof Settings, v: string) => setSettings((p) => ({ ...p, [k]: v }))
  const pick = (k: ReportKey) => {
    setReport(k)
    setOffice('')
  }

  return (
    <div className="stack">
      <div className="report-picker no-print">
        {REPORTS.map((r) => (
          <button key={r.key} className="report-option" aria-pressed={report === r.key} onClick={() => pick(r.key)}>
            <strong>{r.label}</strong>
            <span className="muted small">{r.desc}</span>
          </button>
        ))}
      </div>

      <div className="toolbar no-print">
        {report === 'ict' && (
          <>
            <select value={office} onChange={(e) => setOffice(e.target.value)} aria-label="Office">
              <option value="">All offices</option>
              {ictOffices.map((o) => <option key={o}>{o}</option>)}
            </select>
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
              <option value="">All types</option>
              {ICT_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
              <option value="">All statuses</option>
              {ICT_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </>
        )}
        {report === 'count' && (
          <>
            <label className="inline-field">
              As of <input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} />
            </label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
              <option value="">All categories</option>
              {SUPPLY_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </>
        )}
        {report === 'card' && (
          <select value={cardItem?.id ?? ''} onChange={(e) => setItemId(e.target.value)} aria-label="Item" className="item-select">
            {sortedSupplies.map((s) => (
              <option key={s.id} value={s.id}>
                {s.stockNo} — {s.description}
              </option>
            ))}
          </select>
        )}
        {(report === 'issued' || report === 'card') && (
          <>
            <label className="inline-field">
              From <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="inline-field">
              To <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
            </label>
          </>
        )}
        {report === 'issued' && (
          <select value={office} onChange={(e) => setOffice(e.target.value)} aria-label="Office">
            <option value="">All offices</option>
            {issueOffices.map((o) => <option key={o}>{o}</option>)}
          </select>
        )}
        <span className="spacer" />
        <button className="btn" onClick={() => setShowSettings((v) => !v)} aria-expanded={showSettings}>
          Signatories
        </button>
        <button className="btn" onClick={exportCsv} disabled={!data.rows.length}>
          Export CSV
        </button>
        <button className="btn btn-primary" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>

      {showSettings && (
        <div className="card no-print">
          <div className="form settings-form">
            <Field label="Agency / Office name (report header)" wide>
              <input value={settings.agency} onChange={(e) => setS('agency', e.target.value)} placeholder="e.g. Provincial Supply Office" />
            </Field>
            <Field label="Prepared by">
              <input value={settings.preparedBy} onChange={(e) => setS('preparedBy', e.target.value)} />
            </Field>
            <Field label="Position">
              <input value={settings.preparedPos} onChange={(e) => setS('preparedPos', e.target.value)} />
            </Field>
            <Field label="Approved by">
              <input value={settings.approvedBy} onChange={(e) => setS('approvedBy', e.target.value)} />
            </Field>
            <Field label="Position">
              <input value={settings.approvedPos} onChange={(e) => setS('approvedPos', e.target.value)} />
            </Field>
          </div>
        </div>
      )}

      <article className="card paper">
        <header className="paper-head">
          {settings.agency && <div className="paper-agency">{settings.agency}</div>}
          <h2>{data.title}</h2>
          <p className="muted">{data.period}</p>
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

        <div className="table-scroll">
          <table className="table report-table">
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
                    <td key={j} className={c.kind === 'num' || c.kind === 'money' ? 'num' : c.kind === 'mono' ? 'mono' : c.kind === 'date' ? 'nowrap' : ''}>
                      {display(r[j], c)}
                    </td>
                  ))}
                </tr>
              ))}
              {data.rows.length === 0 && (
                <tr>
                  <td colSpan={data.cols.length || 1} className="muted empty">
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
            <span className="muted small">Prepared by:</span>
            <div className="sig-name">{settings.preparedBy || ' '}</div>
            <div className="small">{settings.preparedPos}</div>
          </div>
          <div>
            <span className="muted small">Approved by:</span>
            <div className="sig-name">{settings.approvedBy || ' '}</div>
            <div className="small">{settings.approvedPos}</div>
          </div>
        </footer>
        <p className="muted small printed-on">Generated {formatDate(today())}</p>
      </article>
    </div>
  )
}

function prevDay(iso: string) {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
