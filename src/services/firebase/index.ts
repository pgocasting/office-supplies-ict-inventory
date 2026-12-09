import type { InventoryServices } from '../types'
import { auth, maintenance, notifications, settings, users } from './admin'
import { equipment, supplies } from './inventory'
import { categories, employees, suppliers } from './master-data'
import { transactions } from './transactions'

/** Firebase (Authentication + Cloud Firestore) implementation of every service. */
export const firebaseServices: InventoryServices = {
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
