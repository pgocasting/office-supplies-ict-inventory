import type { AppSettings, AppUser, Category, Employee, Equipment, Supplier, Supply, Transaction } from '@/types'
import { DEFAULT_ADMIN, defaultSettings } from './defaults'

export { DASHBOARD, DEFAULT_ADMIN, defaultSettings } from './defaults'

/** Everything the local (browser) data layer stores. */
export interface LocalDatabase {
  version: number
  categories: Category[]
  suppliers: Supplier[]
  employees: Employee[]
  supplies: Supply[]
  equipment: Equipment[]
  transactions: Transaction[]
  users: AppUser[]
  settings: AppSettings
  readNotifications: string[]
  /** Sign-in passwords by user id (local data layer only; Firebase Auth replaces this). */
  passwords: Record<string, string>
}

/**
 * Bump when the stored shape changes. A browser holding another version
 * starts over with an empty database (this also drops the old sample data).
 */
export const DB_VERSION = 5

/** Adds the built-in Administrator when there is no account, so someone can always sign in. */
export function ensureAdmin(db: LocalDatabase) {
  if (db.users.length > 0) return
  const { password, ...admin } = DEFAULT_ADMIN
  const user: AppUser = { ...admin, id: 'usr-admin', role: 'Administrator', status: 'Active', lastLogin: null, createdAt: new Date().toISOString() }
  db.users.push(user)
  db.passwords[user.id] = password
}

/** A new installation: no inventory records, only the built-in Administrator, default settings. */
export function createEmptyDatabase(): LocalDatabase {
  const db: LocalDatabase = {
    version: DB_VERSION,
    categories: [],
    suppliers: [],
    employees: [],
    supplies: [],
    equipment: [],
    transactions: [],
    users: [],
    settings: defaultSettings(),
    readNotifications: [],
    passwords: {},
  }
  ensureAdmin(db)
  return db
}
