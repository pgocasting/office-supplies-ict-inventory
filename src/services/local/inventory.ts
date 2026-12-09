import type { Equipment, EquipmentInput, Supply, SupplyInput, Transaction } from '@/types'
import { ServiceError, type CrudService } from '../types'
import { actorName, findOr404, newId, nowIso, request, sameKey } from './store'
import { nextRefNo } from '@/lib/refs'

const today = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export const supplies: CrudService<Supply, SupplyInput> = {
  list: () => request((db) => db.supplies),
  create: (input) =>
    request((db) => {
      if (db.supplies.some((s) => sameKey(s.code, input.code)))
        throw new ServiceError('conflict', `Item code ${input.code} is already in use.`)
      const at = nowIso()
      const s: Supply = { ...input, id: newId('sup-item'), createdAt: at, updatedAt: at }
      db.supplies.push(s)
      if (s.quantity > 0) db.transactions.push(adjustment(db.transactions, s, s.quantity, 'Beginning balance'))
      return s
    }),
  update: (id, input) =>
    request((db) => {
      const s = findOr404(db.supplies, id, 'Supply item')
      if (input.code && db.supplies.some((x) => x.id !== id && sameKey(x.code, input.code!)))
        throw new ServiceError('conflict', `Item code ${input.code} is already in use.`)
      const diff = input.quantity === undefined ? 0 : input.quantity - s.quantity
      Object.assign(s, input, { updatedAt: nowIso() })
      // A hand-edited quantity is logged, so stock cards still reconcile.
      if (diff !== 0) db.transactions.push(adjustment(db.transactions, s, diff, 'Inventory adjustment (edited quantity)'))
      return s
    }),
  remove: (id) =>
    request((db) => {
      findOr404(db.supplies, id, 'Supply item')
      db.supplies = db.supplies.filter((s) => s.id !== id)
    }),
}

function adjustment(txns: Transaction[], s: Supply, quantity: number, remarks: string): Transaction {
  const date = today()
  return {
    id: newId('txn'),
    refNo: nextRefNo(txns, 'ADJ', date),
    type: 'ADJUSTMENT',
    date,
    itemType: 'supply',
    itemId: s.id,
    itemCode: s.code,
    itemName: s.name,
    unit: s.unit,
    quantity,
    supplierId: null,
    employeeId: null,
    office: '',
    remarks,
    createdBy: actorName(),
    createdAt: nowIso(),
  }
}

export const equipment: CrudService<Equipment, EquipmentInput> = {
  list: () => request((db) => db.equipment),
  create: (input) =>
    request((db) => {
      if (db.equipment.some((e) => sameKey(e.assetNo, input.assetNo)))
        throw new ServiceError('conflict', `Asset No. ${input.assetNo} is already in use.`)
      if (input.serialNo && db.equipment.some((e) => sameKey(e.serialNo, input.serialNo)))
        throw new ServiceError('conflict', `Serial No. ${input.serialNo} is already recorded.`)
      if (input.status === 'Issued') throw new ServiceError('invalid', 'Use Stock Out / Issuance to assign equipment.')
      const at = nowIso()
      const e: Equipment = { ...input, status: input.status ?? 'Available', employeeId: null, id: newId('eq'), createdAt: at, updatedAt: at }
      db.equipment.push(e)
      return e
    }),
  update: (id, input) =>
    request((db) => {
      const e = findOr404(db.equipment, id, 'Equipment')
      if (input.assetNo && db.equipment.some((x) => x.id !== id && sameKey(x.assetNo, input.assetNo!)))
        throw new ServiceError('conflict', `Asset No. ${input.assetNo} is already in use.`)
      if (input.serialNo && db.equipment.some((x) => x.id !== id && sameKey(x.serialNo, input.serialNo!)))
        throw new ServiceError('conflict', `Serial No. ${input.serialNo} is already recorded.`)
      if (input.status && input.status !== e.status && (input.status === 'Issued' || e.status === 'Issued'))
        throw new ServiceError('invalid', 'Issue or return equipment through Stock Out / Issuance.')
      Object.assign(e, input, { updatedAt: nowIso() })
      return e
    }),
  remove: (id) =>
    request((db) => {
      const e = findOr404(db.equipment, id, 'Equipment')
      if (e.status === 'Issued') throw new ServiceError('conflict', `${e.assetNo} is issued. Return it before deleting.`)
      db.equipment = db.equipment.filter((x) => x.id !== id)
    }),
}
