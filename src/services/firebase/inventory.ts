import { deleteDoc, runTransaction, writeBatch } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { Equipment, EquipmentInput, Supply, SupplyInput, Transaction } from '@/types'
import { ServiceError, type CrudService } from '../types'
import { actorName, C, call, getOr404, listAll, newRef, nextRef, notFound, nowIso, ref, sameKey, toData, today } from './common'

async function checkSupplyCode(code: string | undefined, id?: string) {
  if (!code) return
  const all = await listAll<Supply>(C.supplies)
  if (all.some((x) => x.id !== id && sameKey(x.code, code))) throw new ServiceError('conflict', `Item code ${code} is already in use.`)
}

/** A logged change of quantity that is not a delivery or issuance, so stock cards still reconcile. */
function adjustment(s: Supply, quantity: number, remarks: string, refNo: string): Transaction {
  const date = today()
  const r = newRef(C.transactions)
  return {
    id: r.id,
    refNo,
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

export const supplies: CrudService<Supply, SupplyInput> = {
  list: () => call(() => listAll<Supply>(C.supplies)),
  create: (input) =>
    call(async () => {
      await checkSupplyCode(input.code)
      const at = nowIso()
      const r = newRef(C.supplies)
      const s: Supply = { ...input, id: r.id, createdAt: at, updatedAt: at }
      const batch = writeBatch(db)
      batch.set(r, toData(s))
      if (s.quantity > 0) {
        const t = adjustment(s, s.quantity, 'Beginning balance', await nextRef('ADJ', today()))
        batch.set(ref(C.transactions, t.id), toData(t))
      }
      await batch.commit()
      return s
    }),
  update: (id, input) =>
    call(async () => {
      await checkSupplyCode(input.code, id)
      const before = await getOr404<Supply>(C.supplies, id, 'Supply item')
      const adjRef = input.quantity !== undefined && input.quantity !== before.quantity ? await nextRef('ADJ', today()) : ''
      return runTransaction(db, async (tx) => {
        const snap = await tx.get(ref(C.supplies, id))
        if (!snap.exists()) notFound('Supply item')
        const current = { ...(snap.data() as Supply), id }
        const next: Supply = { ...current, ...input, updatedAt: nowIso() }
        tx.update(ref(C.supplies, id), toData(next))
        const diff = input.quantity === undefined ? 0 : input.quantity - current.quantity
        if (diff !== 0) {
          const t = adjustment(next, diff, 'Inventory adjustment (edited quantity)', adjRef || (await nextRef('ADJ', today())))
          tx.set(ref(C.transactions, t.id), toData(t))
        }
        return next
      })
    }),
  remove: (id) =>
    call(async () => {
      await getOr404<Supply>(C.supplies, id, 'Supply item')
      await deleteDoc(ref(C.supplies, id))
    }),
}

async function checkEquipmentKeys(input: Partial<EquipmentInput>, id?: string) {
  if (!input.assetNo && !input.serialNo) return
  const all = await listAll<Equipment>(C.equipment)
  if (input.assetNo && all.some((x) => x.id !== id && sameKey(x.assetNo, input.assetNo)))
    throw new ServiceError('conflict', `Asset No. ${input.assetNo} is already in use.`)
  if (input.serialNo && all.some((x) => x.id !== id && sameKey(x.serialNo, input.serialNo)))
    throw new ServiceError('conflict', `Serial No. ${input.serialNo} is already recorded.`)
}

export const equipment: CrudService<Equipment, EquipmentInput> = {
  list: () => call(() => listAll<Equipment>(C.equipment)),
  create: (input) =>
    call(async () => {
      if (input.status === 'Issued') throw new ServiceError('invalid', 'Use Stock Out / Issuance to assign equipment.')
      await checkEquipmentKeys(input)
      const at = nowIso()
      const r = newRef(C.equipment)
      const e: Equipment = { ...input, status: input.status ?? 'Available', employeeId: null, id: r.id, createdAt: at, updatedAt: at }
      const batch = writeBatch(db)
      batch.set(r, toData(e))
      await batch.commit()
      return e
    }),
  update: (id, input) =>
    call(async () => {
      await checkEquipmentKeys(input, id)
      return runTransaction(db, async (tx) => {
        const snap = await tx.get(ref(C.equipment, id))
        if (!snap.exists()) notFound('Equipment')
        const e = { ...(snap.data() as Equipment), id }
        if (input.status && input.status !== e.status && (input.status === 'Issued' || e.status === 'Issued'))
          throw new ServiceError('invalid', 'Issue or return equipment through Stock Out / Issuance.')
        const next: Equipment = { ...e, ...input, updatedAt: nowIso() }
        tx.update(ref(C.equipment, id), toData(next))
        return next
      })
    }),
  remove: (id) =>
    call(async () => {
      const e = await getOr404<Equipment>(C.equipment, id, 'Equipment')
      if (e.status === 'Issued') throw new ServiceError('conflict', `${e.assetNo} is issued. Return it before deleting.`)
      await deleteDoc(ref(C.equipment, id))
    }),
}
