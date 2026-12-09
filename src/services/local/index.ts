import type { InventoryServices } from '../types'
import { auth, maintenance, notifications, settings, users } from './admin'
import { equipment, supplies } from './inventory'
import { categories, employees, suppliers } from './master-data'
import { transactions } from './transactions'

/** Temporary browser (localStorage) implementation of every service, until Firebase is connected. */
export const localServices: InventoryServices = {
  categories,
  suppliers,
  employees,
  supplies,
  equipment,
  transactions,
  users,
  settings,
  notifications,
  auth,
  maintenance,
}
