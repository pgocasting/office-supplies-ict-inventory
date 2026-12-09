import {
  ArrowLeftRight,
  FileBarChart2,
  LayoutDashboard,
  Monitor,
  Package,
  PackageMinus,
  PackagePlus,
  Settings,
  Tags,
  Truck,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { Permission } from '@/lib/permissions'

export interface NavItem {
  title: string
  path: string
  icon: LucideIcon
  description: string
  /** Hidden from roles without this permission. */
  permission?: Permission
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

/** Sidebar, breadcrumbs and the search palette all read this list. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { title: 'Dashboard', path: '/', icon: LayoutDashboard, description: 'Inventory at a glance' },
      { title: 'Reports', path: '/reports', icon: FileBarChart2, description: 'Printable inventory reports' },
    ],
  },
  {
    label: 'Inventory',
    items: [
      { title: 'Office Supplies', path: '/office-supplies', icon: Package, description: 'Consumable stock and reorder levels' },
      { title: 'ICT Equipment', path: '/ict-equipment', icon: Monitor, description: 'Computers, printers and other assets' },
    ],
  },
  {
    label: 'Transactions',
    items: [
      { title: 'Stock In', path: '/stock-in', icon: PackagePlus, description: 'Receive deliveries' },
      { title: 'Stock Out / Issuance', path: '/stock-out', icon: PackageMinus, description: 'Issue supplies and equipment' },
      { title: 'Transactions', path: '/transactions', icon: ArrowLeftRight, description: 'All stock movements' },
    ],
  },
  {
    label: 'Master Data',
    items: [
      { title: 'Employees / End Users', path: '/employees', icon: Users, description: 'Accountable people and offices' },
      { title: 'Categories', path: '/categories', icon: Tags, description: 'Supply and equipment categories' },
      { title: 'Suppliers', path: '/suppliers', icon: Truck, description: 'Vendors and contacts' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { title: 'User Management', path: '/users', icon: UserCog, description: 'Accounts and roles', permission: 'users.manage' },
      { title: 'Settings', path: '/settings', icon: Settings, description: 'Profile, organization and preferences' },
    ],
  },
]

export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })))

/** Nav entry for a pathname (exact match). */
export const navFor = (pathname: string) => NAV_ITEMS.find((i) => i.path === pathname)
