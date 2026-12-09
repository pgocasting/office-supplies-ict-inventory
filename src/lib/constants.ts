import type { IctStatus, Supply } from '../types'

export const ICT_TYPES = [
  'Desktop',
  'Laptop',
  'Monitor',
  'Printer',
  'Scanner',
  'UPS',
  'Network Device',
  'Projector',
  'Others',
]

export const ICT_STATUSES: IctStatus[] = ['Serviceable', 'For Repair', 'Unserviceable', 'Condemned']

export const OFFICES = [
  "Governor's Office",
  'ICT Office',
  'HR Office',
  'Budget Office',
  "Treasurer's Office",
  'Accounting Office',
  'Engineering Office',
  'Health Office',
  'Supply Office',
]

export const SUPPLY_CATEGORIES = [
  'Paper',
  'Writing Instruments',
  'Filing & Storage',
  'Ink & Toner',
  'Cleaning',
  'Others',
]

export const UNITS = ['pc', 'ream', 'box', 'pack', 'bottle', 'cartridge', 'roll', 'set', 'gallon']

/** Status colors (reserved — always shown with an icon + label). */
export const STATUS_TONE: Record<IctStatus, 'good' | 'warning' | 'serious' | 'critical'> = {
  Serviceable: 'good',
  'For Repair': 'warning',
  Unserviceable: 'serious',
  Condemned: 'critical',
}

export const TONE_ICON = { good: '✓', warning: '!', serious: '▲', critical: '✕' } as const

export type StockLevel = 'In stock' | 'Low stock' | 'Out of stock'

export function stockLevel(s: Supply): StockLevel {
  if (s.qty <= 0) return 'Out of stock'
  if (s.qty <= s.reorderLevel) return 'Low stock'
  return 'In stock'
}

export const STOCK_TONE: Record<StockLevel, 'good' | 'warning' | 'critical'> = {
  'In stock': 'good',
  'Low stock': 'warning',
  'Out of stock': 'critical',
}
