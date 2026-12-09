import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Eye, Monitor, Package, PackageMinus, RotateCcw, Search, Send } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Combobox } from '@/components/common/combobox'
import { FormField } from '@/components/common/form-field'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, ErrorState } from '@/components/common/states'
import { StatusBadge } from '@/components/common/status-badge'
import { LineItems, LineLabel, LineRow } from '@/components/forms/line-items'
import { useAuth } from '@/hooks/use-auth'
import { qk, useAppMutation, useEquipment, useLookups, useSettings, useSupplies, useTransactions } from '@/hooks/use-data'
import { services } from '@/services'
import { CONDITION_TONE } from '@/lib/constants'
import { fieldA11y } from '@/lib/form'
import { groupByRef, nextRefNo } from '@/lib/refs'
import { errorMessage, formatDate, matches, num, today } from '@/lib/util'
import { cn } from '@/lib/utils'
import {
  issueEquipmentSchema,
  stockOutSchema,
  type IssueEquipmentValues,
  type StockOutValues,
} from '@/lib/validations'
import type { Employee, Equipment, Supply } from '@/types'

export default function StockOutPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'equipment' ? 'equipment' : 'supplies'
  const { can } = useAuth()
  const txns = useTransactions()
  const { employee } = useLookups()

  const recent = useMemo(
    () =>
      groupByRef(
        (txns.data ?? []).filter((t) => (tab === 'supplies' ? t.type === 'STOCK_OUT' : t.type === 'EQUIPMENT_ISSUE')),
      ).slice(0, 8),
    [txns.data, tab],
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Stock Out / Issuance"
        description="Issue supplies against a requisition (RIS) or assign equipment to an accountable employee (PAR/ICS)"
        actions={
          <Button variant="outline" asChild>
            <Link to={`/transactions?type=${tab === 'supplies' ? 'STOCK_OUT' : 'EQUIPMENT_ISSUE'}`}>
              <Eye /> All issuances
            </Link>
          </Button>
        }
      />
      <Tabs value={tab} onValueChange={(v) => setParams(v === 'equipment' ? { tab: 'equipment' } : {}, { replace: true })}>
        <TabsList>
          <TabsTrigger value="supplies">
            <Package /> Supplies (RIS)
          </TabsTrigger>
          <TabsTrigger value="equipment">
            <Monitor /> Equipment (PAR / ICS)
          </TabsTrigger>
        </TabsList>

        <div className="mt-4 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Card>
            <TabsContent value="supplies" className="contents">
              <CardHeader>
                <CardTitle>Issue supplies</CardTitle>
                <CardDescription>Issued quantities are deducted from stock on hand.</CardDescription>
              </CardHeader>
              <CardContent>{can('transactions.write') ? <SuppliesIssueForm /> : <ViewOnly />}</CardContent>
            </TabsContent>
            <TabsContent value="equipment" className="contents">
              <CardHeader>
                <CardTitle>Issue equipment</CardTitle>
                <CardDescription>Assigned units become “Issued” under the accountable employee.</CardDescription>
              </CardHeader>
              <CardContent>{can('transactions.write') ? <EquipmentIssueForm /> : <ViewOnly />}</CardContent>
            </TabsContent>
          </Card>

          <Card className="self-start">
            <CardHeader>
              <CardTitle>Recent issuances</CardTitle>
              <CardDescription>{tab === 'supplies' ? 'Latest requisitions issued' : 'Latest equipment assignments'}</CardDescription>
            </CardHeader>
            <CardContent>
              {txns.isLoading ? (
                <div className="space-y-3">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12" />
                  ))}
                </div>
              ) : txns.error ? (
                <ErrorState error={txns.error} onRetry={() => txns.refetch()} className="py-4" />
              ) : recent.length === 0 ? (
                <EmptyState icon={PackageMinus} title="No issuances yet" className="py-4" />
              ) : (
                <ul className="divide-y">
                  {recent.map((r) => (
                    <li key={r.refNo} className="flex items-start justify-between gap-3 py-2.5 text-sm first:pt-0">
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-medium">{r.refNo}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {formatDate(r.date)} · {r.employeeId ? (employee.get(r.employeeId)?.name ?? r.office) : r.office}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-medium tabular-nums">
                          {num.format(r.qty)} {r.qty === 1 ? 'unit' : 'units'}
                        </p>
                        {tab === 'supplies' && (
                          <p className="text-xs text-muted-foreground">
                            {r.lines} item{r.lines === 1 ? '' : 's'}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </Tabs>
    </div>
  )
}

function ViewOnly() {
  return (
    <Alert>
      <AlertTitle>View only</AlertTitle>
      <AlertDescription>Your role can view issuances but cannot record them.</AlertDescription>
    </Alert>
  )
}

function FormSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-9" />
      <Skeleton className="h-9" />
      <Skeleton className="h-32" />
    </div>
  )
}

const employeeOptions = (list: Employee[]) =>
  list
    .filter((e) => e.status === 'Active')
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((e) => ({ value: e.id, label: e.name, keywords: `${e.employeeNo} ${e.office}`, hint: e.office }))

/** "Requested by" / "Accountable employee": a name that is not on the list yet is added to Employees. */
function useAddEmployee() {
  const qc = useQueryClient()
  return async (name: string) => {
    try {
      const list = qc.getQueryData<Employee[]>(qk.employees) ?? []
      const max = list.reduce((m, e) => Math.max(m, Number(e.employeeNo.match(/(\d+)$/)?.[1] ?? 0)), 0)
      const e = await services.employees.create({
        employeeNo: `EMP-${String(max + 1).padStart(4, '0')}`,
        name,
        position: '',
        office: '',
        email: '',
        phone: '',
        status: 'Active',
      })
      qc.setQueryData<Employee[]>(qk.employees, (old) => [...(old ?? []), e])
      toast.success(`${name} added to Employees`, { description: 'You can add their position and office later in Employees.' })
      return e.id
    } catch (err) {
      toast.error(errorMessage(err))
      throw err
    }
  }
}

const employeeHint = (e: Employee | undefined) =>
  e ? [e.position, e.office].filter(Boolean).join(' · ') || 'Position and office not set yet (Employees)' : undefined

// ---------- Supplies (RIS) ----------

function SuppliesIssueForm() {
  const [params] = useSearchParams()
  const supplies = useSupplies()
  const settings = useSettings()
  const txns = useTransactions()
  const { employees, isLoading } = useLookups()

  if (supplies.isLoading || settings.isLoading || txns.isLoading || isLoading) return <FormSkeleton />
  if (supplies.error) return <ErrorState error={supplies.error} onRetry={() => supplies.refetch()} />
  const ref = nextRefNo(txns.data ?? [], settings.data?.prefixes.stockOut ?? 'RIS', today())
  return (
    <SuppliesIssueFields
      key={ref}
      initialRef={ref}
      supplies={supplies.data ?? []}
      employees={employees}
      initialItem={params.get('item') ?? ''}
    />
  )
}

function SuppliesIssueFields({
  initialRef,
  supplies,
  employees,
  initialItem,
}: {
  initialRef: string
  supplies: Supply[]
  employees: Employee[]
  initialItem: string
}) {
  const addEmployee = useAddEmployee()
  const byId = useMemo(() => new Map(supplies.map((s) => [s.id, s])), [supplies])
  const onHand = useMemo(() => new Map(supplies.map((s) => [s.id, { qty: s.quantity, unit: s.unit }])), [supplies])
  const schema = useMemo(() => stockOutSchema(onHand), [onHand])
  const first = byId.get(initialItem)
  const defaults: StockOutValues = {
    date: today(),
    refNo: initialRef,
    employeeId: '',
    remarks: '',
    lines: [{ supplyId: first && first.quantity > 0 ? first.id : '', quantity: 1 }],
  }
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<StockOutValues>({ resolver: zodResolver(schema), defaultValues: defaults, mode: 'onTouched' })
  const { fields, append, remove } = useFieldArray({ control, name: 'lines' })
  const lines = useWatch({ control, name: 'lines' })
  const empId = useWatch({ control, name: 'employeeId' })
  const emp = employees.find((e) => e.id === empId)
  const totalQty = (lines ?? []).reduce((a, l) => a + (Number(l.quantity) || 0), 0)

  const itemOptions = supplies
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => ({
      value: s.id,
      label: s.name,
      keywords: s.code,
      hint: s.quantity > 0 ? `${num.format(s.quantity)} ${s.unit}` : 'Out of stock',
      disabled: s.quantity <= 0,
    }))

  const save = useAppMutation((v: StockOutValues) => services.transactions.stockOut(v), {
    success: (_d, v) => `${v.refNo} issued`,
    description: (d) => `${d.length} item${d.length === 1 ? '' : 's'} issued to ${emp?.name ?? 'employee'}`,
  })

  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FormField label="Date issued" htmlFor="so-date" required error={errors.date?.message}>
          <Input type="date" max={today()} {...register('date')} {...fieldA11y('so-date', errors.date)} />
        </FormField>
        <FormField label="RIS no." htmlFor="so-ref" required error={errors.refNo?.message}>
          <Input {...register('refNo')} {...fieldA11y('so-ref', errors.refNo)} className="font-mono" autoComplete="off" />
        </FormField>
        <FormField
          label="Requested by"
          htmlFor="so-employee"
          required
          error={errors.employeeId?.message}
          hint={employeeHint(emp)}
        >
          <Controller
            control={control}
            name="employeeId"
            render={({ field, fieldState }) => (
              <Combobox
                id="so-employee"
                value={field.value}
                onChange={field.onChange}
                options={employeeOptions(employees)}
                placeholder="Choose an employee"
                searchPlaceholder="Search or type a new name…"
                emptyText={employees.length ? "No match found." : "No employees yet. Type a name to add one."}
                onCreate={addEmployee}
                invalid={!!fieldState.error}
                describedBy="so-employee-msg"
              />
            )}
          />
        </FormField>
      </div>

      <LineItems
        headers={[{ label: 'Item' }, { label: 'Quantity' }, { label: 'On hand', className: 'text-right' }, { label: 'After issue', className: 'text-right' }]}
        onAdd={() => append({ supplyId: '', quantity: 1 })}
        error={errors.lines?.root?.message ?? errors.lines?.message}
        footer={
          <p className="text-sm">
            <span className="text-muted-foreground">Total quantity </span>
            <span className="font-semibold tabular-nums">{num.format(totalQty)}</span>
          </p>
        }
      >
        {fields.map((f, i) => {
          const e = errors.lines?.[i]
          const l = lines?.[i]
          const s = l?.supplyId ? byId.get(l.supplyId) : undefined
          const after = s ? s.quantity - (Number(l?.quantity) || 0) : null
          return (
            <LineRow key={f.id} index={i} onRemove={() => remove(i)} canRemove={fields.length > 1}>
              <div className="col-span-2 md:col-span-1">
                <LineLabel htmlFor={`so-item-${i}`}>Item</LineLabel>
                <Controller
                  control={control}
                  name={`lines.${i}.supplyId`}
                  render={({ field, fieldState }) => (
                    <Combobox
                      id={`so-item-${i}`}
                      value={field.value}
                      onChange={field.onChange}
                      options={itemOptions}
                      placeholder="Choose an item"
                      searchPlaceholder="Search name or code…"
                      emptyText={itemOptions.length ? "No match found." : "No supply items in stock."}
                      invalid={!!fieldState.error}
                      describedBy={`so-item-${i}-msg`}
                    />
                  )}
                />
                {e?.supplyId && (
                  <p id={`so-item-${i}-msg`} role="alert" className="mt-1 text-xs text-destructive">
                    {e.supplyId.message}
                  </p>
                )}
              </div>
              <div>
                <LineLabel htmlFor={`so-qty-${i}`}>Quantity</LineLabel>
                <Input
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  {...register(`lines.${i}.quantity`, { valueAsNumber: true })}
                  {...fieldA11y(`so-qty-${i}`, e?.quantity)}
                />
                {e?.quantity && (
                  <p id={`so-qty-${i}-msg`} role="alert" className="mt-1 text-xs text-destructive">
                    {e.quantity.message}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between text-sm md:block md:pt-2 md:text-right">
                <span className="text-xs text-muted-foreground md:hidden">On hand</span>
                <span className="tabular-nums">{s ? `${num.format(s.quantity)} ${s.unit}` : '—'}</span>
              </div>
              <div className="flex items-center justify-between text-sm md:block md:pt-2 md:text-right">
                <span className="text-xs text-muted-foreground md:hidden">After issue</span>
                <span className={cn('font-medium tabular-nums', after !== null && after < 0 && 'text-destructive', s && after !== null && after === 0 && 'text-warning-ink')}>
                  {after === null ? '—' : num.format(after)}
                </span>
              </div>
            </LineRow>
          )
        })}
      </LineItems>

      <FormField label="Purpose / remarks" htmlFor="so-remarks" error={errors.remarks?.message}>
        <Textarea rows={2} {...register('remarks')} {...fieldA11y('so-remarks', errors.remarks)} placeholder="e.g. Office use for December" />
      </FormField>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => reset(defaults)} disabled={save.isPending}>
          <RotateCcw /> Reset
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? <Spinner /> : <PackageMinus />}
          Issue supplies
        </Button>
      </div>
    </form>
  )
}

