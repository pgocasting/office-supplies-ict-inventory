import type { Transaction } from '@/types'

/** Next reference number for a prefix and year, e.g. RIS-2026-0042. */
export function nextRefNo(txns: Transaction[], prefix: string, date: string) {
  const key = `${prefix}-${date.slice(0, 4)}-`
  let max = 0
  for (const t of txns) {
    if (t.refNo.startsWith(key)) max = Math.max(max, Number(t.refNo.slice(key.length)) || 0)
  }
  return `${key}${String(max + 1).padStart(4, '0')}`
}

/** One entry per reference number (a delivery or requisition with several lines). */
export function groupByRef(list: Transaction[]) {
  const map = new Map<string, { refNo: string; date: string; supplierId: string | null; employeeId: string | null; office: string; lines: number; qty: number; createdAt: string }>()
  for (const t of list) {
    const g = map.get(t.refNo) ?? { refNo: t.refNo, date: t.date, supplierId: t.supplierId, employeeId: t.employeeId, office: t.office, lines: 0, qty: 0, createdAt: t.createdAt }
    g.lines++
    g.qty += t.quantity
    map.set(t.refNo, g)
  }
  return [...map.values()].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}
