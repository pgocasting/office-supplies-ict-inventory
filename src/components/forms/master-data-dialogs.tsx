import { useMemo, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { FormField } from '@/components/common/form-field'
import { FormSelect } from './form-select'
import { useAppMutation, useCategories, useEmployees, useSuppliers } from '@/hooks/use-data'
import { services } from '@/services'
import { fieldA11y } from '@/lib/form'
import {
  categorySchema,
  employeeSchema,
  supplierSchema,
  takenBy,
  type CategoryValues,
  type EmployeeValues,
  type SupplierValues,
} from '@/lib/validations'
import type { Category, CategoryType, Employee, Supplier } from '@/types'

function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description ?? 'Fields marked * are required.'}</DialogDescription>
        </DialogHeader>
        {open && children}
      </DialogContent>
    </Dialog>
  )
}

function Footer({ onCancel, pending, label }: { onCancel: () => void; pending: boolean; label: string }) {
  return (
    <DialogFooter>
      <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
        Cancel
      </Button>
      <Button type="submit" disabled={pending}>
        {pending && <Spinner />}
        {label}
      </Button>
    </DialogFooter>
  )
}

const STATUS_OPTIONS = ['Active', 'Inactive']

// ---------- Employee ----------

export function EmployeeFormDialog({
  open,
  onOpenChange,
  employee,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  employee?: Employee | null
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={employee ? 'Edit employee' : 'Add employee'}>
      <EmployeeForm key={employee?.id ?? 'new'} employee={employee ?? undefined} onDone={() => onOpenChange(false)} />
    </FormDialog>
  )
}

function EmployeeForm({ employee, onDone }: { employee?: Employee; onDone: () => void }) {
  const list = useEmployees()
  const schema = useMemo(() => employeeSchema(takenBy(list.data, employee?.id, (e) => e.employeeNo)), [list.data, employee?.id])
  const offices = useMemo(
    () => [...new Set((list.data ?? []).map((e) => e.office).filter(Boolean))].sort(),
    [list.data],
  )
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<EmployeeValues>({
    resolver: zodResolver(schema),
    defaultValues: employee ?? { employeeNo: '', name: '', position: '', office: '', email: '', phone: '', status: 'Active' },
  })
  const save = useAppMutation(
    (v: EmployeeValues) => (employee ? services.employees.update(employee.id, v) : services.employees.create(v)),
    { success: (e) => (employee ? `${e.name} updated` : `${e.name} added`), onSuccess: onDone },
  )
  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Employee no." htmlFor="employeeNo" required error={errors.employeeNo?.message}>
          <Input {...register('employeeNo')} {...fieldA11y('employeeNo', errors.employeeNo)} className="font-mono" placeholder="EMP-0000" />
        </FormField>
        <FormField label="Full name" htmlFor="emp-name" required error={errors.name?.message}>
          <Input {...register('name')} {...fieldA11y('emp-name', errors.name)} autoComplete="off" />
        </FormField>
        <FormField label="Position" htmlFor="position" required error={errors.position?.message}>
          <Input {...register('position')} {...fieldA11y('position', errors.position)} />
        </FormField>
        <FormField label="Office / department" htmlFor="office" required error={errors.office?.message}>
          {/* free text, suggesting offices already in use */}
          <Input {...register('office')} {...fieldA11y('office', errors.office)} list="office-options" placeholder="e.g. General Services Office" autoComplete="off" />
          <datalist id="office-options">
            {offices.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </FormField>
        <FormField label="Email" htmlFor="emp-email" error={errors.email?.message}>
          <Input type="email" {...register('email')} {...fieldA11y('emp-email', errors.email)} autoComplete="off" />
        </FormField>
        <FormField label="Phone" htmlFor="emp-phone" error={errors.phone?.message}>
          <Input type="tel" {...register('phone')} {...fieldA11y('emp-phone', errors.phone)} placeholder="0917 000 0000" />
        </FormField>
        <FormField label="Status" htmlFor="emp-status" required error={errors.status?.message}>
          <FormSelect control={control} name="status" id="emp-status" options={STATUS_OPTIONS} />
        </FormField>
      </div>
      <Footer onCancel={onDone} pending={save.isPending} label={employee ? 'Save changes' : 'Add employee'} />
    </form>
  )
}

// ---------- Category ----------

export function CategoryFormDialog({
  open,
  onOpenChange,
  category,
  defaultType = 'Supply',
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  category?: Category | null
  defaultType?: CategoryType
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={category ? 'Edit category' : 'Add category'}>
      <CategoryForm key={category?.id ?? 'new'} category={category ?? undefined} defaultType={defaultType} onDone={() => onOpenChange(false)} />
    </FormDialog>
  )
}

