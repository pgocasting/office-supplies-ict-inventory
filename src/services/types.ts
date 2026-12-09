import type {
  AppNotification,
  AppSettings,
  AppUser,
  Category,
  CategoryInput,
  Employee,
  EmployeeInput,
  Equipment,
  EquipmentInput,
  IssueEquipmentInput,
  ReturnEquipmentInput,
  StockInInput,
  StockOutInput,
  Supplier,
  SupplierInput,
  Supply,
  SupplyInput,
  Transaction,
  UserInput,
} from '@/types'

/**
 * The contract between the UI and the data layer.
 *
 * The app currently runs on a temporary browser implementation (`services/local`).
 * To connect Firebase, write a Firebase implementation of these same interfaces
 * and switch the export in `services/index.ts`: pages and hooks only ever import `services`.
 */

export interface CrudService<T, TInput> {
  list(): Promise<T[]>
  create(input: TInput): Promise<T>
  update(id: string, input: Partial<TInput>): Promise<T>
  remove(id: string): Promise<void>
}

export interface TransactionService {
  list(): Promise<Transaction[]>
  /** Receive supplies (one delivery receipt, many lines). */
  stockIn(input: StockInInput): Promise<Transaction[]>
  /** Issue supplies against a requisition (RIS). */
  stockOut(input: StockOutInput): Promise<Transaction[]>
  /** Assign equipment to an accountable employee (PAR/ICS). */
  issueEquipment(input: IssueEquipmentInput): Promise<Transaction[]>
  /** Take equipment back into the stockroom. */
  returnEquipment(input: ReturnEquipmentInput): Promise<Transaction>
}

export interface UserService {
  list(): Promise<AppUser[]>
  /** Create an account with an initial password the administrator gives the user. */
  create(input: UserInput & { password: string }): Promise<AppUser>
  update(id: string, input: Partial<UserInput>): Promise<AppUser>
  remove(id: string): Promise<void>
  /** Replace a user's password (administrator action). */
  resetPassword(id: string, password: string): Promise<void>
}

export interface SettingsService {
  get(): Promise<AppSettings>
  update(patch: Partial<AppSettings>): Promise<AppSettings>
}

export interface NotificationService {
  list(): Promise<AppNotification[]>
  markRead(id: string): Promise<void>
  markAllRead(): Promise<void>
}

export interface AuthService {
  /** The signed-in user, or null. */
  currentUser(): Promise<AppUser | null>
  signIn(email: string, password: string, remember?: boolean): Promise<AppUser>
  signOut(): Promise<void>
  updateProfile(input: Pick<AppUser, 'name' | 'email'>): Promise<AppUser>
  changePassword(current: string, next: string): Promise<void>
}

export interface MaintenanceService {
  /** Delete every inventory record (items, master data, transactions). Accounts and settings stay. */
  clearInventory(): Promise<void>
  /** JSON snapshot of all records (for backup/download). */
  exportData(): Promise<string>
}

export interface InventoryServices {
  categories: CrudService<Category, CategoryInput>
  suppliers: CrudService<Supplier, SupplierInput>
  employees: CrudService<Employee, EmployeeInput>
  supplies: CrudService<Supply, SupplyInput>
  equipment: CrudService<Equipment, EquipmentInput>
  transactions: TransactionService
  users: UserService
  settings: SettingsService
  notifications: NotificationService
  auth: AuthService
  maintenance: MaintenanceService
}

/** A request the data layer refused (validation, conflict, not found, network). */
export class ServiceError extends Error {
  readonly code: 'conflict' | 'not-found' | 'invalid' | 'forbidden' | 'unavailable'

  constructor(code: ServiceError['code'], message: string) {
    super(message)
    this.name = 'ServiceError'
    this.code = code
  }
}
