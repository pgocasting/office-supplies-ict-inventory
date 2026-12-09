import type { AppNotification, AppUser } from '@/types'
import {
  ServiceError,
  type AuthService,
  type MaintenanceService,
  type NotificationService,
  type SettingsService,
  type UserService,
} from '../types'
import { findOr404, getSession, newId, nowIso, request, sameKey, setSession } from './store'

function checkUnique(users: AppUser[], input: Partial<AppUser>, id?: string) {
  if (input.email && users.some((u) => u.id !== id && sameKey(u.email, input.email!)))
    throw new ServiceError('conflict', `${input.email} is already used by another account.`)
  if (input.username && users.some((u) => u.id !== id && sameKey(u.username, input.username!)))
    throw new ServiceError('conflict', `Username ${input.username} is taken.`)
}

const currentUserId = () => getSession()?.userId

export const users: UserService = {
  list: () => request((db) => db.users),
  create: ({ password, ...input }) =>
    request((db) => {
      checkUnique(db.users, input)
      const u: AppUser = { ...input, id: newId('usr'), lastLogin: null, createdAt: nowIso() }
      db.users.push(u)
      db.passwords[u.id] = password
      return u
    }),
  update: (id, input) =>
    request((db) => {
      const u = findOr404(db.users, id, 'User')
      checkUnique(db.users, input, id)
      if (id === currentUserId()) {
        if (input.status === 'Inactive') throw new ServiceError('forbidden', 'You cannot deactivate your own account.')
        if (input.role && input.role !== u.role && u.role === 'Administrator')
          throw new ServiceError('forbidden', 'You cannot remove your own Administrator role.')
      }
      Object.assign(u, input)
      return u
    }),
  remove: (id) =>
    request((db) => {
      findOr404(db.users, id, 'User')
      if (id === currentUserId()) throw new ServiceError('forbidden', 'You cannot delete your own account.')
      db.users = db.users.filter((u) => u.id !== id)
      delete db.passwords[id]
    }),
  resetPassword: (id, password) =>
    request((db) => {
      findOr404(db.users, id, 'User')
      db.passwords[id] = password
    }),
}

export const settings: SettingsService = {
  get: () => request((db) => db.settings),
  update: (patch) =>
    request((db) => {
      db.settings = { ...db.settings, ...patch }
      return db.settings
    }),
}

export const notifications: NotificationService = {
  list: () =>
    request((db) => {
      const { lowStock, repair } = db.settings.notifications
      const list: Omit<AppNotification, 'read'>[] = []
      // an alert is as old as the item's last stock movement (or edit), whichever is later
      const lastMove = new Map<string, string>()
      for (const t of db.transactions) if ((lastMove.get(t.itemId) ?? '') < t.createdAt) lastMove.set(t.itemId, t.createdAt)
      const since = (id: string, updatedAt: string) => {
        const m = lastMove.get(id)
        return m && m > updatedAt ? m : updatedAt
      }
      if (lowStock) {
        for (const s of db.supplies) {
          if (s.quantity > s.reorderLevel) continue
          const out = s.quantity <= 0
          list.push({
            id: `stock-${s.id}-${out ? 'out' : 'low'}`,
            kind: out ? 'out-of-stock' : 'low-stock',
            title: out ? `${s.name} is out of stock` : `${s.name} is running low`,
            description: out
              ? `Reorder level is ${s.reorderLevel} ${s.unit}.`
              : `${s.quantity} ${s.unit} left · reorder level ${s.reorderLevel}.`,
            createdAt: since(s.id, s.updatedAt),
            href: `/office-supplies?status=${out ? 'Out of Stock' : 'Low Stock'}`,
          })
        }
      }
      if (repair) {
        for (const q of db.equipment) {
          if (q.condition !== 'For Repair' || q.status === 'Disposed') continue
          list.push({
            id: `repair-${q.id}`,
            kind: 'repair',
            title: `${q.assetNo} needs repair`,
            description: `${q.name} — ${q.brand} ${q.model}${q.remarks ? ` · ${q.remarks}` : ''}`,
            createdAt: since(q.id, q.updatedAt),
            href: `/ict-equipment?condition=For Repair`,
          })
        }
      }
      return list
        .map((n) => ({ ...n, read: db.readNotifications.includes(n.id) }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    }),
  markRead: (id) =>
    request((db) => {
      if (!db.readNotifications.includes(id)) db.readNotifications.push(id)
    }),
  markAllRead: () =>
    request((db) => {
      const ids = new Set(db.readNotifications)
      db.supplies.forEach((s) => {
        ids.add(`stock-${s.id}-out`)
        ids.add(`stock-${s.id}-low`)
      })
      db.equipment.forEach((q) => ids.add(`repair-${q.id}`))
      db.readNotifications = [...ids]
    }),
}

export const auth: AuthService = {
  currentUser: () =>
    request((db) => {
      const s = getSession()
      const u = s && db.users.find((x) => x.id === s.userId)
      return u && u.status === 'Active' ? u : null
    }),
  signIn: (email, password, remember = true) =>
    request((db) => {
      const u = db.users.find((x) => sameKey(x.email, email) || sameKey(x.username, email))
      if (!u || db.passwords[u.id] === undefined || db.passwords[u.id] !== password)
        throw new ServiceError('invalid', 'Incorrect email or password.')
      if (u.status !== 'Active') throw new ServiceError('forbidden', 'This account is inactive. Ask an administrator to activate it.')
      u.lastLogin = nowIso()
      setSession({ userId: u.id, signedInAt: u.lastLogin }, remember)
      return u
    }),
  signOut: () => request(() => setSession(null)),
  updateProfile: (input) =>
    request((db) => {
      const u = findOr404(db.users, currentUserId() ?? '', 'User')
      checkUnique(db.users, input, u.id)
      Object.assign(u, input)
      return u
    }),
  changePassword: (current, next) =>
    request((db) => {
      const id = currentUserId() ?? ''
      findOr404(db.users, id, 'User')
      if (db.passwords[id] !== current) throw new ServiceError('invalid', 'Current password is incorrect.')
      db.passwords[id] = next
    }),
}

export const maintenance: MaintenanceService = {
  clearInventory: () =>
    request((db) => {
      db.categories = []
      db.suppliers = []
      db.employees = []
      db.supplies = []
      db.equipment = []
      db.transactions = []
      db.readNotifications = []
    }),
  exportData: () =>
    request((db) => {
      const { passwords: _omit, ...rest } = db
      void _omit
      return JSON.stringify({ exportedAt: nowIso(), ...rest }, null, 2)
    }),
}
