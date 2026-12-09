import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Spinner } from '@/components/ui/spinner'
import { FormField } from '@/components/common/form-field'
import { FormSelect } from './form-select'
import { useAppMutation, useLookups, useSettings, useSupplies } from '@/hooks/use-data'
import { services } from '@/services'
import { UNITS } from '@/lib/constants'
import { fieldA11y } from '@/lib/form'
import { detectCategory } from '@/lib/categorize'
import { detectUnit } from '@/lib/units'
import { num } from '@/lib/util'
import { supplySchema, takenBy, type SupplyValues } from '@/lib/validations'
import type { Supply } from '@/types'

export function SupplyFormDialog({
  open,
  onOpenChange,
  supply,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Edit this item; omit to add a new one. */
  supply?: Supply | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{supply ? 'Edit supply item' : 'Add supply item'}</DialogTitle>
          <DialogDescription>
            {supply ? `${supply.code} · changing the quantity is logged as an inventory adjustment.` : 'Fields marked * are required.'}
          </DialogDescription>
        </DialogHeader>
        {open && <SupplyForm key={supply?.id ?? 'new'} supply={supply ?? undefined} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function nextCode(list: Supply[]) {
  const max = list.reduce((m, s) => Math.max(m, Number(s.code.match(/(\d+)$/)?.[1] ?? 0)), 0)
  return `OS-${String(max + 1).padStart(4, '0')}`
}

function SupplyForm({ supply, onDone }: { supply?: Supply; onDone: () => void }) {
  const supplies = useSupplies()
  const settings = useSettings()
  const { categories, suppliers } = useLookups()
  const schema = useMemo(() => supplySchema(takenBy(supplies.data, supply?.id, (s) => s.code)), [supplies.data, supply?.id])

  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<SupplyValues>({
    resolver: zodResolver(schema),
    defaultValues: supply
      ? { ...supply, supplierId: supply.supplierId ?? '' }
      : {
          code: nextCode(supplies.data ?? []),
          name: '',
          description: '',
          categoryId: '',
          unit: '',
          quantity: 0,
          reorderLevel: settings.data?.defaultReorderLevel ?? 5,
          supplierId: '',
          location: '',
        },
  })

  const save = useAppMutation(
    (v: SupplyValues) => {
      const input = { ...v, supplierId: v.supplierId || null }
      return supply ? services.supplies.update(supply.id, input) : services.supplies.create(input)
    },
    {
      success: (s) => (supply ? `${s.name} updated` : `${s.name} added`),
      onSuccess: onDone,
    },
  )

  // Unit and category follow the item name until the user picks one themselves.
  const supplyCategories = useMemo(() => categories.filter((c) => c.type === 'Supply'), [categories])
  const [auto, setAuto] = useState<{ unit: string | null; categoryId: string | null }>({ unit: null, categoryId: null })
  const unit = useWatch({ control, name: 'unit' })
  const categoryId = useWatch({ control, name: 'categoryId' })
  const onNameChange = (name: string) => {
    const guesses = {
      unit: detectUnit(name),
      categoryId: detectCategory(name, supplyCategories, supplies.data ?? [], supply?.id),
    }
    const next = { ...auto }
    for (const field of ['unit', 'categoryId'] as const) {
      const guess = guesses[field]
      if (!guess) continue
      const current = getValues(field)
      const pickedByHand = current !== '' && current !== auto[field] && current !== supply?.[field]
      if (pickedByHand || current === guess) continue
      setValue(field, guess, { shouldDirty: true, shouldValidate: !!errors[field] })
      next[field] = guess
    }
    if (next.unit !== auto.unit || next.categoryId !== auto.categoryId) setAuto(next)
  }

  // When editing, offer to fix a unit/category that does not match the name.
  const name = useWatch({ control, name: 'name' })
  const suggestion = useMemo(() => {
    if (!supply) return null
    const u = detectUnit(name ?? '')
    const c = detectCategory(name ?? '', supplyCategories, supplies.data ?? [], supply.id)
    const fix = { unit: u && u !== unit ? u : null, categoryId: c && c !== categoryId ? c : null }
    return fix.unit || fix.categoryId ? fix : null
  }, [supply, name, unit, categoryId, supplyCategories, supplies.data])
  const applySuggestion = () => {
    if (!suggestion) return
    for (const field of ['unit', 'categoryId'] as const) {
      const v = suggestion[field]
      if (v) setValue(field, v, { shouldDirty: true, shouldValidate: true })
    }
    setAuto({ unit: suggestion.unit ?? auto.unit, categoryId: suggestion.categoryId ?? auto.categoryId })
  }

  const qty = useWatch({ control, name: 'quantity' })
  const diff = supply && Number.isFinite(qty) ? qty - supply.quantity : 0

  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Item code" htmlFor="code" required error={errors.code?.message}>
          <Input {...register('code')} {...fieldA11y('code', errors.code)} className="font-mono" autoComplete="off" />
        </FormField>
        <FormField
          label="Item name"
          htmlFor="name"
          required
          error={errors.name?.message}
          hint={
            suggestion ? (
              <span>
                Suggested from the name:{' '}
                {[suggestion.unit, supplyCategories.find((c) => c.id === suggestion.categoryId)?.name].filter(Boolean).join(' · ')}{' '}
                <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={applySuggestion}>
                  Apply
                </Button>
              </span>
            ) : undefined
          }
        >
          <Input {...register('name', { onChange: (e) => onNameChange(e.target.value) })} {...fieldA11y('name', errors.name)} placeholder="e.g. Bond paper A4" />
        </FormField>
        <FormField
          label="Category"
          htmlFor="categoryId"
          required
          error={errors.categoryId?.message}
          hint={auto.categoryId && categoryId === auto.categoryId ? 'Detected from the item name. Change it if needed.' : undefined}
        >
          <FormSelect
            control={control}
            name="categoryId"
            id="categoryId"
            placeholder="Choose a category"
            emptyText="No supply categories yet. Add one under Master Data → Categories."
            options={supplyCategories.map((c) => ({ value: c.id, label: c.name }))}
          />
        </FormField>
        <FormField label="Unit" htmlFor="unit" required error={errors.unit?.message} hint={auto.unit && unit === auto.unit ? 'Detected from the item name. Change it if needed.' : undefined}>
          <FormSelect control={control} name="unit" id="unit" placeholder="Choose a unit" options={UNITS} />
        </FormField>
        <FormField
          label={supply ? 'Quantity on hand' : 'Beginning quantity'}
          htmlFor="quantity"
          required
          error={errors.quantity?.message}
          hint={
            diff !== 0 ? (
              <span className="text-warning-ink">
                Will log an adjustment of {diff > 0 ? '+' : ''}
                {num.format(diff)}
              </span>
            ) : supply ? (
              'Use Stock In / Stock Out for deliveries and issuances'
            ) : undefined
          }
        >
          <Input type="number" min={0} step={1} inputMode="numeric" {...register('quantity', { valueAsNumber: true })} {...fieldA11y('quantity', errors.quantity)} />
        </FormField>
        <FormField label="Reorder level" htmlFor="reorderLevel" required error={errors.reorderLevel?.message} hint="Flag as low stock at or below this">
          <Input type="number" min={0} step={1} inputMode="numeric" {...register('reorderLevel', { valueAsNumber: true })} {...fieldA11y('reorderLevel', errors.reorderLevel)} />
        </FormField>
        <FormField label="Preferred supplier" htmlFor="supplierId">
          <FormSelect
            control={control}
            name="supplierId"
            id="supplierId"
            noneLabel="None"
            placeholder="None"
            options={suppliers.filter((s) => s.status === 'Active' || s.id === supply?.supplierId).map((s) => ({ value: s.id, label: s.name }))}
          />
        </FormField>
        <FormField label="Storage location" htmlFor="location" error={errors.location?.message}>
          <Input {...register('location')} {...fieldA11y('location', errors.location)} placeholder="e.g. Bodega A · Rack 1" />
        </FormField>
        <FormField label="Description / specifications" htmlFor="description" wide error={errors.description?.message}>
          <Textarea rows={2} {...register('description')} {...fieldA11y('description', errors.description)} placeholder="Size, color, pack count…" />
        </FormField>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Spinner />}
          {supply ? 'Save changes' : 'Add item'}
        </Button>
      </DialogFooter>
    </form>
  )
}