// ---------- Equipment (PAR / ICS) ----------

function EquipmentIssueForm() {
  const [params] = useSearchParams()
  const equipment = useEquipment()
  const settings = useSettings()
  const txns = useTransactions()
  const { employees, isLoading } = useLookups()

  if (equipment.isLoading || settings.isLoading || txns.isLoading || isLoading) return <FormSkeleton />
  if (equipment.error) return <ErrorState error={equipment.error} onRetry={() => equipment.refetch()} />
  const ref = nextRefNo(txns.data ?? [], settings.data?.prefixes.issue ?? 'PAR', today())
  const pre = params.get('equipment')
  return (
    <EquipmentIssueFields
      key={ref}
      initialRef={ref}
      equipment={equipment.data ?? []}
      employees={employees}
      initialIds={pre ? [pre] : []}
    />
  )
}

const issuable = (e: Equipment) => e.status === 'Available' && e.condition !== 'Damaged' && e.condition !== 'For Repair'

function EquipmentIssueFields({
  initialRef,
  equipment,
  employees,
  initialIds,
}: {
  initialRef: string
  equipment: Equipment[]
  employees: Employee[]
  initialIds: string[]
}) {
  const addEmployee = useAddEmployee()
  const [search, setSearch] = useState('')
  const available = useMemo(() => equipment.filter(issuable).sort((a, b) => a.assetNo.localeCompare(b.assetNo)), [equipment])
  const defaults: IssueEquipmentValues = {
    date: today(),
    refNo: initialRef,
    employeeId: '',
    equipmentIds: initialIds.filter((id) => available.some((e) => e.id === id)),
    remarks: '',
  }
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<IssueEquipmentValues>({ resolver: zodResolver(issueEquipmentSchema), defaultValues: defaults })
  const empId = useWatch({ control, name: 'employeeId' })
  const emp = employees.find((e) => e.id === empId)
  const shown = available.filter((e) => matches(search, e.assetNo, e.name, e.brand, e.model, e.serialNo))

  const save = useAppMutation((v: IssueEquipmentValues) => services.transactions.issueEquipment(v), {
    success: (_d, v) => `${v.refNo} recorded`,
    description: (d) => `${d.length} unit${d.length === 1 ? '' : 's'} issued to ${emp?.name ?? 'employee'}`,
  })

  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FormField label="Date issued" htmlFor="eq-date" required error={errors.date?.message}>
          <Input type="date" max={today()} {...register('date')} {...fieldA11y('eq-date', errors.date)} />
        </FormField>
        <FormField label="PAR / ICS no." htmlFor="eq-ref" required error={errors.refNo?.message}>
          <Input {...register('refNo')} {...fieldA11y('eq-ref', errors.refNo)} className="font-mono" autoComplete="off" />
        </FormField>
        <FormField
          label="Accountable employee"
          htmlFor="eq-employee"
          required
          error={errors.employeeId?.message}
          hint={employeeHint(emp)}
        >
          <Controller
            control={control}
            name="employeeId"
            render={({ field, fieldState }) => (
              <Combobox
                id="eq-employee"
                value={field.value}
                onChange={field.onChange}
                options={employeeOptions(employees)}
                placeholder="Choose an employee"
                searchPlaceholder="Search or type a new name…"
                emptyText={employees.length ? "No match found." : "No employees yet. Type a name to add one."}
                onCreate={addEmployee}
                invalid={!!fieldState.error}
                describedBy="eq-employee-msg"
              />
            )}
          />
        </FormField>
      </div>

      <Controller
        control={control}
        name="equipmentIds"
        render={({ field, fieldState }) => {
          const selected = new Set(field.value)
          const toggle = (id: string, on: boolean) => {
            const next = new Set(selected)
            if (on) next.add(id)
            else next.delete(id)
            field.onChange([...next])
          }
          return (
            <fieldset className="rounded-lg border" aria-describedby="eq-list-msg">
              <legend className="sr-only">Equipment to issue</legend>
              <div className="flex flex-col gap-2 border-b p-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-medium">
                  Available equipment <span className="font-normal text-muted-foreground">({available.length})</span>
                </p>
                <div className="relative sm:w-64">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter equipment…" className="h-8 pl-8" aria-label="Filter equipment" />
                </div>
              </div>
              {available.length === 0 ? (
                <EmptyState icon={Monitor} title="No equipment available" description="All serviceable units are issued." className="py-6" />
              ) : (
                <ScrollArea className="h-64">
                  <ul className="divide-y">
                    {shown.map((e) => (
                      <li key={e.id}>
                        <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-muted/50">
                          <Checkbox checked={selected.has(e.id)} onCheckedChange={(v) => toggle(e.id, v === true)} aria-label={`Select ${e.assetNo}`} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                              {e.name} — {e.brand} {e.model}
                            </span>
                            <span className="block truncate font-mono text-xs text-muted-foreground">
                              {e.assetNo} · SN {e.serialNo || '—'}
                            </span>
                          </span>
                          <StatusBadge tone={CONDITION_TONE[e.condition]} className="hidden sm:inline-flex">
                            {e.condition}
                          </StatusBadge>
                        </label>
                      </li>
                    ))}
                    {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No match for “{search}”.</li>}
                  </ul>
                </ScrollArea>
              )}
              <div className="border-t px-3 py-2.5 text-sm">
                <span className="text-muted-foreground">{selected.size} selected</span>
              </div>
              {fieldState.error && (
                <p id="eq-list-msg" role="alert" className="border-t px-3 py-2 text-xs text-destructive">
                  {fieldState.error.message}
                </p>
              )}
            </fieldset>
          )
        }}
      />

      <FormField label="Remarks" htmlFor="eq-remarks" error={errors.remarks?.message}>
        <Textarea rows={2} {...register('remarks')} {...fieldA11y('eq-remarks', errors.remarks)} placeholder="Purpose, accessories included…" />
      </FormField>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => reset(defaults)} disabled={save.isPending}>
          <RotateCcw /> Reset
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? <Spinner /> : <Send />}
          Issue equipment
        </Button>
      </div>
    </form>
  )
}
