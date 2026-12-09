import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, PackagePlus, RotateCcw } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { Combobox } from '@/components/common/combobox'
import { FormField } from '@/components/common/form-field'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState, ErrorState } from '@/components/common/states'
import { LineItems, LineLabel, LineRow } from '@/components/forms/line-items'
import { useAuth } from '@/hooks/use-auth'
import { useAppMutation, useLookups, useSettings, useSupplies, useTransactions } from '@/hooks/use-data'
import { services } from '@/services'
import { fieldA11y } from '@/lib/form'
import { groupByRef, nextRefNo } from '@/lib/refs'
import { formatDate, num, today } from '@/lib/util'
import { stockInSchema, type StockInValues } from '@/lib/validations'
import type { Supply } from '@/types'

export default function StockInPage() {
  const { can } = useAuth()
  const txns = useTransactions()
  const { supplier } = useLookups()

  const receipts = useMemo(() => groupByRef((txns.data ?? []).filter((t) => t.type === 'STOCK_IN')).slice(0, 8), [txns.data])

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Stock In"
        description="Record deliveries of office supplies (delivery receipt / invoice)"
        actions={
          <Button variant="outline" asChild>
            <Link to="/transactions?type=STOCK_IN">
              <Eye /> All receipts
            </Link>
          </Button>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader>
            <CardTitle>New delivery</CardTitle>
            <CardDescription>Received quantities are added to stock on hand.</CardDescription>
          </CardHeader>
          <CardContent>
            {can('transactions.write') ? (
              <StockInForm />
            ) : (
              <Alert>
                <AlertTitle>View only</AlertTitle>
                <AlertDescription>Your role can view receipts but cannot record deliveries.</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        <Card className="self-start">
          <CardHeader>
            <CardTitle>Recent receipts</CardTitle>
            <CardDescription>Latest deliveries recorded</CardDescription>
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
            ) : receipts.length === 0 ? (
              <EmptyState icon={PackagePlus} title="No deliveries yet" className="py-4" />
            ) : (
              <ul className="divide-y">
                {receipts.map((r) => (
                  <li key={r.refNo} className="flex items-start justify-between gap-3 py-2.5 text-sm first:pt-0">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-medium">{r.refNo}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatDate(r.date)} · {r.supplierId ? supplier.get(r.supplierId)?.name : '—'}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-medium tabular-nums">{num.format(r.qty)} units</p>
                      <p className="text-xs text-muted-foreground">
                        {r.lines} item{r.lines === 1 ? '' : 's'}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function StockInForm() {
  const [params] = useSearchParams()
  const supplies = useSupplies()
  const settings = useSettings()
  const txns = useTransactions()
  const { suppliers } = useLookups()

  if (supplies.isLoading || settings.isLoading || txns.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9" />
        <Skeleton className="h-9" />
        <Skeleton className="h-32" />
      </div>
    )
  }
  if (supplies.error) return <ErrorState error={supplies.error} onRetry={() => supplies.refetch()} />

  const ref = nextRefNo(txns.data ?? [], settings.data?.prefixes.stockIn ?? 'DR', today())
  return (
    <StockInFields
      key={ref}
      supplies={supplies.data ?? []}
      supplierOptions={suppliers.filter((s) => s.status === 'Active').map((s) => ({ value: s.id, label: s.name }))}
      initialRef={ref}
      initialItem={params.get('item') ?? ''}
    />
  )
}

function StockInFields({
  supplies,
  supplierOptions,
  initialRef,
  initialItem,
}: {
  supplies: Supply[]
  supplierOptions: { value: string; label: string }[]
  initialRef: string
  initialItem: string
}) {
  const byId = useMemo(() => new Map(supplies.map((s) => [s.id, s])), [supplies])
  const first = byId.get(initialItem)
  const defaults: StockInValues = {
    date: today(),
    refNo: initialRef,
    supplierId: first?.supplierId ?? '',
    remarks: '',
    lines: [{ supplyId: first?.id ?? '', quantity: 1 }],
  }
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<StockInValues>({ resolver: zodResolver(stockInSchema), defaultValues: defaults })
  const { fields, append, remove } = useFieldArray({ control, name: 'lines' })
  const lines = useWatch({ control, name: 'lines' })
  const totalQty = (lines ?? []).reduce((a, l) => a + (Number(l.quantity) || 0), 0)

  const itemOptions = supplies
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => ({ value: s.id, label: s.name, keywords: s.code, hint: `${num.format(s.quantity)} ${s.unit}` }))

  const save = useAppMutation((v: StockInValues) => services.transactions.stockIn(v), {
    success: (_d, v) => `Delivery ${v.refNo} recorded`,
    description: (d) => `${d.length} item${d.length === 1 ? '' : 's'} added to stock`,
    // the form then remounts with the next DR no. (its key), so it starts blank
  })

  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FormField label="Date received" htmlFor="si-date" required error={errors.date?.message}>
          <Input type="date" max={today()} {...register('date')} {...fieldA11y('si-date', errors.date)} />
        </FormField>
        <FormField label="DR / invoice no." htmlFor="si-ref" required error={errors.refNo?.message}>
          <Input {...register('refNo')} {...fieldA11y('si-ref', errors.refNo)} className="font-mono" autoComplete="off" />
        </FormField>
        <FormField label="Supplier" htmlFor="si-supplier" required error={errors.supplierId?.message}>
          <Controller
            control={control}
            name="supplierId"
            render={({ field, fieldState }) => (
              <Combobox
                id="si-supplier"
                value={field.value}
                onChange={field.onChange}
                options={supplierOptions}
                placeholder="Choose a supplier"
                searchPlaceholder="Search suppliers…"
                emptyText={supplierOptions.length ? "No match found." : "No suppliers yet. Add one under Master Data → Suppliers."}
                invalid={!!fieldState.error}
                describedBy="si-supplier-msg"
              />
            )}
          />
        </FormField>
      </div>

      <LineItems
        headers={[{ label: 'Item' }, { label: 'Quantity' }, { label: 'On hand', className: 'text-right' }, { label: 'After receipt', className: 'text-right' }]}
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
          return (
            <LineRow key={f.id} index={i} onRemove={() => remove(i)} canRemove={fields.length > 1}>
              <div className="col-span-2 md:col-span-1">
                <LineLabel htmlFor={`si-item-${i}`}>Item</LineLabel>
                <Controller
                  control={control}
                  name={`lines.${i}.supplyId`}
                  render={({ field, fieldState }) => (
                    <Combobox
                      id={`si-item-${i}`}
                      value={field.value}
                      onChange={field.onChange}
                      options={itemOptions}
                      placeholder="Choose an item"
                      searchPlaceholder="Search name or code…"
                      emptyText={itemOptions.length ? "No match found." : "No supply items yet. Add one in Office Supplies."}
                      invalid={!!fieldState.error}
                      describedBy={`si-item-${i}-msg`}
                    />
                  )}
                />
                {e?.supplyId ? (
                  <p id={`si-item-${i}-msg`} role="alert" className="mt-1 text-xs text-destructive">
                    {e.supplyId.message}
                  </p>
                ) : s ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    <span className="font-mono">{s.code}</span>
                  </p>
                ) : null}
              </div>
              <div>
                <LineLabel htmlFor={`si-qty-${i}`}>Quantity</LineLabel>
                <Input
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  {...register(`lines.${i}.quantity`, { valueAsNumber: true })}
                  {...fieldA11y(`si-qty-${i}`, e?.quantity)}
                />
                {e?.quantity && (
                  <p id={`si-qty-${i}-msg`} role="alert" className="mt-1 text-xs text-destructive">
                    {e.quantity.message}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between text-sm md:block md:pt-2 md:text-right">
                <span className="text-xs text-muted-foreground md:hidden">On hand</span>
                <span className="tabular-nums">{s ? `${num.format(s.quantity)} ${s.unit}` : '—'}</span>
              </div>
              <div className="flex items-center justify-between text-sm md:block md:pt-2 md:text-right">
                <span className="text-xs text-muted-foreground md:hidden">After receipt</span>
                <span className="font-medium tabular-nums">{s ? num.format(s.quantity + (Number(l?.quantity) || 0)) : '—'}</span>
              </div>
            </LineRow>
          )
        })}
      </LineItems>

      <FormField label="Remarks" htmlFor="si-remarks" error={errors.remarks?.message}>
        <Textarea rows={2} {...register('remarks')} {...fieldA11y('si-remarks', errors.remarks)} placeholder="PO no., inspection notes…" />
      </FormField>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => reset(defaults)} disabled={save.isPending}>
          <RotateCcw /> Reset
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? <Spinner /> : <PackagePlus />}
          Record stock in
        </Button>
      </div>
    </form>
  )
}
