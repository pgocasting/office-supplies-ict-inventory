import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Info } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Spinner } from '@/components/ui/spinner'
import { FormField } from '@/components/common/form-field'
import { FormSelect } from './form-select'
import { useAppMutation, useEquipment, useLookups } from '@/hooks/use-data'
import { services } from '@/services'
import { CONDITIONS } from '@/lib/constants'
import { fieldA11y } from '@/lib/form'
import { today } from '@/lib/util'
import { equipmentSchema, takenBy, type EquipmentValues } from '@/lib/validations'
import type { Equipment } from '@/types'

export function EquipmentFormDialog({
  open,
  onOpenChange,
  equipment,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  equipment?: Equipment | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{equipment ? 'Edit equipment' : 'Add equipment'}</DialogTitle>
          <DialogDescription>
            {equipment ? equipment.assetNo : 'New equipment starts as Available. Assign it through Stock Out / Issuance.'}
          </DialogDescription>
        </DialogHeader>
        {open && <EquipmentForm key={equipment?.id ?? 'new'} equipment={equipment ?? undefined} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function nextAssetNo(list: Equipment[]) {
  const year = new Date().getFullYear()
  const prefix = `ICT-${year}-`
  const max = list
    .filter((e) => e.assetNo.startsWith(prefix))
    .reduce((m, e) => Math.max(m, Number(e.assetNo.slice(prefix.length)) || 0), 0)
  return `${prefix}${String(max + 1).padStart(4, '0')}`
}

function EquipmentForm({ equipment, onDone }: { equipment?: Equipment; onDone: () => void }) {
  const all = useEquipment()
  const { categories, suppliers, employee } = useLookups()
  const schema = useMemo(
    () =>
      equipmentSchema({
        assetNos: takenBy(all.data, equipment?.id, (e) => e.assetNo),
        serialNos: takenBy(all.data, equipment?.id, (e) => e.serialNo),
      }),
    [all.data, equipment?.id],
  )
  const issued = equipment?.status === 'Issued'

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<EquipmentValues>({
    resolver: zodResolver(schema),
    defaultValues: equipment
      ? { ...equipment, supplierId: equipment.supplierId ?? '' }
      : {
          assetNo: nextAssetNo(all.data ?? []),
          name: '',
          categoryId: '',
          brand: '',
          model: '',
          serialNo: '',
          acquisitionDate: today(),
          cost: 0,
          condition: 'New',
          status: 'Available',
          supplierId: '',
          location: 'ICT Stockroom',
          remarks: '',
        },
  })

  const save = useAppMutation(
    (v: EquipmentValues) => {
      const input = { ...v, supplierId: v.supplierId || null }
      return equipment ? services.equipment.update(equipment.id, input) : services.equipment.create(input)
    },
    { success: (e) => (equipment ? `${e.assetNo} updated` : `${e.assetNo} added`), onSuccess: onDone },
  )

  const holder = equipment?.employeeId ? employee.get(equipment.employeeId) : undefined

  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      {issued && (
        <Alert>
          <Info />
          <AlertDescription>
            Issued to {holder?.name ?? 'an employee'}. To change the holder or status, use Return on the equipment list, then issue again.
          </AlertDescription>
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Asset number" htmlFor="assetNo" required error={errors.assetNo?.message}>
          <Input {...register('assetNo')} {...fieldA11y('assetNo', errors.assetNo)} className="font-mono" autoComplete="off" />
        </FormField>
        <FormField label="Item name" htmlFor="name" required error={errors.name?.message}>
          <Input {...register('name')} {...fieldA11y('name', errors.name)} placeholder="e.g. Desktop computer" />
        </FormField>
        <FormField label="Category" htmlFor="categoryId" required error={errors.categoryId?.message}>
          <FormSelect
            control={control}
            name="categoryId"
            id="categoryId"
            placeholder="Choose a category"
            emptyText="No equipment categories yet. Add one under Master Data → Categories."
            options={categories.filter((c) => c.type === 'Equipment').map((c) => ({ value: c.id, label: c.name }))}
          />
        </FormField>
        <FormField label="Brand" htmlFor="brand" required error={errors.brand?.message}>
          <Input {...register('brand')} {...fieldA11y('brand', errors.brand)} />
        </FormField>
        <FormField label="Model" htmlFor="model" required error={errors.model?.message}>
          <Input {...register('model')} {...fieldA11y('model', errors.model)} />
        </FormField>
        <FormField label="Serial number" htmlFor="serialNo" error={errors.serialNo?.message}>
          <Input {...register('serialNo')} {...fieldA11y('serialNo', errors.serialNo)} className="font-mono" autoComplete="off" />
        </FormField>
        <FormField label="Acquisition date" htmlFor="acquisitionDate" required error={errors.acquisitionDate?.message}>
          <Input type="date" max={today()} {...register('acquisitionDate')} {...fieldA11y('acquisitionDate', errors.acquisitionDate)} />
        </FormField>
        <FormField label="Acquisition cost (₱)" htmlFor="cost" required error={errors.cost?.message}>
          <Input type="number" min={0} step="0.01" inputMode="decimal" {...register('cost', { valueAsNumber: true })} {...fieldA11y('cost', errors.cost)} />
        </FormField>
        <FormField label="Condition" htmlFor="condition" required error={errors.condition?.message}>
          <FormSelect control={control} name="condition" id="condition" options={CONDITIONS} />
        </FormField>
        <FormField label="Status" htmlFor="status" required error={errors.status?.message} hint={issued ? 'Locked while issued' : undefined}>
          <FormSelect
            control={control}
            name="status"
            id="status"
            disabled={issued}
            options={
              issued
                ? ['Issued']
                : [
                    { value: 'Available', label: 'Available' },
                    { value: 'Unserviceable', label: 'Unserviceable' },
                    { value: 'Disposed', label: 'Disposed' },
                  ]
            }
          />
        </FormField>
        <FormField label="Supplier" htmlFor="supplierId">
          <FormSelect
            control={control}
            name="supplierId"
            id="supplierId"
            noneLabel="None"
            placeholder="None"
            options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
          />
        </FormField>
        <FormField label="Location" htmlFor="location" error={errors.location?.message}>
          <Input {...register('location')} {...fieldA11y('location', errors.location)} />
        </FormField>
        <FormField label="Remarks" htmlFor="remarks" wide error={errors.remarks?.message}>
          <Textarea rows={2} {...register('remarks')} {...fieldA11y('remarks', errors.remarks)} placeholder="Specs, defects, notes…" />
        </FormField>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Spinner />}
          {equipment ? 'Save changes' : 'Add equipment'}
        </Button>
      </DialogFooter>
    </form>
  )
}
