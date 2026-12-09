import { runTransaction, type Transaction as FsTransaction } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { Employee, Equipment, Supplier, Supply, Transaction } from '@/types'
import { ServiceError, type TransactionService } from '../types'
import { actorName, C, call, listAll, newRef, nextRef, notFound, nowIso, ref, toData } from './common'

/*
 * Every stock movement runs in a Firestore transaction: the item documents are
 * read and updated together with the new transaction records, so two people
 * issuing the same item at once can never push its quantity below zero.
 */

async function read<T>(tx: FsTransaction, name: string, id: string, label: string): Promise<T> {
  const snap = await tx.get(ref(name, id))
  if (!snap.exists()) notFound(label)
  return { ...(snap.data() as T), id }
}

function record(t: Omit<Transaction, 'id' | 'createdBy' | 'createdAt'>): Transaction {
  return { ...t, id: newRef(C.transactions).id, createdBy: actorName(), createdAt: nowIso() }
}

const equipmentName = (q: Equipment) => `${q.name} — ${q.brand} ${q.model}`

export const transactions: TransactionService = {
  list: () => call(() => listAll<Transaction>(C.transactions)),

  stockIn: (input) =>
    call(() =>
      runTransaction(db, async (tx) => {
        const supplier = await read<Supplier>(tx, C.suppliers, input.supplierId, 'Supplier')
        const ids = [...new Set(input.lines.map((l) => l.supplyId))]
        const items = new Map<string, Supply>()
        for (const id of ids) items.set(id, await read<Supply>(tx, C.supplies, id, 'Supply item'))
        const at = nowIso()
        const created = input.lines.map((l) => {
          const s = items.get(l.supplyId)!
          s.quantity += l.quantity
          return record({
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
          })
        })
        for (const s of items.values()) tx.update(ref(C.supplies, s.id), { quantity: s.quantity, updatedAt: at })
        for (const t of created) tx.set(ref(C.transactions, t.id), toData(t))
        return created
      }),
    ),

  stockOut: (input) =>
    call(() =>
      runTransaction(db, async (tx) => {
        const emp = await read<Employee>(tx, C.employees, input.employeeId, 'Employee')
        const need = new Map<string, number>()
        for (const l of input.lines) need.set(l.supplyId, (need.get(l.supplyId) ?? 0) + l.quantity)
        const items = new Map<string, Supply>()
        for (const id of need.keys()) items.set(id, await read<Supply>(tx, C.supplies, id, 'Supply item'))
        // Check every line before changing anything.
        for (const [id, q] of need) {
          const s = items.get(id)!
          if (q > s.quantity) throw new ServiceError('invalid', `Only ${s.quantity} ${s.unit} of ${s.name} on hand (requested ${q}).`)
        }
        const at = nowIso()
        const created = input.lines.map((l) => {
          const s = items.get(l.supplyId)!
          s.quantity -= l.quantity
          return record({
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
          })
        })
        for (const s of items.values()) tx.update(ref(C.supplies, s.id), { quantity: s.quantity, updatedAt: at })
        for (const t of created) tx.set(ref(C.transactions, t.id), toData(t))
        return created
      }),
    ),

  issueEquipment: (input) =>
    call(() =>
      runTransaction(db, async (tx) => {
        const emp = await read<Employee>(tx, C.employees, input.employeeId, 'Employee')
        if (emp.status !== 'Active') throw new ServiceError('invalid', `${emp.name} is inactive.`)
        const items: Equipment[] = []
        for (const id of input.equipmentIds) items.push(await read<Equipment>(tx, C.equipment, id, 'Equipment'))
        for (const q of items) {
          if (q.status !== 'Available') throw new ServiceError('invalid', `${q.assetNo} is not available (${q.status}).`)
          if (q.condition === 'Damaged' || q.condition === 'For Repair')
            throw new ServiceError('invalid', `${q.assetNo} is ${q.condition.toLowerCase()} and cannot be issued.`)
        }
        const at = nowIso()
        return items.map((q) => {
          tx.update(ref(C.equipment, q.id), { status: 'Issued', employeeId: emp.id, location: emp.office, updatedAt: at })
          const t = record({
            refNo: input.refNo,
            type: 'EQUIPMENT_ISSUE',
            date: input.date,
            itemType: 'equipment',
            itemId: q.id,
            itemCode: q.assetNo,
            itemName: equipmentName(q),
            unit: 'unit',
            quantity: 1,
            supplierId: null,
            employeeId: emp.id,
            office: emp.office,
            remarks: input.remarks,
          })
          tx.set(ref(C.transactions, t.id), toData(t))
          return t
        })
      }),
    ),

  returnEquipment: (input) =>
    call(async () => {
      const refNo = await nextRef('PRS', input.date)
      return runTransaction(db, async (tx) => {
        const q = await read<Equipment>(tx, C.equipment, input.equipmentId, 'Equipment')
        if (q.status !== 'Issued' || !q.employeeId) throw new ServiceError('invalid', `${q.assetNo} is not issued.`)
        const empSnap = await tx.get(ref(C.employees, q.employeeId))
        const office = empSnap.exists() ? ((empSnap.data() as Employee).office ?? '') : ''
        const t = record({
          refNo,
          type: 'EQUIPMENT_RETURN',
          date: input.date,
          itemType: 'equipment',
          itemId: q.id,
          itemCode: q.assetNo,
          itemName: equipmentName(q),
          unit: 'unit',
          quantity: 1,
          supplierId: null,
          employeeId: q.employeeId,
          office,
          remarks: input.remarks,
        })
        tx.update(ref(C.equipment, q.id), {
          status: 'Available',
          employeeId: null,
          condition: input.condition,
          location: 'Supply Stockroom',
          updatedAt: nowIso(),
        })
        tx.set(ref(C.transactions, t.id), toData(t))
        return t
      })
    }),
}
