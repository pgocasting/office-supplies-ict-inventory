import type { Role } from '@/types'

export type Permission =
  | 'inventory.write'
  | 'inventory.delete'
  | 'transactions.write'
  | 'masterdata.write'
  | 'masterdata.delete'
  | 'reports.view'
  | 'users.manage'
  | 'settings.manage'

/**
 * What each role may do. The UI hides actions a role can't perform;
 * once Firebase is connected, its security rules must enforce the same table.
 */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  Administrator: [
    'inventory.write',
    'inventory.delete',
    'transactions.write',
    'masterdata.write',
    'masterdata.delete',
    'reports.view',
    'users.manage',
    'settings.manage',
  ],
  'Property Custodian': [
    'inventory.write',
    'inventory.delete',
    'transactions.write',
    'masterdata.write',
    'masterdata.delete',
    'reports.view',
  ],
  Encoder: ['inventory.write', 'transactions.write', 'masterdata.write', 'reports.view'],
  Viewer: ['reports.view'],
}

export const PERMISSION_LABEL: Record<Permission, string> = {
  'inventory.write': 'Add & edit items',
  'inventory.delete': 'Delete items',
  'transactions.write': 'Record stock in / out',
  'masterdata.write': 'Edit employees, categories, suppliers',
  'masterdata.delete': 'Delete master data',
  'reports.view': 'View & print reports',
  'users.manage': 'Manage users',
  'settings.manage': 'Change system settings',
}

export const can = (role: Role | undefined, p: Permission) => !!role && ROLE_PERMISSIONS[role].includes(p)
