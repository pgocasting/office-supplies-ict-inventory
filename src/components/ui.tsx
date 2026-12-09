import { useEffect, useState, type ReactNode } from 'react'
import { TONE_ICON } from '../lib/constants'

type Tone = keyof typeof TONE_ICON

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`badge badge-${tone}`}>
      <span className="badge-icon" aria-hidden="true">
        {TONE_ICON[tone]}
      </span>
      {children}
    </span>
  )
}

export function StatTile({
  label,
  value,
  sub,
  tone,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  tone?: Tone
}) {
  return (
    <div className="card stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className={`stat-sub ${tone ? `ink-${tone}` : ''}`}>{sub}</div>}
    </div>
  )
}

export function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`card ${className}`}>
      <header className="card-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

/** Horizontal bar list — single series, value labels at bar end, hover tooltip. */
export function BarList({
  data,
  format = (v) => String(v),
  unit = '',
  empty = 'No data yet',
}: {
  data: { label: string; value: number }[]
  format?: (v: number) => string
  unit?: string
  empty?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  if (data.length === 0) return <p className="muted empty">{empty}</p>
  const max = Math.max(...data.map((d) => d.value), 1)
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <ul className="barlist" onMouseLeave={() => setHover(null)}>
      {data.map((d, i) => {
        const pct = (d.value / max) * 100
        return (
          <li
            key={d.label}
            className={hover === i ? 'is-hover' : hover !== null ? 'is-dim' : ''}
            onMouseEnter={() => setHover(i)}
          >
            <span className="barlist-label" title={d.label}>
              {d.label}
            </span>
            <span className="barlist-track">
              <span className="barlist-bar" style={{ width: `${Math.max(pct, 1)}%` }} />
              {hover === i && (
                <span className="tooltip" style={{ left: `min(${pct}%, calc(100% - 9rem))` }}>
                  <strong>{d.label}</strong>
                  <span>
                    {format(d.value)} {unit}
                  </span>
                  <span className="muted">{((d.value / total) * 100).toFixed(1)}% of total</span>
                </span>
              )}
            </span>
            <span className="barlist-value">{format(d.value)}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** One stacked bar (parts of a whole) with legend; colors are status tones. */
export function SegmentBar({
  data,
}: {
  data: { label: string; value: number; tone: Tone }[]
}) {
  const [hover, setHover] = useState<number | null>(null)
  const total = data.reduce((s, d) => s + d.value, 0)
  if (total === 0) return <p className="muted empty">No data yet</p>
  return (
    <div className="segbar-wrap">
      <div className="segbar" onMouseLeave={() => setHover(null)}>
        {data.map((d, i) =>
          d.value > 0 ? (
            <span
              key={d.label}
              className={`seg seg-${d.tone} ${hover !== null && hover !== i ? 'is-dim' : ''}`}
              style={{ flexGrow: d.value }}
              onMouseEnter={() => setHover(i)}
            >
              {hover === i && (
                <span className="tooltip tooltip-up">
                  <strong>{d.label}</strong>
                  <span>
                    {d.value} of {total} ({((d.value / total) * 100).toFixed(1)}%)
                  </span>
                </span>
              )}
            </span>
          ) : null,
        )}
      </div>
      <ul className="legend">
        {data.map((d) => (
          <li key={d.label}>
            <span className={`swatch seg-${d.tone}`} />
            <span>{d.label}</span>
            <strong>{d.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        {children}
      </div>
    </div>
  )
}

export function Field({
  label,
  children,
  wide,
}: {
  label: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <label className={`field ${wide ? 'field-wide' : ''}`}>
      <span>{label}</span>
      {children}
    </label>
  )
}
