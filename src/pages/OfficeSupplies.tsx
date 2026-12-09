import { useMemo, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { Badge, Field, Modal } from '../components/ui'
import { OFFICES, STOCK_TONE, SUPPLY_CATEGORIES, UNITS, stockLevel } from '../lib/constants'
import { downloadCsv, formatDate, num, peso, today, uid } from '../lib/util'
import type { StockTxn, Supply, TxnKind } from '../types'

const blank = (): Supply => ({
  id: '',
  stockNo: '',
  description: '',
  category: SUPPLY_CATEGORIES[0],
  unit: 'pc',
  qty: 0,
  reorderLevel: 0,
  unitCost: 0,
})

export default function OfficeSupplies({
  supplies,
  setSupplies,
  txns,
  setTxns,
}: {
  supplies: Supply[]
  setSupplies: Dispatch<SetStateAction<Supply[]>>
  txns: StockTxn[]
  setTxns: Dispatch<SetStateAction<StockTxn[]>>
}) {
  const [view, setView] = useState<'stock' | 'log'>('stock')
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [editing, setEditing] = useState<Supply | null>(null)
  const [moving, setMoving] = useState<{ item: Supply; kind: TxnKind } | null>(null)

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return supplies
      .filter((s) => !category || s.category === category)
      .filter((s) => !lowOnly || stockLevel(s) !== 'In stock')
      .filter((s) => !needle || `${s.stockNo} ${s.description}`.toLowerCase().includes(needle))
      .sort((a, b) => a.stockNo.localeCompare(b.stockNo))
  }, [supplies, q, category, lowOnly])

  const log = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return [...txns]
      .filter(
        (t) =>
          !needle ||
          `${t.itemName} ${t.office} ${t.reference}`.toLowerCase().includes(needle),
      )
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [txns, q])

  const totalValue = filtered.reduce((s, x) => s + x.qty * x.unitCost, 0)

  function saveSupply(item: Supply) {
    const old = supplies.find((p) => p.id === item.id)
    const id = item.id || uid()
    setSupplies((prev) =>
      old ? prev.map((p) => (p.id === id ? item : p)) : [...prev, { ...item, id }],
    )
    // Log quantity changes so stock cards and "as of" balances stay correct.
    const diff = item.qty - (old?.qty ?? 0)
    if (diff !== 0) {
      setTxns((prev) => [
        ...prev,
        {
          id: uid(),
          supplyId: id,
          itemName: item.description,
          unit: item.unit,
          date: today(),
          kind: diff > 0 ? 'IN' : 'OUT',
          qty: Math.abs(diff),
          office: old ? 'Inventory adjustment' : 'Beginning balance',
          reference: '',
          note: old ? 'adjustment' : 'beginning',
        },
      ])
    }
    setEditing(null)
  }

  function remove(item: Supply) {
    if (confirm(`Delete "${item.description}"? Its stock movement history will be kept.`)) {
      setSupplies((prev) => prev.filter((p) => p.id !== item.id))
    }
  }

  function recordMove(t: Omit<StockTxn, 'id'>) {
    setTxns((prev) => [...prev, { ...t, id: uid() }])
    setSupplies((prev) =>
      prev.map((s) =>
        s.id === t.supplyId ? { ...s, qty: s.qty + (t.kind === 'IN' ? t.qty : -t.qty) } : s,
      ),
    )
    setMoving(null)
  }

  function exportCsv() {
    if (view === 'stock') {
      downloadCsv(
        `office-supplies-${today()}.csv`,
        filtered.map((s) => ({
          'Stock No.': s.stockNo,
          Description: s.description,
          Category: s.category,
          Unit: s.unit,
          'On Hand': s.qty,
          'Reorder Level': s.reorderLevel,
          'Unit Cost': s.unitCost,
          'Total Value': s.qty * s.unitCost,
          Status: stockLevel(s),
        })),
      )
    } else {
      downloadCsv(
        `stock-movements-${today()}.csv`,
        log.map((t) => ({
          Date: t.date,
          Type: t.kind === 'IN' ? 'Stock In' : 'Stock Out',
          Item: t.itemName,
          Qty: t.qty,
          Unit: t.unit,
          'Office / Supplier': t.office,
          Reference: t.reference,
        })),
      )
    }
  }

  return (
    <div className="stack">
      <div className="toolbar">
        <div className="segmented" role="tablist">
          <button role="tab" aria-selected={view === 'stock'} onClick={() => setView('stock')}>
            Stock list
          </button>
          <button role="tab" aria-selected={view === 'log'} onClick={() => setView('log')}>
            Stock movements
          </button>
        </div>
        <input
          className="search"
          type="search"
          placeholder={view === 'stock' ? 'Search stock no. or item…' : 'Search item, office, RIS/DR no.…'}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {view === 'stock' && (
          <>
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
              <option value="">All categories</option>
              {SUPPLY_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <label className="check">
              <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
              Low / out of stock only
            </label>
          </>
        )}
        <span className="spacer" />
        <button className="btn" onClick={exportCsv}>
          Export CSV
        </button>
        {view === 'stock' && (
          <button className="btn btn-primary" onClick={() => setEditing(blank())}>
            + Add item
          </button>
        )}
      </div>

      {view === 'stock' ? (
        <div className="card table-card">
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Stock No.</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th className="num">On hand</th>
                  <th className="num">Reorder at</th>
                  <th>Status</th>
                  <th className="num">Unit cost</th>
                  <th className="num">Total value</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const lvl = stockLevel(s)
                  return (
                    <tr key={s.id}>
                      <td className="mono">{s.stockNo}</td>
                      <td>{s.description}</td>
                      <td>{s.category}</td>
                      <td className="num">
                        <strong>{num.format(s.qty)}</strong> <span className="muted">{s.unit}</span>
                      </td>
                      <td className="num">{num.format(s.reorderLevel)}</td>
                      <td>
                        <Badge tone={STOCK_TONE[lvl]}>{lvl}</Badge>
                      </td>
                      <td className="num">{peso.format(s.unitCost)}</td>
                      <td className="num">{peso.format(s.qty * s.unitCost)}</td>
                      <td className="row-actions">
                        <button className="mini in" onClick={() => setMoving({ item: s, kind: 'IN' })}>
                          + In
                        </button>
                        <button
                          className="mini out"
                          onClick={() => setMoving({ item: s, kind: 'OUT' })}
                          disabled={s.qty <= 0}
                        >
                          − Out
                        </button>
                        <button className="link-btn" onClick={() => setEditing(s)}>
                          Edit
                        </button>
                        <button className="link-btn danger" onClick={() => remove(s)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  )
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={9} className="muted empty">
                      No supplies match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
              {filtered.length > 0 && (
                <tfoot>
                  <tr>
                    <td colSpan={7}>
                      {filtered.length} of {supplies.length} items
                    </td>
                    <td className="num">{peso.format(totalValue)}</td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Item</th>
                  <th className="num">Qty</th>
                  <th>Office / Supplier</th>
                  <th>Reference No.</th>
                </tr>
              </thead>
              <tbody>
                {log.map((t) => (
                  <tr key={t.id}>
                    <td className="nowrap">{formatDate(t.date)}</td>
                    <td>
                      <span className={`chip chip-${t.kind === 'IN' ? 'in' : 'out'}`}>
                        {t.kind === 'IN' ? '+ Stock in' : '− Stock out'}
                      </span>
                    </td>
                    <td>{t.itemName}</td>
                    <td className="num">
                      {num.format(t.qty)} <span className="muted">{t.unit}</span>
                    </td>
                    <td>{t.office || '—'}</td>
                    <td className="mono">{t.reference || '—'}</td>
                  </tr>
                ))}
                {log.length === 0 && (
                  <tr>
                    <td colSpan={6} className="muted empty">
                      No stock movements recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editing && <SupplyForm initial={editing} onCancel={() => setEditing(null)} onSave={saveSupply} />}
      {moving && (
        <MoveForm item={moving.item} kind={moving.kind} onCancel={() => setMoving(null)} onSave={recordMove} />
      )}
    </div>
  )
}

function SupplyForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: Supply
  onSave: (s: Supply) => void
  onCancel: () => void
}) {
  const [f, setF] = useState(initial)
  const set = <K extends keyof Supply>(k: K, v: Supply[K]) => setF((p) => ({ ...p, [k]: v }))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSave({ ...f, stockNo: f.stockNo.trim(), description: f.description.trim() })
  }
  return (
    <Modal title={initial.id ? `Edit ${initial.stockNo}` : 'Add supply item'} onClose={onCancel}>
      <form className="form" onSubmit={submit}>
        <Field label="Stock No. *">
          <input required value={f.stockNo} onChange={(e) => set('stockNo', e.target.value)} autoFocus />
        </Field>
        <Field label="Category">
          <select value={f.category} onChange={(e) => set('category', e.target.value)}>
            {SUPPLY_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Item description *" wide>
          <input required value={f.description} onChange={(e) => set('description', e.target.value)} />
        </Field>
        <Field label="Unit">
          <input list="unit-list" value={f.unit} onChange={(e) => set('unit', e.target.value)} />
          <datalist id="unit-list">
            {UNITS.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
        </Field>
        <Field label={initial.id ? 'Quantity on hand' : 'Beginning quantity'}>
          <input
            type="number"
            min={0}
            value={f.qty}
            onChange={(e) => set('qty', Number(e.target.value))}
          />
        </Field>
        <Field label="Reorder level">
          <input
            type="number"
            min={0}
            value={f.reorderLevel}
            onChange={(e) => set('reorderLevel', Number(e.target.value))}
          />
        </Field>
        <Field label="Unit cost (₱)">
          <input
            type="number"
            min={0}
            step="0.01"
            value={f.unitCost}
            onChange={(e) => set('unitCost', Number(e.target.value))}
          />
        </Field>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Save
          </button>
        </div>
      </form>
    </Modal>
  )
}

function MoveForm({
  item,
  kind,
  onSave,
  onCancel,
}: {
  item: Supply
  kind: TxnKind
  onSave: (t: Omit<StockTxn, 'id'>) => void
  onCancel: () => void
}) {
  const [qty, setQty] = useState(1)
  const [date, setDate] = useState(today())
  const [office, setOffice] = useState('')
  const [reference, setReference] = useState('')
  const isOut = kind === 'OUT'
  const tooMany = isOut && qty > item.qty

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (qty <= 0 || tooMany) return
    onSave({
      supplyId: item.id,
      itemName: item.description,
      unit: item.unit,
      date,
      kind,
      qty,
      office: office.trim(),
      reference: reference.trim(),
    })
  }

  return (
    <Modal title={isOut ? 'Issue stock (Stock out)' : 'Receive stock (Stock in)'} onClose={onCancel}>
      <form className="form" onSubmit={submit}>
        <div className="field field-wide">
          <span>Item</span>
          <div className="readout">
            <strong>{item.description}</strong>
            <span className="muted">
              {' '}
              · {item.stockNo} · on hand: {num.format(item.qty)} {item.unit}
            </span>
          </div>
        </div>
        <Field label={`Quantity (${item.unit}) *`}>
          <input
            type="number"
            min={1}
            max={isOut ? item.qty : undefined}
            required
            value={qty}
            onChange={(e) => setQty(Number(e.target.value))}
            autoFocus
          />
          {tooMany && <small className="ink-critical">Only {item.qty} on hand.</small>}
        </Field>
        <Field label="Date">
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label={isOut ? 'Requesting office *' : 'Supplier'}>
          <input
            list={isOut ? 'move-office-list' : undefined}
            required={isOut}
            value={office}
            onChange={(e) => setOffice(e.target.value)}
          />
          <datalist id="move-office-list">
            {OFFICES.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </Field>
        <Field label={isOut ? 'RIS No.' : 'PO / DR No.'}>
          <input value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
        <p className="muted small field-wide">
          New balance:{' '}
          <strong>
            {num.format(item.qty + (isOut ? -qty : qty))} {item.unit}
          </strong>
        </p>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={tooMany || qty <= 0}>
            {isOut ? 'Issue' : 'Receive'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
