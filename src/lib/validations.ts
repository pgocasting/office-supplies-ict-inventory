import { z } from 'zod'
import type { CategoryType, Condition, EquipmentStatus, RecordStatus, Role } from '@/types'
import { CONDITIONS, ROLES } from './constants'
import { today } from './util'

/*
 * Form rules (zod). Uniqueness checks take the values already used by
 * *other* records, lower-cased, so the record being edited doesn't clash
 * with itself. The services check the same rules again.
 */

export const keyOf = (s: string) => s.trim().toLowerCase()
/** Lower-cased values of `pick` for every record except the one being edited. */
export function takenBy<T extends { id: string }>(list: T[] | undefined, editingId: string | undefined, pick: (t: T) => string) {
  return new Set((list ?? []).filter((x) => x.id !== editingId).map((x) => keyOf(pick(x))).filter(Boolean))
}

const required = (label: string) => z.string().trim().min(1, `${label} is required`)
const unique = (label: string, taken: Set<string>, msg: string) =>
  required(label).refine((v) => !taken.has(keyOf(v)), msg)

const money = z.number({ error: 'Enter the cost' }).min(0, 'Cannot be negative').max(100_000_000, 'Cost looks too large')
const count = (min = 0) =>
  z
    .number({ error: 'Enter a number' })
    .int('Whole numbers only')
    .min(min, min === 0 ? 'Cannot be negative' : `Must be at least ${min}`)
    .max(1_000_000, 'Number looks too large')

const pastDate = required('Date').refine((d) => d <= today(), 'Date cannot be in the future')
const optionalEmail = z.union([z.literal(''), z.email('Enter a valid email address')])
const phone = z
  .string()
  .trim()
  .refine((v) => !v || /^[0-9+()\-\s]{7,20}$/.test(v), 'Enter a valid phone number')
const remarks = z.string().trim().max(300, 'Keep it under 300 characters')
const status = z.enum(['Active', 'Inactive'] as [RecordStatus, ...RecordStatus[]])

// ---------- Inventory ----------

export const supplySchema = (codes: Set<string>) =>
  z.object({
    code: unique('Item code', codes, 'This item code is already in use'),
    name: required('Item name').max(120, 'Keep it under 120 characters'),
    description: z.string().trim().max(200, 'Keep it under 200 characters'),
    categoryId: required('Category'),
    unit: required('Unit'),
    quantity: count(),
    reorderLevel: count(),
    supplierId: z.string(),
    location: z.string().trim().max(80),
  })
export type SupplyValues = z.infer<ReturnType<typeof supplySchema>>

export const equipmentSchema = (taken: { assetNos: Set<string>; serialNos: Set<string> }) =>
  z.object({
    assetNo: unique('Asset number', taken.assetNos, 'This asset number is already in use'),
    name: required('Item name').max(120),
    categoryId: required('Category'),
    brand: required('Brand').max(60),
    model: required('Model').max(80),
    serialNo: z
      .string()
      .trim()
      .refine((v) => !v || !taken.serialNos.has(keyOf(v)), 'This serial number is already recorded'),
    acquisitionDate: pastDate,
    cost: money,
    condition: z.enum(CONDITIONS as [Condition, ...Condition[]]),
    status: z.enum(['Available', 'Issued', 'Unserviceable', 'Disposed'] as [EquipmentStatus, ...EquipmentStatus[]]),
    supplierId: z.string(),
    location: z.string().trim().max(80),
    remarks,
  })
export type EquipmentValues = z.infer<ReturnType<typeof equipmentSchema>>

// ---------- Transactions ----------

export const stockInSchema = z
  .object({
    date: pastDate,
    refNo: required('Reference no.').max(40),
    supplierId: required('Supplier'),
    remarks,
    lines: z
      .array(z.object({ supplyId: required('Item'), quantity: count(1) }))
      .min(1, 'Add at least one item'),
  })
  .superRefine((v, ctx) => duplicateLines(v.lines, ctx))
export type StockInValues = z.infer<typeof stockInSchema>

/** `onHand` = current quantity per supply id. */
export const stockOutSchema = (onHand: Map<string, { qty: number; unit: string }>) =>
  z
    .object({
      date: pastDate,
      refNo: required('RIS no.').max(40),
      employeeId: required('Requesting employee'),
      remarks,
      lines: z.array(z.object({ supplyId: required('Item'), quantity: count(1) })).min(1, 'Add at least one item'),
    })
    .superRefine((v, ctx) => {
      duplicateLines(v.lines, ctx)
      v.lines.forEach((l, i) => {
        const s = onHand.get(l.supplyId)
        if (s && Number.isFinite(l.quantity) && l.quantity > s.qty) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', i, 'quantity'],
            message: s.qty === 0 ? 'Out of stock' : `Only ${s.qty} ${s.unit} on hand`,
          })
        }
      })
    })
export type StockOutValues = z.infer<ReturnType<typeof stockOutSchema>>

function duplicateLines(lines: { supplyId: string }[], ctx: z.RefinementCtx) {
  const seen = new Set<string>()
  lines.forEach((l, i) => {
    if (!l.supplyId) return
    if (seen.has(l.supplyId))
      ctx.addIssue({ code: 'custom', path: ['lines', i, 'supplyId'], message: 'Item is already listed above' })
    seen.add(l.supplyId)
  })
}

