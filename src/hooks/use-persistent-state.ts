import { useEffect, useState } from 'react'

/** UI preference that survives a reload (localStorage). Not for records: use services. */
/** Pass `key = null` to keep the value in memory only. */
export function usePersistentState<T>(key: string | null, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = key && localStorage.getItem(key)
      if (raw) return JSON.parse(raw) as T
    } catch {
      // ignore
    }
    return typeof initial === 'function' ? (initial as () => T)() : initial
  })
  useEffect(() => {
    if (!key) return
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // ignore
    }
  }, [key, value])
  return [value, setValue] as const
}
