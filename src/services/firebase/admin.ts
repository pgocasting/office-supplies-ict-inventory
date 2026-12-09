import { deleteApp, initializeApp } from 'firebase/app'
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  inMemoryPersistence,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updatePassword,
  type User,
} from 'firebase/auth'
import { arrayUnion, getDoc, getDocs, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { auth as fbAuth, db, firebaseConfig } from '@/lib/firebase'
import { defaultSettings } from '@/data'
import type { AppNotification, AppSettings, AppUser, Equipment, Supply, Transaction } from '@/types'
import {
  ServiceError,
  type AuthService,
  type MaintenanceService,
  type NotificationService,
  type SettingsService,
  type UserService,
} from '../types'
import { C, call, col, fromDoc, getOr404, listAll, nowIso, ref, sameKey, setActorName, toData } from './common'

/*
 * Accounts: Firebase Authentication holds the email and password; the
 * `users/{uid}` document holds the profile (name, username, role, status).
 * `usernames/{username}` maps a username to its email so people can sign in
 * with either.
 */

const usernameKey = (u: string) => u.trim().toLowerCase()

function checkUnique(list: AppUser[], input: Partial<AppUser>, id?: string) {
  if (input.email && list.some((u) => u.id !== id && sameKey(u.email, input.email)))
    throw new ServiceError('conflict', `${input.email} is already used by another account.`)
  if (input.username && list.some((u) => u.id !== id && sameKey(u.username, input.username)))
    throw new ServiceError('conflict', `Username ${input.username} is taken.`)
}

/**
 * Creates a sign-in account without signing the administrator out: the new
 * account is made on a second, temporary Firebase app instance.
 */
async function createAuthAccount(email: string, password: string) {
  const temp = initializeApp(firebaseConfig, `create-user-${Date.now()}`)
  try {
    const tempAuth = getAuth(temp)
    await setPersistence(tempAuth, inMemoryPersistence)
    const cred = await createUserWithEmailAndPassword(tempAuth, email, password)
    await fbSignOut(tempAuth)
    return cred.user.uid
  } finally {
    await deleteApp(temp)
  }
}

export const users: UserService = {
  list: () => call(() => listAll<AppUser>(C.users)),
  create: ({ password, ...input }) =>
    call(async () => {
      checkUnique(await listAll<AppUser>(C.users), input)
      const uid = await createAuthAccount(input.email.trim(), password)
      const u: AppUser = { ...input, email: input.email.trim(), id: uid, lastLogin: null, createdAt: nowIso() }
      const batch = writeBatch(db)
      batch.set(ref(C.users, uid), toData(u))
      batch.set(ref(C.usernames, usernameKey(u.username)), { email: u.email, uid })
      await batch.commit()
      return u
    }),
  update: (id, input) =>
    call(async () => {
      const list = await listAll<AppUser>(C.users)
      const u = list.find((x) => x.id === id)
      if (!u) throw new ServiceError('not-found', 'User not found. It may have been deleted.')
      checkUnique(list, input, id)
      if (input.email && !sameKey(input.email, u.email))
        throw new ServiceError('invalid', 'The sign-in email cannot be changed here. Create a new account instead.')
      if (id === fbAuth.currentUser?.uid) {
        if (input.status === 'Inactive') throw new ServiceError('forbidden', 'You cannot deactivate your own account.')
        if (input.role && input.role !== u.role && u.role === 'Administrator')
          throw new ServiceError('forbidden', 'You cannot remove your own Administrator role.')
      }
      const next = { ...u, ...input, email: u.email }
      const batch = writeBatch(db)
      batch.update(ref(C.users, id), toData(next))
      if (usernameKey(next.username) !== usernameKey(u.username)) {
        batch.delete(ref(C.usernames, usernameKey(u.username)))
        batch.set(ref(C.usernames, usernameKey(next.username)), { email: u.email, uid: id })
      }
      await batch.commit()
      return next
    }),
  remove: (id) =>
    call(async () => {
      if (id === fbAuth.currentUser?.uid) throw new ServiceError('forbidden', 'You cannot delete your own account.')
      const u = await getOr404<AppUser>(C.users, id, 'User')
      const batch = writeBatch(db)
      batch.delete(ref(C.users, id))
      batch.delete(ref(C.usernames, usernameKey(u.username)))
      await batch.commit()
    }),
  sendPasswordReset: (id) =>
    call(async () => {
      const u = await getOr404<AppUser>(C.users, id, 'User')
      await sendPasswordResetEmail(fbAuth, u.email)
      return u.email
    }),
}

const SETTINGS = () => ref(C.meta, 'settings')
const READ = () => ref(C.meta, 'notifications')
const SETUP = () => ref(C.meta, 'setup')

async function loadSettings(): Promise<AppSettings> {
  const snap = await getDoc(SETTINGS())
  const d = defaultSettings()
  if (!snap.exists()) return d
  const s = snap.data() as Partial<AppSettings>
  return { ...d, ...s, prefixes: { ...d.prefixes, ...s.prefixes }, signatories: { ...d.signatories, ...s.signatories }, notifications: { ...d.notifications, ...s.notifications } }
}

export const settings: SettingsService = {
  get: () => call(loadSettings),
  update: (patch) =>
    call(async () => {
      const next = { ...(await loadSettings()), ...patch }
      await setDoc(SETTINGS(), next)
      return next
    }),
}

async function readIds(): Promise<string[]> {
  const snap = await getDoc(READ())
  return snap.exists() ? ((snap.data().read as string[]) ?? []) : []
}

export const notifications: NotificationService = {
  list: () =>
    call(async () => {
      const [cfg, supplyList, equipmentList, txns, read] = await Promise.all([
        loadSettings(),
        listAll<Supply>(C.supplies),
        listAll<Equipment>(C.equipment),
        listAll<Transaction>(C.transactions),
        readIds(),
      ])
      const list: Omit<AppNotification, 'read'>[] = []
      // an alert is as old as the item's last stock movement (or edit), whichever is later
      const lastMove = new Map<string, string>()
      for (const t of txns) if ((lastMove.get(t.itemId) ?? '') < t.createdAt) lastMove.set(t.itemId, t.createdAt)
      const since = (id: string, updatedAt: string) => {
        const m = lastMove.get(id)
        return m && m > updatedAt ? m : updatedAt
      }
      if (cfg.notifications.lowStock) {
        for (const s of supplyList) {
          if (s.quantity > s.reorderLevel) continue
          const out = s.quantity <= 0
          list.push({
            id: `stock-${s.id}-${out ? 'out' : 'low'}`,
            kind: out ? 'out-of-stock' : 'low-stock',
            title: out ? `${s.name} is out of stock` : `${s.name} is running low`,
            description: out ? `Reorder level is ${s.reorderLevel} ${s.unit}.` : `${s.quantity} ${s.unit} left · reorder level ${s.reorderLevel}.`,
            createdAt: since(s.id, s.updatedAt),
            href: `/office-supplies?status=${out ? 'Out of Stock' : 'Low Stock'}`,
          })
        }
      }
      if (cfg.notifications.repair) {
        for (const q of equipmentList) {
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
      const readSet = new Set(read)
      return list.map((n) => ({ ...n, read: readSet.has(n.id) })).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    }),
  markRead: (id) => call(() => setDoc(READ(), { read: arrayUnion(id) }, { merge: true })),
  markAllRead: () =>
    call(async () => {
      const [supplyList, equipmentList] = await Promise.all([listAll<Supply>(C.supplies), listAll<Equipment>(C.equipment)])
      const ids = supplyList.flatMap((s) => [`stock-${s.id}-out`, `stock-${s.id}-low`]).concat(equipmentList.map((q) => `repair-${q.id}`))
      await setDoc(READ(), { read: arrayUnion(...ids) }, { merge: true })
    }),
}

/**
 * The signed-in person's profile. On a brand-new project (no `meta/setup`
 * document yet) the first account to sign in becomes the Administrator; the
 * security rules allow that exactly once.
 */
async function loadProfile(fbUser: User): Promise<AppUser | null> {
  const snap = await getDoc(ref(C.users, fbUser.uid))
  if (snap.exists()) return fromDoc<AppUser>(snap)
  const setup = await getDoc(SETUP())
  if (setup.exists()) return null
  const email = fbUser.email ?? ''
  const base = email.split('@')[0].toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 20)
  const at = nowIso()
  const u: AppUser = {
    id: fbUser.uid,
    name: fbUser.displayName || 'Administrator',
    email,
    username: base.length >= 3 ? base : 'admin',
    role: 'Administrator',
    status: 'Active',
    lastLogin: at,
    createdAt: at,
  }
  const batch = writeBatch(db)
  batch.set(ref(C.users, u.id), toData(u))
  batch.set(ref(C.usernames, usernameKey(u.username)), { email, uid: u.id })
  batch.set(SETUP(), { adminUid: u.id, createdAt: at })
  await batch.commit()
  return u
}

async function emailFor(identifier: string) {
  const id = identifier.trim()
  if (id.includes('@')) return id
  const snap = await getDoc(ref(C.usernames, usernameKey(id)))
  if (!snap.exists()) throw new ServiceError('invalid', 'Incorrect email or password.')
  return snap.data().email as string
}

export const auth: AuthService = {
  currentUser: () =>
    call(async () => {
      await fbAuth.authStateReady()
      const fbUser = fbAuth.currentUser
      if (!fbUser) return null
      const u = await loadProfile(fbUser)
      if (!u || u.status !== 'Active') {
        await fbSignOut(fbAuth)
        setActorName(null)
        return null
      }
      setActorName(u.name)
      return u
    }),
  signIn: (identifier, password, remember = true) =>
    call(async () => {
      const email = await emailFor(identifier)
      await setPersistence(fbAuth, remember ? browserLocalPersistence : browserSessionPersistence)
      const cred = await signInWithEmailAndPassword(fbAuth, email, password)
      const u = await loadProfile(cred.user)
      if (!u) {
        await fbSignOut(fbAuth)
        throw new ServiceError('forbidden', 'This account has no access to the inventory yet. Ask an administrator to add you in User Management.')
      }
      if (u.status !== 'Active') {
        await fbSignOut(fbAuth)
        throw new ServiceError('forbidden', 'This account is inactive. Ask an administrator to activate it.')
      }
      u.lastLogin = nowIso()
      await updateDoc(ref(C.users, u.id), { lastLogin: u.lastLogin })
      setActorName(u.name)
      return u
    }),
  signOut: () =>
    call(async () => {
      await fbSignOut(fbAuth)
      setActorName(null)
    }),
  updateProfile: (input) =>
    call(async () => {
      const uid = fbAuth.currentUser?.uid
      if (!uid) throw new ServiceError('forbidden', 'You are signed out. Sign in again.')
      const u = await getOr404<AppUser>(C.users, uid, 'User')
      if (input.email && !sameKey(input.email, u.email)) throw new ServiceError('invalid', 'Your sign-in email cannot be changed here.')
      await updateDoc(ref(C.users, uid), { name: input.name })
      setActorName(input.name)
      return { ...u, name: input.name }
    }),
  changePassword: (current, next) =>
    call(async () => {
      const user = fbAuth.currentUser
      if (!user?.email) throw new ServiceError('forbidden', 'You are signed out. Sign in again.')
      try {
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current))
      } catch {
        throw new ServiceError('invalid', 'Current password is incorrect.')
      }
      await updatePassword(user, next)
    }),
}

const INVENTORY = [C.categories, C.suppliers, C.employees, C.supplies, C.equipment, C.transactions]

export const maintenance: MaintenanceService = {
  clearInventory: () =>
    call(async () => {
      for (const name of INVENTORY) {
        const snap = await getDocs(col(name))
        // a batch holds at most 500 writes
        for (let i = 0; i < snap.docs.length; i += 400) {
          const batch = writeBatch(db)
          snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref))
          await batch.commit()
        }
      }
      await setDoc(READ(), { read: [] })
    }),
  exportData: () =>
    call(async () => {
      const out: Record<string, unknown> = { exportedAt: nowIso() }
      for (const name of [...INVENTORY, C.users]) out[name] = await listAll(name)
      out.settings = await loadSettings()
      return JSON.stringify(out, null, 2)
    }),
}
