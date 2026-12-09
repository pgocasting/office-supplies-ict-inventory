import { useMemo } from 'react'
import { BarList, Badge, Card, SegmentBar, StatTile } from '../components/ui'
import { ICT_STATUSES, STATUS_TONE, STOCK_TONE, stockLevel } from '../lib/constants'
import { countBy, daysAgo, formatDate, num, peso } from '../lib/util'
import type { IctItem, StockTxn, Supply, TabKey } from '../types'

export default function Overview({
  ict,
  supplies,
  txns,
  onNavigate,
}: {
  ict: IctItem[]
  supplies: Supply[]
  txns: StockTxn[]
  onNavigate: (t: TabKey) => void
}) {
  const s = useMemo(() => {
    const ictValue = ict.reduce((a, i) => a + i.cost, 0)
    const serviceable = ict.filter((i) => i.status === 'Serviceable').length
    const needsAttention = ict.filter((i) => i.status === 'For Repair' || i.status === 'Unserviceable').length
    const supplyValue = supplies.reduce((a, x) => a + x.qty * x.unitCost, 0)
    const low = supplies.filter((x) => stockLevel(x) !== 'In stock')
    const since = daysAgo(30)
    const recentOut = txns.filter((t) => t.kind === 'OUT' && !t.note && t.date >= since)
    return {
      ictValue,
      serviceable,
      needsAttention,
      supplyValue,
      low: low.sort((a, b) => a.qty / (a.reorderLevel || 1) - b.qty / (b.reorderLevel || 1)),
      byType: countBy(ict, (i) => i.type),
      byOffice: countBy(ict, (i) => i.office),
      byStatus: ICT_STATUSES.map((st) => ({
        label: st,
        value: ict.filter((i) => i.status === st).length,
        tone: STATUS_TONE[st],
      })),
      issuedByOffice: countBy(recentOut, (t) => t.office),
      issuesCount: recentOut.length,
      recent: [...txns].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    }
  }, [ict, supplies, txns])

  return (
    <div className="stack">
      <div className="section-title">
        <h2>ICT Inventory</h2>
        <button className="link-btn" onClick={() => onNavigate('ict')}>
          View all →
        </button>
      </div>
      <div className="grid stats">
        <StatTile label="Total ICT assets" value={num.format(ict.length)} sub="units on record" />
        <StatTile label="Total acquisition cost" value={peso.format(s.ictValue)} />
        <StatTile
          label="Serviceable"
          value={ict.length ? `${Math.round((s.serviceable / ict.length) * 100)}%` : '—'}
          sub={`${s.serviceable} of ${ict.length} units`}
        />
        <StatTile
          label="Needs attention"
          value={num.format(s.needsAttention)}
          sub="for repair or unserviceable"
          tone={s.needsAttention ? 'warning' : undefined}
        />
      </div>
      <div className="grid two">
        <div className="stack">
          <Card title="Equipment status" subtitle="Share of all ICT units">
            <SegmentBar data={s.byStatus} />
          </Card>
          <Card title="Assets by type" subtitle="Number of units">
            <BarList data={s.byType} unit="units" />
          </Card>
        </div>
        <Card title="Assets by office" subtitle="Number of units">
          <BarList data={s.byOffice} unit="units" />
        </Card>
      </div>

      <div className="section-title">
        <h2>Office Supplies</h2>
        <button className="link-btn" onClick={() => onNavigate('supplies')}>
          View all →
        </button>
      </div>
      <div className="grid stats">
        <StatTile label="Supply items" value={num.format(supplies.length)} sub="stock items tracked" />
        <StatTile label="Stock value on hand" value={peso.format(s.supplyValue)} />
        <StatTile
          label="Low / out of stock"
          value={num.format(s.low.length)}
          sub={s.low.length ? 'need reordering' : 'all good'}
          tone={s.low.length ? 'warning' : 'good'}
        />
        <StatTile label="Issuances (30 days)" value={num.format(s.issuesCount)} sub="RIS released" />
      </div>
      <div className="grid two">
        <div className="stack">
        <Card title="Reorder list" subtitle="Items at or below reorder level">
          {s.low.length === 0 ? (
            <p className="muted empty">All items are above reorder level.</p>
          ) : (
            <table className="table compact">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="num">On hand</th>
                  <th className="num">Reorder at</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {s.low.map((x) => (
                  <tr key={x.id}>
                    <td>{x.description}</td>
                    <td className="num">
                      {x.qty} {x.unit}
                    </td>
                    <td className="num">{x.reorderLevel}</td>
                    <td>
                      <Badge tone={STOCK_TONE[stockLevel(x)]}>{stockLevel(x)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
          <Card title="Recent stock movements">
            {s.recent.length === 0 ? (
              <p className="muted empty">No movements yet</p>
            ) : (
              <ul className="activity">
                {s.recent.map((t) => (
                  <li key={t.id}>
                    <span className={`chip chip-${t.kind === 'IN' ? 'in' : 'out'}`}>
                      {t.kind === 'IN' ? '+ IN' : '− OUT'}
                    </span>
                    <span className="activity-main">
                      <strong>
                        {t.qty} {t.unit}
                      </strong>{' '}
                      {t.itemName}
                      <span className="muted">
                        {' '}
                        · {t.office} · {t.reference}
                      </span>
                    </span>
                    <span className="muted nowrap">{formatDate(t.date)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="stack">
          <Card title="Issuances by office" subtitle="Requests released, last 30 days">
            <BarList data={s.issuedByOffice} unit="requests" empty="No issuances in the last 30 days" />
          </Card>
        </div>
      </div>
    </div>
  )
}
