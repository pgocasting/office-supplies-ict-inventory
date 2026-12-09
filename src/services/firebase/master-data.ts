import { deleteDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore'
import type { Category, CategoryInput, Employee, EmployeeInput, Equipment } from '@/types'
import { ServiceError, type CrudService } from '../types'
import { C, call, col, fromDoc, getOr404, listAll, newRef, nowIso, ref, sameKey, toData } from './common'

async function countWhere(name: string, field: string, value: string) {
  return (await getDocs(query(col(name), where(field, '==', value)))).size
}

export const categories: CrudService<Category, CategoryInput> = {
  list: () => call(() => listAll<Category>(C.categories)),
  create: (input) =>
    call(async () => {
      const all = await listAll<Category>(C.categories)
      if (all.some((c) => sameKey(c.code, input.code))) throw new ServiceError('conflict', `Category code ${input.code} is already in use.`)
      const r = newRef(C.categories)
      const c: Category = { ...input, id: r.id, createdAt: nowIso() }
      await setDoc(r, toData(c))
      return c
    }),
  update: (id, input) =>
    call(async () => {
      const c = await getOr404<Category>(C.categories, id, 'Category')
      if (input.code) {
        const all = await listAll<Category>(C.categories)
        if (all.some((x) => x.id !== id && sameKey(x.code, input.code))) throw new ServiceError('conflict', `Category code ${input.code} is already in use.`)
      }
      if (input.type && input.type !== c.type && (await categoryUse(id)))
        throw new ServiceError('invalid', 'Items already use this category, so its type cannot change.')
      await updateDoc(ref(C.categories, id), input)
      return { ...c, ...input }
    }),
  remove: (id) =>
    call(async () => {
      await getOr404<Category>(C.categories, id, 'Category')
      const n = await categoryUse(id)
      if (n) throw new ServiceError('conflict', `${n} item${n === 1 ? '' : 's'} still use this category. Move them first.`)
      await deleteDoc(ref(C.categories, id))
    }),
}

async function categoryUse(id: string) {
  return (await countWhere(C.supplies, 'categoryId', id)) + (await countWhere(C.equipment, 'categoryId', id))
}

async function heldBy(employeeId: string) {
  const snap = await getDocs(query(col(C.equipment), where('employeeId', '==', employeeId)))
  return snap.docs.map((d) => fromDoc<Equipment>(d)).filter((q) => q.status === 'Issued').length
}

export const employees: CrudService<Employee, EmployeeInput> = {
  list: () => call(() => listAll<Employee>(C.employees)),
  create: (input) =>
    call(async () => {
      const all = await listAll<Employee>(C.employees)
      if (all.some((e) => sameKey(e.employeeNo, input.employeeNo))) throw new ServiceError('conflict', `Employee No. ${input.employeeNo} is already in use.`)
      const r = newRef(C.employees)
      const e: Employee = { ...input, id: r.id, createdAt: nowIso() }
      await setDoc(r, toData(e))
      return e
    }),
  update: (id, input) =>
    call(async () => {
      const e = await getOr404<Employee>(C.employees, id, 'Employee')
      if (input.employeeNo) {
        const all = await listAll<Employee>(C.employees)
        if (all.some((x) => x.id !== id && sameKey(x.employeeNo, input.employeeNo)))
          throw new ServiceError('conflict', `Employee No. ${input.employeeNo} is already in use.`)
      }
      if (input.status === 'Inactive' && e.status === 'Active') {
        const held = await heldBy(id)
        if (held) throw new ServiceError('invalid', `${e.name} still holds ${held} equipment. Return it before deactivating.`)
      }
      await updateDoc(ref(C.employees, id), input)
      return { ...e, ...input }
    }),
  remove: (id) =>
    call(async () => {
      const e = await getOr404<Employee>(C.employees, id, 'Employee')
      const held = await heldBy(id)
      if (held) throw new ServiceError('conflict', `${e.name} still holds ${held} equipment. Return it first.`)
      await deleteDoc(ref(C.employees, id))
    }),
}
