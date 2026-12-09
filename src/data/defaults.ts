import type { AppSettings } from '@/types'

/** Settings for a new installation. Organization details and signatories start blank. */
export function defaultSettings(): AppSettings {
  return {
    agencyName: '',
    officeName: '',
    address: '',
    fiscalYear: new Date().getFullYear(),
    defaultReorderLevel: 5,
    prefixes: { stockIn: 'DR', stockOut: 'RIS', issue: 'PAR' },
    signatories: { preparedBy: '', preparedByPosition: '', approvedBy: '', approvedByPosition: '' },
    notifications: { lowStock: true, repair: true },
  }
}

/**
 * The built-in Administrator, created only when no account exists. It signs in
 * first and adds every other user in User Management. Change its password
 * after the first sign-in (Settings → Profile).
 */
export const DEFAULT_ADMIN = {
  name: 'System Administrator',
  email: 'admin@inventory.local',
  username: 'admin',
  password: 'admin1234',
}

/** Dashboard display options. */
export const DASHBOARD = {
  chartMonths: 6,
  recentTransactions: 6,
}
