import { localServices } from './local'
import type { InventoryServices } from './types'

export * from './types'

/**
 * The only place the UI gets data from.
 * Right now this is `localServices` (records saved in this browser's localStorage).
 * To connect Firebase, write a Firebase implementation of `InventoryServices`
 * (e.g. `firebaseServices`) and export it here instead; no page needs to change.
 */
export const services: InventoryServices = localServices
