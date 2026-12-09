import type { Transaction } from '@/types'
import { ServiceError, type TransactionService } from '../types'
import { nextRefNo } from '@/lib/refs'
import { actorName, findOr404, newId, nowIso, request } from './store'

const base = () => ({ id: newId('txn'), createdBy: actorName(), createdAt: nowIso() })

export const transactions: TransactionService = {
  list: () => request((db) => db.transactions),

  stockIn: (input) =>
    request((db) => {
      const supplier = findOr404(db.suppliers, input.supplierId, 'Supplier')
      const lines = input.lines.map((l) => ({ l, s: findOr404(db.supplies, l.supplyId, 'Supply item') }))
      const created: Transaction[] = lines.map(({ l, s }) => {
        s.quantity += l.quantity
        s.updatedAt = nowIso()
        return {
          ...base(),
          refNo: input.refNo,
          type: 'STOCK_IN',
          date: input.date,
          itemType: 'supply',
          itemId: s.id,
          itemCode: s.code,
          itemName: s.name,
          unit: s.unit,
          quantity: l.quantity,
          supplierId: supplier.id,
          employeeId: null,
          office: '',
          remarks: input.remarks,
        }
      })
      db.transactions.push(...created)
      return created
    }),

  stockOut: (input) =>
    request((db) => {
      const emp = findOr404(db.employees, input.employeeId, 'Employee')
      const lines = input.lines.map((l) => ({ l, s: findOr404(db.supplies, l.supplyId, 'Supply item') }))
      // Check every line before changing anything.
      const need = new Map<string, number>()
      for (const { l, s } of lines) need.set(s.id, (need.get(s.id) ?? 0) + l.quantity)
      for (const { s } of lines) {
        const q = need.get(s.id)!
        if (q > s.quantity) throw new ServiceError('invalid', `Only ${s.quantity} ${s.unit} of ${s.name} on hand (requested ${q}).`)
      }
      const created: Transaction[] = lines.map(({ l, s }) => {
        s.quantity -= l.quantity
        s.updatedAt = nowIso()
        return {
          ...base(),
          refNo: input.refNo,
          type: 'STOCK_OUT',
          date: input.date,
          itemType: 'supply',
          itemId: s.id,
          itemCode: s.code,
          itemName: s.name,
          unit: s.unit,
          quantity: l.quantity,
          supplierId: null,
          employeeId: emp.id,
          office: emp.office,
          remarks: input.remarks,
        }
      })
      db.transactions.push(...created)
      return created
    }),

  issueEquipment: (input) =>
    request((db) => {
      const emp = findOr404(db.employees, input.employeeId, 'Employee')
      if (emp.status !== 'Active') throw new ServiceError('invalid', `${emp.name} is inactive.`)
      const items = input.equipmentIds.map((id) => findOr404(db.equipment, id, 'Equipment'))
      for (const q of items) {
        if (q.status !== 'Available') throw new ServiceError('invalid', `${q.assetNo} is not available (${q.status}).`)
        if (q.condition === 'Damaged' || q.condition === 'For Repair')
          throw new ServiceError('invalid', `${q.assetNo} is ${q.condition.toLowerCase()} and cannot be issued.`)
      }
      const created: Transaction[] = items.map((q) => {
        q.status = 'Issued'
        q.employeeId = emp.id
        q.location = emp.office
        q.updatedAt = nowIso()
        return {
          ...base(),
          refNo: input.refNo,
          type: 'EQUIPMENT_ISSUE',
          date: input.date,
          itemType: 'equipment',
          itemId: q.id,
          itemCode: q.assetNo,
          itemName: `${q.name} — ${q.brand} ${q.model}`,
          unit: 'unit',
          quantity: 1,
          supplierId: null,
          employeeId: emp.id,
          office: emp.office,
          remarks: input.remarks,
        }
      })
      db.transactions.push(...created)
      return created
    }),

  returnEquipment: (input) =>
    request((db) => {
      const q = findOr404(db.equipment, input.equipmentId, 'Equipment')
      if (q.status !== 'Issued' || !q.employeeId) throw new ServiceError('invalid', `${q.assetNo} is not issued.`)
      const emp = db.employees.find((e) => e.id === q.employeeId)
      const t: Transaction = {
        ...base(),
        refNo: nextRefNo(db.transactions, 'PRS', input.date),
        type: 'EQUIPMENT_RETURN',
        date: input.date,
        itemType: 'equipment',
        itemId: q.id,
        itemCode: q.assetNo,
        itemName: `${q.name} — ${q.brand} ${q.model}`,
        unit: 'unit',
        quantity: 1,
        supplierId: null,
        employeeId: q.employeeId,
        office: emp?.office ?? '',
        remarks: input.remarks,
      }
      q.status = 'Available'
      q.employeeId = null
      q.condition = input.condition
      q.location = 'Supply Stockroom'
      q.updatedAt = nowIso()
      db.transactions.push(t)
      return t
    }),
}