function CategoryForm({ category, defaultType, onDone }: { category?: Category; defaultType: CategoryType; onDone: () => void }) {
  const list = useCategories()
  const schema = useMemo(
    () =>
      categorySchema({
        codes: takenBy(list.data, category?.id, (c) => c.code),
        names: takenBy(list.data, category?.id, (c) => c.name),
      }),
    [list.data, category?.id],
  )
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CategoryValues>({
    resolver: zodResolver(schema),
    defaultValues: category ?? { code: '', name: '', type: defaultType, description: '' },
  })
  const save = useAppMutation(
    (v: CategoryValues) => {
      const input = { ...v, code: v.code.toUpperCase() }
      return category ? services.categories.update(category.id, input) : services.categories.create(input)
    },
    { success: (c) => (category ? `${c.name} updated` : `${c.name} added`), onSuccess: onDone },
  )
  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Code" htmlFor="cat-code" required error={errors.code?.message} hint="Short code, e.g. PPR">
          <Input {...register('code')} {...fieldA11y('cat-code', errors.code)} className="font-mono uppercase" autoComplete="off" />
        </FormField>
        <FormField label="Type" htmlFor="cat-type" required error={errors.type?.message}>
          <FormSelect control={control} name="type" id="cat-type" options={['Supply', 'Equipment']} />
        </FormField>
        <FormField label="Name" htmlFor="cat-name" required wide error={errors.name?.message}>
          <Input {...register('name')} {...fieldA11y('cat-name', errors.name)} />
        </FormField>
        <FormField label="Description" htmlFor="cat-desc" wide error={errors.description?.message}>
          <Textarea rows={2} {...register('description')} {...fieldA11y('cat-desc', errors.description)} />
        </FormField>
      </div>
      <Footer onCancel={onDone} pending={save.isPending} label={category ? 'Save changes' : 'Add category'} />
    </form>
  )
}

// ---------- Supplier ----------

export function SupplierFormDialog({
  open,
  onOpenChange,
  supplier,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  supplier?: Supplier | null
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={supplier ? 'Edit supplier' : 'Add supplier'}>
      <SupplierForm key={supplier?.id ?? 'new'} supplier={supplier ?? undefined} onDone={() => onOpenChange(false)} />
    </FormDialog>
  )
}

function SupplierForm({ supplier, onDone }: { supplier?: Supplier; onDone: () => void }) {
  const list = useSuppliers()
  const schema = useMemo(() => supplierSchema(takenBy(list.data, supplier?.id, (s) => s.name)), [list.data, supplier?.id])
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SupplierValues>({
    resolver: zodResolver(schema),
    defaultValues: supplier ?? { name: '', contactPerson: '', phone: '', email: '', address: '', tin: '', status: 'Active' },
  })
  const save = useAppMutation(
    (v: SupplierValues) => (supplier ? services.suppliers.update(supplier.id, v) : services.suppliers.create(v)),
    { success: (s) => (supplier ? `${s.name} updated` : `${s.name} added`), onSuccess: onDone },
  )
  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Supplier name" htmlFor="sup-name" required wide error={errors.name?.message}>
          <Input {...register('name')} {...fieldA11y('sup-name', errors.name)} />
        </FormField>
        <FormField label="Contact person" htmlFor="sup-contact" error={errors.contactPerson?.message}>
          <Input {...register('contactPerson')} {...fieldA11y('sup-contact', errors.contactPerson)} />
        </FormField>
        <FormField label="Phone" htmlFor="sup-phone" error={errors.phone?.message}>
          <Input type="tel" {...register('phone')} {...fieldA11y('sup-phone', errors.phone)} />
        </FormField>
        <FormField label="Email" htmlFor="sup-email" error={errors.email?.message}>
          <Input type="email" {...register('email')} {...fieldA11y('sup-email', errors.email)} />
        </FormField>
        <FormField label="TIN" htmlFor="sup-tin" error={errors.tin?.message} hint="000-000-000-000">
          <Input {...register('tin')} {...fieldA11y('sup-tin', errors.tin)} className="font-mono" inputMode="numeric" />
        </FormField>
        <FormField label="Address" htmlFor="sup-address" wide error={errors.address?.message}>
          <Input {...register('address')} {...fieldA11y('sup-address', errors.address)} />
        </FormField>
        <FormField label="Status" htmlFor="sup-status" required error={errors.status?.message}>
          <FormSelect control={control} name="status" id="sup-status" options={STATUS_OPTIONS} />
        </FormField>
      </div>
      <Footer onCancel={onDone} pending={save.isPending} label={supplier ? 'Save changes' : 'Add supplier'} />
    </form>
  )
}
