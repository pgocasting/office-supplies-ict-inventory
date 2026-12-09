import type { InventoryServices } from '../types'
import { auth, notifications, settings, users } from './admin'
import { equipment, supplies } from './inventory'
import { categories, employees } from './master-data'
import { transactions } from './transactions'

/** Firebase (Authentication + Cloud Firestore) implementation of every service. */
export const firebaseServices: InventoryServices = {
  categories,
  employees,
  supplies,
  equipment,
  transactions,
  users,
  settings,
  notifications,
  auth,
}
