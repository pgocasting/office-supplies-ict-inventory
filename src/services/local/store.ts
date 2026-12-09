import { createEmptyDatabase, DB_VERSION, ensureAdmin, type LocalDatabase } from '@/data'
import type { Session } from '@/types'
import { ServiceError } from '../types'

/*
 * Temporary local data layer, used until Firebase is connected.
 * Records live in memory and are copied to this browser's localStorage, so they
 * survive a reload on this computer only. Nothing is sent to a server.
 */

const DB_KEY = 'inv.db'
const SESSION_KEY = 'inv.session'
/** Where earlier versions kept their sample data; removed on load. */
const LEGACY_KEYS = ['inv.mockdb']

function load(): LocalDatabase {
  try {
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k))
    const raw = localStorage.getItem(DB_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDatabase
      if (parsed.version === DB_VERSION) {
        ensureAdmin(parsed)
        return parsed
      }
    }
  } catch {
    // fall through to an empty database
  }
  return createEmptyDatabase()
}

const db: LocalDatabase = load()

export function getDb() {
  return db
}

function save() {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  } catch {
    // storage full or disabled: keep working in memory
  }
}

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

/** `remember` keeps the session after the browser closes; otherwise it ends with the tab. */
export function setSession(s: Session | null, remember = true) {
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
  if (s) (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(s))
}

/** Name of the signed-in user, recorded on transactions. */
export function actorName() {
  const s = getSession()
  return db.users.find((u) => u.id === s?.userId)?.name ?? 'System'
}

/**
 * Runs `fn` against the store like a request to a backend: asynchronously,
 * saving afterwards, and returning a copy so callers never mutate the store directly.
 * Errors thrown inside `fn` (ServiceError) reject the promise.
 */
export async function request<T>(fn: (db: LocalDatabase) => T): Promise<T> {
  await Promise.resolve()
  const result = fn(db)
  save()
  return result === undefined ? result : structuredClone(result)
}

export const nowIso = () => new Date().toISOString()

export const newId = (prefix: string) =>
  `${prefix}-${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10)}`

export const sameKey = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function findOr404<T extends { id: string }>(list: T[], id: string, label: string): T {
  const item = list.find((x) => x.id === id)
  if (!item) throw new ServiceError('not-found', `${label} not found. It may have been deleted.`)
  return item
}
