import { firebaseServices } from './firebase'
import type { InventoryServices } from './types'

export * from './types'

/**
 * The only place the UI gets data from: Firebase Authentication + Cloud Firestore.
 * Pages and hooks import `services`, never Firebase directly.
 */
export const services: InventoryServices = firebaseServices
