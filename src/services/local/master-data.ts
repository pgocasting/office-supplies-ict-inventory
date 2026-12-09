import type { Category, CategoryInput, Employee, EmployeeInput, Supplier, SupplierInput } from '@/types'
import { ServiceError, type CrudService } from '../types'
import { findOr404, newId, nowIso, request, sameKey } from './store'

export const categories: CrudService<Category, CategoryInput> = {
  list: () => request((db) => db.categories),
  create: (input) =>
    request((db) => {
      if (db.categories.some((c) => sameKey(c.code, input.code)))
        throw new ServiceError('conflict', `Category code ${input.code} is already in use.`)
      const c: Category = { ...input, id: newId('cat'), createdAt: nowIso() }
      db.categories.push(c)
      return c
    }),
  update: (id, input) =>
    request((db) => {
      const c = findOr404(db.categories, id, 'Category')
      if (input.code && db.categories.some((x) => x.id !== id && sameKey(x.code, input.code!)))
        throw new ServiceError('conflict', `Category code ${input.code} is already in use.`)
      if (input.type && input.type !== c.type && inUse(db, id))
        throw new ServiceError('invalid', 'Items already use this category, so its type cannot change.')
      Object.assign(c, input)
      return c
    }),
  remove: (id) =>
    request((db) => {
      findOr404(db.categories, id, 'Category')
      const n = inUse(db, id)
      if (n) throw new ServiceError('conflict', `${n} item${n === 1 ? '' : 's'} still use this category. Move them first.`)
      db.categories = db.categories.filter((c) => c.id !== id)
    }),
}

function inUse(db: { supplies: { categoryId: string }[]; equipment: { categoryId: string }[] }, id: string) {
  return db.supplies.filter((s) => s.categoryId === id).length + db.equipment.filter((e) => e.categoryId === id).length
}

export const suppliers: CrudService<Supplier, SupplierInput> = {
  list: () => request((db) => db.suppliers),
  create: (input) =>
    request((db) => {
      if (db.suppliers.some((s) => sameKey(s.name, input.name)))
        throw new ServiceError('conflict', `A supplier named ${input.name} already exists.`)
      const s: Supplier = { ...input, id: newId('sup'), createdAt: nowIso() }
      db.suppliers.push(s)
      return s
    }),
  update: (id, input) =>
    request((db) => {
      const s = findOr404(db.suppliers, id, 'Supplier')
      if (input.name && db.suppliers.some((x) => x.id !== id && sameKey(x.name, input.name!)))
        throw new ServiceError('conflict', `A supplier named ${input.name} already exists.`)
      Object.assign(s, input)
      return s
    }),
  remove: (id) =>
    request((db) => {
      findOr404(db.suppliers, id, 'Supplier')
      const n = db.supplies.filter((s) => s.supplierId === id).length + db.equipment.filter((e) => e.supplierId === id).length
      if (n) throw new ServiceError('conflict', `${n} item${n === 1 ? ' is' : 's are'} linked to this supplier. Set it to Inactive instead.`)
      db.suppliers = db.suppliers.filter((s) => s.id !== id)
    }),
}

export const employees: CrudService<Employee, EmployeeInput> = {
  list: () => request((db) => db.employees),
  create: (input) =>
    request((db) => {
      if (db.employees.some((e) => sameKey(e.employeeNo, input.employeeNo)))
        throw new ServiceError('conflict', `Employee No. ${input.employeeNo} is already in use.`)
      const e: Employee = { ...input, id: newId('emp'), createdAt: nowIso() }
      db.employees.push(e)
      return e
    }),
  update: (id, input) =>
    request((db) => {
      const e = findOr404(db.employees, id, 'Employee')
      if (input.employeeNo && db.employees.some((x) => x.id !== id && sameKey(x.employeeNo, input.employeeNo!)))
        throw new ServiceError('conflict', `Employee No. ${input.employeeNo} is already in use.`)
      if (input.status === 'Inactive' && e.status === 'Active') {
        const held = db.equipment.filter((q) => q.employeeId === id && q.status === 'Issued').length
        if (held) throw new ServiceError('invalid', `${e.name} still holds ${held} equipment. Return it before deactivating.`)
      }
      Object.assign(e, input)
      return e
    }),
  remove: (id) =>
    request((db) => {
      const e = findOr404(db.employees, id, 'Employee')
      const held = db.equipment.filter((q) => q.employeeId === id && q.status === 'Issued').length
      if (held) throw new ServiceError('conflict', `${e.name} still holds ${held} equipment. Return it first.`)
      db.employees = db.employees.filter((x) => x.id !== id)
    }),
}
