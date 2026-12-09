import { useMemo, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { Badge, Field, Modal } from '../components/ui'
import { ICT_STATUSES, ICT_TYPES, OFFICES, STATUS_TONE } from '../lib/constants'
import { downloadCsv, formatDate, peso, today, uid } from '../lib/util'
import type { IctItem, IctStatus } from '../types'

const blank = (): IctItem => ({
  id: '',
  propertyNo: '',
  type: ICT_TYPES[0],
  brandModel: '',
  serialNo: '',
  assignedTo: '',
  office: '',
  status: 'Serviceable',
  dateAcquired: today(),
  cost: 0,
  remarks: '',
})

export default function IctInventory({
  items,
  setItems,
}: {
  items: IctItem[]
  setItems: Dispatch<SetStateAction<IctItem[]>>
}) {
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [office, setOffice] = useState('')
  const [status, setStatus] = useState<IctStatus | ''>('')
  const [editing, setEditing] = useState<IctItem | null>(null)

  const offices = useMemo(
    () => [...new Set([...OFFICES, ...items.map((i) => i.office)])].filter(Boolean).sort(),
    [items],
  )

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return items
      .filter((i) => !type || i.type === type)
      .filter((i) => !office || i.office === office)
      .filter((i) => !status || i.status === status)
      .filter(
        (i) =>
          !needle ||
          [i.propertyNo, i.brandModel, i.serialNo, i.assignedTo, i.office, i.type, i.remarks]
            .join(' ')
            .toLowerCase()
            .includes(needle),
      )
      .sort((a, b) => a.propertyNo.localeCompare(b.propertyNo))
  }, [items, q, type, office, status])

  const total = filtered.reduce((s, i) => s + i.cost, 0)

  function save(item: IctItem) {
    setItems((prev) =>
      item.id ? prev.map((p) => (p.id === item.id ? item : p)) : [...prev, { ...item, id: uid() }],
    )
    setEditing(null)
  }

  function remove(item: IctItem) {
    if (confirm(`Delete ${item.propertyNo} (${item.brandModel})?`)) {
      setItems((prev) => prev.filter((p) => p.id !== item.id))
    }
  }

  function exportCsv() {
    downloadCsv(
      `ict-inventory-${today()}.csv`,
      filtered.map((i) => ({
        'Property No.': i.propertyNo,
        Type: i.type,
        'Brand / Model': i.brandModel,
        'Serial No.': i.serialNo,
        'Assigned To': i.assignedTo,
        Office: i.office,
        Status: i.status,
        'Date Acquired': i.dateAcquired,
        Cost: i.cost,
        Remarks: i.remarks,
      })),
    )
  }

  return (
    <div className="stack">
      <div className="toolbar">
        <input
          className="search"
          type="search"
          placeholder="Search property no., serial, model, person…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter by type">
          <option value="">All types</option>
          {ICT_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select value={office} onChange={(e) => setOffice(e.target.value)} aria-label="Filter by office">
          <option value="">All offices</option>
          {offices.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as IctStatus | '')}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {ICT_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <span className="spacer" />
        <button className="btn" onClick={exportCsv} disabled={!filtered.length}>
          Export CSV
        </button>
        <button className="btn btn-primary" onClick={() => setEditing(blank())}>
          + Add equipment
        </button>
      </div>

      <div className="card table-card">
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Property No.</th>
                <th>Type</th>
                <th>Brand / Model</th>
                <th>Serial No.</th>
                <th>Assigned To</th>
                <th>Office</th>
                <th>Status</th>
                <th>Acquired</th>
                <th className="num">Cost</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((i) => (
                <tr key={i.id}>
                  <td className="mono">{i.propertyNo}</td>
                  <td>{i.type}</td>
                  <td>
                    {i.brandModel}
                    {i.remarks && <div className="muted small">{i.remarks}</div>}
                  </td>
                  <td className="mono">{i.serialNo || '—'}</td>
                  <td>{i.assignedTo || '—'}</td>
                  <td>{i.office || '—'}</td>
                  <td>
                    <Badge tone={STATUS_TONE[i.status]}>{i.status}</Badge>
                  </td>
                  <td className="nowrap">{formatDate(i.dateAcquired)}</td>
                  <td className="num">{peso.format(i.cost)}</td>
                  <td className="row-actions">
                    <button className="link-btn" onClick={() => setEditing(i)}>
                      Edit
                    </button>
                    <button className="link-btn danger" onClick={() => remove(i)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={10} className="muted empty">
                    No equipment matches your filters.
                  </td>
                </tr>
              )}
            </tbody>
            {filtered.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={8}>
                    {filtered.length} of {items.length} items
                  </td>
                  <td className="num">{peso.format(total)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {editing && (
        <IctForm initial={editing} offices={offices} onCancel={() => setEditing(null)} onSave={save} />
      )}
    </div>
  )
}

function IctForm({
  initial,
  offices,
  onSave,
  onCancel,
}: {
  initial: IctItem
  offices: string[]
  onSave: (i: IctItem) => void
  onCancel: () => void
}) {
  const [f, setF] = useState(initial)
  const set = <K extends keyof IctItem>(k: K, v: IctItem[K]) => setF((p) => ({ ...p, [k]: v }))

  function submit(e: FormEvent) {
    e.preventDefault()
    onSave({ ...f, propertyNo: f.propertyNo.trim(), brandModel: f.brandModel.trim() })
  }

  return (
    <Modal title={initial.id ? `Edit ${initial.propertyNo}` : 'Add ICT equipment'} onClose={onCancel}>
      <form className="form" onSubmit={submit}>
        <Field label="Property No. *">
          <input required value={f.propertyNo} onChange={(e) => set('propertyNo', e.target.value)} autoFocus />
        </Field>
        <Field label="Type">
          <select value={f.type} onChange={(e) => set('type', e.target.value)}>
            {ICT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Brand / Model *">
          <input required value={f.brandModel} onChange={(e) => set('brandModel', e.target.value)} />
        </Field>
        <Field label="Serial No.">
          <input value={f.serialNo} onChange={(e) => set('serialNo', e.target.value)} />
        </Field>
        <Field label="Assigned To (end user)">
          <input value={f.assignedTo} onChange={(e) => set('assignedTo', e.target.value)} />
        </Field>
        <Field label="Office">
          <input list="office-list" value={f.office} onChange={(e) => set('office', e.target.value)} />
          <datalist id="office-list">
            {offices.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </Field>
        <Field label="Status">
          <select value={f.status} onChange={(e) => set('status', e.target.value as IctStatus)}>
            {ICT_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Date acquired">
          <input type="date" value={f.dateAcquired} onChange={(e) => set('dateAcquired', e.target.value)} />
        </Field>
        <Field label="Acquisition cost (₱)">
          <input
            type="number"
            min={0}
            step="0.01"
            value={f.cost}
            onChange={(e) => set('cost', Number(e.target.value))}
          />
        </Field>
        <Field label="Remarks" wide>
          <textarea rows={2} value={f.remarks} onChange={(e) => set('remarks', e.target.value)} />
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
