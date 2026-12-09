import type { AppSettings } from '@/types'

/** Settings for a new installation. Organization details start blank. */
export function defaultSettings(): AppSettings {
  return {
    agencyName: '',
    officeName: '',
    address: '',
    fiscalYear: new Date().getFullYear(),
    prefixes: { stockIn: 'DR', stockOut: 'RIS', issue: 'PAR' },
    notifications: { lowStock: true, repair: true },
  }
}

/** Dashboard display options. */
export const DASHBOARD = {
  chartMonths: 6,
  recentTransactions: 6,
}
