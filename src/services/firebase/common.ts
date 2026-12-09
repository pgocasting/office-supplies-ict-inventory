import { FirebaseError } from 'firebase/app'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  type DocumentData,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { ServiceError } from '../types'

/** Firestore collection names. */
export const C = {
  users: 'users',
  usernames: 'usernames',
  categories: 'categories',
  suppliers: 'suppliers',
  employees: 'employees',
  supplies: 'supplies',
  equipment: 'equipment',
  transactions: 'transactions',
  meta: 'meta',
} as const

export const col = (name: string) => collection(db, name)
export const ref = (name: string, id: string) => doc(db, name, id)
/** A new document reference with a Firestore-generated id. */
export const newRef = (name: string) => doc(col(name))

/** Document → record: the document id becomes `id`. */
export function fromDoc<T>(d: QueryDocumentSnapshot<DocumentData> | DocumentSnapshot<DocumentData>): T {
  return { ...(d.data() as object), id: d.id } as T
}

/** Record → document data: `id` is the document key, so it is not stored twice. */
export function toData<T extends { id?: string }>(r: T): Omit<T, 'id'> {
  const { id: _id, ...rest } = r
  void _id
  return rest
}

export async function listAll<T>(name: string): Promise<T[]> {
  const snap = await getDocs(col(name))
  return snap.docs.map((d) => fromDoc<T>(d))
}

export const nowIso = () => new Date().toISOString()

export const sameKey = (a: string | undefined, b: string | undefined) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase()

export function today() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

/** Next reference number for a prefix and year (e.g. ADJ-2026-0007), from the highest one stored. */
export async function nextRef(prefix: string, date: string) {
  const key = `${prefix}-${date.slice(0, 4)}-`
  const snap = await getDocs(
    query(col(C.transactions), where('refNo', '>=', key), where('refNo', '<', key + ''), orderBy('refNo', 'desc'), limit(1)),
  )
  const last = snap.docs[0]?.data().refNo as string | undefined
  const n = last ? Number(last.slice(key.length)) || 0 : 0
  return `${key}${String(n + 1).padStart(4, '0')}`
}

export async function getOr404<T>(name: string, id: string, label: string): Promise<T> {
  const snap = await getDoc(ref(name, id))
  if (!snap.exists()) notFound(label)
  return fromDoc<T>(snap)
}

export function notFound(label: string): never {
  throw new ServiceError('not-found', `${label} not found. It may have been deleted.`)
}

/** Name recorded on transactions ("Encoded by"). Set when the profile loads. */
let actor = 'System'
export const actorName = () => actor
export const setActorName = (name: string | null) => {
  actor = name ?? 'System'
}

/** Turns Firebase errors into the app's ServiceError, with messages people can act on. */
export function toServiceError(e: unknown): unknown {
  if (e instanceof ServiceError || !(e instanceof FirebaseError)) return e
  switch (e.code) {
    case 'permission-denied':
      return new ServiceError('forbidden', 'You do not have permission to do this.')
    case 'unavailable':
    case 'auth/network-request-failed':
      return new ServiceError('unavailable', 'Cannot reach the server. Check your internet connection and try again.')
    case 'not-found':
      return new ServiceError('not-found', 'That record no longer exists.')
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return new ServiceError('invalid', 'Incorrect email or password.')
    case 'auth/configuration-not-found':
    case 'auth/operation-not-allowed':
      return new ServiceError('unavailable', 'Sign-in is not set up yet. In Firebase console → Authentication, enable the Email/Password provider.')
    case 'failed-precondition':
      return new ServiceError('unavailable', 'The database is not ready. In Firebase console, create the Cloud Firestore database.')
    case 'auth/user-disabled':
      return new ServiceError('forbidden', 'This account is disabled.')
    case 'auth/too-many-requests':
      return new ServiceError('unavailable', 'Too many attempts. Wait a few minutes, then try again.')
    case 'auth/email-already-in-use':
      return new ServiceError('conflict', 'An account with this email already exists in Firebase Authentication.')
    case 'auth/weak-password':
      return new ServiceError('invalid', 'That password is too weak.')
    case 'auth/requires-recent-login':
      return new ServiceError('forbidden', 'For security, sign out and sign in again, then retry.')
    default:
      return new ServiceError('unavailable', e.message)
  }
}

/** Runs a service call and converts any Firebase error. */
export async function call<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (e) {
    throw toServiceError(e)
  }
}
