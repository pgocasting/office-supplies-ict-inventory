import { AlertTriangle, CheckCircle2, CircleAlert, CircleDashed, XCircle, type LucideIcon } from 'lucide-react'
import type { Condition, EquipmentStatus, Role, Supply, SupplyStatus, Transaction, TxnType } from '@/types'

/** Reserved status colors; always shown with an icon and a label. */
export type Tone = 'good' | 'warning' | 'serious' | 'critical' | 'neutral'

export const TONE_ICON: Record<Tone, LucideIcon> = {
  good: CheckCircle2,
  warning: CircleAlert,
  serious: AlertTriangle,
  critical: XCircle,
  neutral: CircleDashed,
}

export const UNITS = ['pc', 'ream', 'box', 'pack', 'set', 'bottle', 'cartridge', 'roll', 'gallon', 'unit']

export const CONDITIONS: Condition[] = ['New', 'Good', 'Fair', 'Damaged', 'For Repair']
export const CONDITION_TONE: Record<Condition, Tone> = {
  New: 'good',
  Good: 'good',
  Fair: 'warning',
  'For Repair': 'serious',
  Damaged: 'critical',
}

export const EQUIPMENT_STATUSES: EquipmentStatus[] = ['Available', 'Issued', 'Unserviceable', 'Disposed']
export const EQUIPMENT_STATUS_TONE: Record<EquipmentStatus, Tone> = {
  Available: 'good',
  Issued: 'neutral',
  Unserviceable: 'serious',
  Disposed: 'critical',
}

export const SUPPLY_STATUSES: SupplyStatus[] = ['In Stock', 'Low Stock', 'Out of Stock']
export const SUPPLY_STATUS_TONE: Record<SupplyStatus, Tone> = {
  'In Stock': 'good',
  'Low Stock': 'warning',
  'Out of Stock': 'critical',
}

export function supplyStatus(s: Pick<Supply, 'quantity' | 'reorderLevel'>): SupplyStatus {
  if (s.quantity <= 0) return 'Out of Stock'
  if (s.quantity <= s.reorderLevel) return 'Low Stock'
  return 'In Stock'
}

export const TXN_LABEL: Record<TxnType, string> = {
  STOCK_IN: 'Stock In',
  STOCK_OUT: 'Stock Out',
  ADJUSTMENT: 'Adjustment',
  EQUIPMENT_ISSUE: 'Equipment Issue',
  EQUIPMENT_RETURN: 'Equipment Return',
}
export const TXN_TYPES = Object.keys(TXN_LABEL) as TxnType[]

/** + for stock coming in, − for going out (adjustments carry their own sign). */
export function signedQty(t: Transaction) {
  if (t.type === 'ADJUSTMENT') return t.quantity
  return t.type === 'STOCK_IN' || t.type === 'EQUIPMENT_RETURN' ? t.quantity : -t.quantity
}

export const ROLES: Role[] = ['Administrator', 'Property Custodian', 'Encoder', 'Viewer']
export const ROLE_DESCRIPTION: Record<Role, string> = {
  Administrator: 'Full access, including users and system settings',
  'Property Custodian': 'Manages inventory, issuances, master data and reports',
  Encoder: 'Encodes items and transactions; cannot delete',
  Viewer: 'Read-only access to inventory and reports',
}