export const issueEquipmentSchema = z.object({
  date: pastDate,
  refNo: required('PAR / ICS no.').max(40),
  employeeId: required('Accountable employee'),
  equipmentIds: z.array(z.string()).min(1, 'Select at least one equipment'),
  remarks,
})
export type IssueEquipmentValues = z.infer<typeof issueEquipmentSchema>

export const returnEquipmentSchema = z.object({
  date: pastDate,
  condition: z.enum(CONDITIONS as [Condition, ...Condition[]]),
  remarks,
})
export type ReturnEquipmentValues = z.infer<typeof returnEquipmentSchema>

// ---------- Master data ----------

export const employeeSchema = (employeeNos: Set<string>) =>
  z.object({
    employeeNo: unique('Employee no.', employeeNos, 'This employee number is already in use'),
    name: required('Full name').max(100),
    position: required('Position').max(100),
    office: required('Office'),
    email: optionalEmail,
    phone,
    status,
  })
export type EmployeeValues = z.infer<ReturnType<typeof employeeSchema>>

export const categorySchema = (taken: { codes: Set<string>; names: Set<string> }) =>
  z.object({
    code: unique('Code', taken.codes, 'This code is already in use').regex(
      /^[A-Za-z0-9-]{2,8}$/,
      '2–8 letters, numbers or dashes',
    ),
    name: unique('Name', taken.names, 'A category with this name already exists').max(60),
    type: z.enum(['Supply', 'Equipment'] as [CategoryType, ...CategoryType[]]),
    description: z.string().trim().max(200, 'Keep it under 200 characters'),
  })
export type CategoryValues = z.infer<ReturnType<typeof categorySchema>>

export const supplierSchema = (names: Set<string>) =>
  z.object({
    name: unique('Supplier name', names, 'A supplier with this name already exists').max(100),
    contactPerson: z.string().trim().max(80),
    phone,
    email: optionalEmail,
    address: z.string().trim().max(200),
    tin: z
      .string()
      .trim()
      .refine((v) => !v || /^\d{3}-\d{3}-\d{3}(-\d{3,5})?$/.test(v), 'Use the format 000-000-000-000'),
    status,
  })
export type SupplierValues = z.infer<ReturnType<typeof supplierSchema>>

// ---------- Users, auth, settings ----------

const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters')
  .regex(/[A-Za-z]/, 'Include a letter')
  .regex(/[0-9]/, 'Include a number')
const username = required('Username').regex(/^[a-z0-9._]{3,20}$/, '3–20 lowercase letters, numbers, dots or underscores')
const matching = <T extends { password: string; confirm: string }>(v: T) => v.password === v.confirm
const mismatch = { path: ['confirm'], message: 'Passwords do not match' }

export const userSchema = (taken: { emails: Set<string>; usernames: Set<string> }) =>
  z.object({
    name: required('Full name').max(100),
    email: z
      .email('Enter a valid email address')
      .refine((v) => !taken.emails.has(keyOf(v)), 'Another account uses this email'),
    username: username.refine((v) => !taken.usernames.has(keyOf(v)), 'This username is taken'),
    role: z.enum(ROLES as [Role, ...Role[]]),
    status,
  })
export type UserValues = z.infer<ReturnType<typeof userSchema>>

/** New account: the user fields plus the initial password the administrator hands over. */
export const newUserSchema = (taken: { emails: Set<string>; usernames: Set<string> }) =>
  userSchema(taken)
    .extend({ password: newPassword, confirm: z.string() })
    .refine(matching, mismatch)
export type NewUserValues = z.infer<ReturnType<typeof newUserSchema>>

export const setPasswordSchema = z.object({ password: newPassword, confirm: z.string() }).refine(matching, mismatch)
export type SetPasswordValues = z.infer<typeof setPasswordSchema>

export const loginSchema = z.object({
  email: required('Email or username'),
  password: z.string().min(1, 'Password is required'),
  remember: z.boolean(),
})
export type LoginValues = z.infer<typeof loginSchema>

export const profileSchema = z.object({
  name: required('Full name').max(100),
  email: z.email('Enter a valid email address'),
})
export type ProfileValues = z.infer<typeof profileSchema>

export const passwordSchema = z
  .object({
    current: z.string().min(1, 'Enter your current password'),
    next: newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })
export type PasswordValues = z.infer<typeof passwordSchema>

export const organizationSchema = z.object({
  agencyName: required('Agency name').max(120),
  officeName: required('Office name').max(120),
  address: z.string().trim().max(200),
  fiscalYear: z.number({ error: 'Enter a year' }).int().min(2000, 'Enter a valid year').max(2100, 'Enter a valid year'),
})
export type OrganizationValues = z.infer<typeof organizationSchema>

const prefix = required('Prefix').regex(/^[A-Z]{2,6}$/, '2–6 capital letters')
export const inventorySettingsSchema = z.object({
  defaultReorderLevel: count(),
  prefixes: z.object({ stockIn: prefix, stockOut: prefix, issue: prefix }),
})
export type InventorySettingsValues = z.infer<typeof inventorySettingsSchema>

export const signatoriesSchema = z.object({
  preparedBy: z.string().trim().max(80),
  preparedByPosition: z.string().trim().max(80),
  approvedBy: z.string().trim().max(80),
  approvedByPosition: z.string().trim().max(80),
})
export type SignatoriesValues = z.infer<typeof signatoriesSchema>
