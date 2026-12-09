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

/** Dashboard display options. */
export const DASHBOARD = {
  chartMonths: 6,
  recentTransactions: 6,
}
