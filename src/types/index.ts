// Domain types shared by the services and UI.
// Keep these storage-agnostic so a Firebase/REST service can return the same shapes.

/** Calendar date as YYYY-MM-DD. */
export type ISODate = string
/** Date-time as an ISO 8601 string. */
export type ISODateTime = string

export type Role = 'Administrator' | 'Property Custodian' | 'Encoder' | 'Viewer'
export type RecordStatus = 'Active' | 'Inactive'
export type CategoryType = 'Supply' | 'Equipment'

export interface Category {
  id: string
  code: string
  name: string
  type: CategoryType
  description: string
  createdAt: ISODateTime
}

export interface Supplier {
  id: string
  name: string
  contactPerson: string
  phone: string
  email: string
  address: string
  tin: string
  status: RecordStatus
  createdAt: ISODateTime
}

export interface Employee {
  id: string
  employeeNo: string
  name: string
  /** No longer collected; older records may have it. */
  position?: string
  office: string
  /** No longer collected; older records may have it. */
  email?: string
  phone: string
  status: RecordStatus
  createdAt: ISODateTime
}

export type SupplyStatus = 'In Stock' | 'Out of Stock'

export interface Supply {
  id: string
  code: string
  name: string
  description: string
  categoryId: string
  unit: string
  quantity: number
  reorderLevel: number
  supplierId: string | null
  location: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export type Condition = 'New' | 'Good' | 'Fair' | 'Damaged' | 'For Repair'
export type EquipmentStatus = 'Available' | 'Issued' | 'Unserviceable' | 'Disposed'

export interface Equipment {
  id: string
  assetNo: string
  name: string
  categoryId: string
  brand: string
  model: string
  serialNo: string
  acquisitionDate: ISODate
  cost: number
  condition: Condition
  status: EquipmentStatus
  /** Accountable employee while the status is "Issued". */
  employeeId: string | null
  supplierId: string | null
  location: string
  remarks: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export type TxnType = 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT' | 'EQUIPMENT_ISSUE' | 'EQUIPMENT_RETURN'
export type ItemType = 'supply' | 'equipment'

/**
 * One line of stock movement. Item code/name/unit are copied in so history
 * still reads correctly after an item is renamed or deleted.
 * ADJUSTMENT quantities are signed (+ added, − removed); all others are positive.
 */
export interface Transaction {
  id: string
  refNo: string
  type: TxnType
  date: ISODate
  itemType: ItemType
  itemId: string
  itemCode: string
  itemName: string
  unit: string
  quantity: number
  supplierId: string | null
  employeeId: string | null
  office: string
  remarks: string
  createdBy: string
  createdAt: ISODateTime
}

export interface AppUser {
  id: string
  name: string
  email: string
  username: string
  role: Role
  status: RecordStatus
  lastLogin: ISODateTime | null
  createdAt: ISODateTime
}

export interface Signatories {
  preparedBy: string
  preparedByPosition: string
  approvedBy: string
  approvedByPosition: string
}

export interface AppSettings {
  agencyName: string
  officeName: string
  address: string
  fiscalYear: number
  defaultReorderLevel: number
  prefixes: { stockIn: string; stockOut: string; issue: string }
  signatories: Signatories
  notifications: { lowStock: boolean; repair: boolean }
}

export type NotificationKind = 'low-stock' | 'out-of-stock' | 'repair'

export interface AppNotification {
  id: string
  kind: NotificationKind
  title: string
  description: string
  createdAt: ISODateTime
  href?: string
  read: boolean
}

// ----- Inputs (what forms send to services) -----

export type CategoryInput = Omit<Category, 'id' | 'createdAt'>
export type SupplierInput = Omit<Supplier, 'id' | 'createdAt'>
export type EmployeeInput = Omit<Employee, 'id' | 'createdAt'>
export type SupplyInput = Omit<Supply, 'id' | 'createdAt' | 'updatedAt'>
export type EquipmentInput = Omit<Equipment, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'employeeId'> & {
  status?: EquipmentStatus
}
export type UserInput = Omit<AppUser, 'id' | 'createdAt' | 'lastLogin'>

export interface StockInLine {
  supplyId: string
  quantity: number
}
export interface StockInInput {
  date: ISODate
  refNo: string
  supplierId: string
  remarks: string
  lines: StockInLine[]
}

export interface StockOutLine {
  supplyId: string
  quantity: number
}
export interface StockOutInput {
  date: ISODate
  refNo: string
  employeeId: string
  remarks: string
  lines: StockOutLine[]
}

export interface IssueEquipmentInput {
  date: ISODate
  refNo: string
  employeeId: string
  equipmentIds: string[]
  remarks: string
}

export interface ReturnEquipmentInput {
  equipmentId: string
  date: ISODate
  condition: Condition
  remarks: string
}
