import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { FormField } from '@/components/common/form-field'
import { FormSelect } from './form-select'
import { useAppMutation, useLookups } from '@/hooks/use-data'
import { services } from '@/services'
import { CONDITIONS } from '@/lib/constants'
import { fieldA11y } from '@/lib/form'
import { today } from '@/lib/util'
import { returnEquipmentSchema, type ReturnEquipmentValues } from '@/lib/validations'
import type { Equipment } from '@/types'

/** Take issued equipment back into the stockroom (logs an Equipment Return). */
export function ReturnEquipmentDialog({
  equipment,
  onOpenChange,
}: {
  equipment: Equipment | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={!!equipment} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Return equipment</DialogTitle>
          <DialogDescription>
            {equipment ? `${equipment.assetNo} · ${equipment.name} — ${equipment.brand} ${equipment.model}` : ''}
          </DialogDescription>
        </DialogHeader>
        {equipment && <ReturnForm key={equipment.id} equipment={equipment} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function ReturnForm({ equipment, onDone }: { equipment: Equipment; onDone: () => void }) {
  const { employee } = useLookups()
  const holder = equipment.employeeId ? employee.get(equipment.employeeId) : undefined
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ReturnEquipmentValues>({
    resolver: zodResolver(returnEquipmentSchema),
    defaultValues: { date: today(), condition: equipment.condition, remarks: '' },
  })
  const save = useAppMutation(
    (v: ReturnEquipmentValues) => services.transactions.returnEquipment({ ...v, equipmentId: equipment.id }),
    {
      success: `${equipment.assetNo} returned`,
      description: (t) => `${t.refNo} · now available in the stockroom`,
      onSuccess: onDone,
    },
  )

  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-4">
      <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
        <span className="text-muted-foreground">Returned by </span>
        <span className="font-medium">{holder?.name ?? '—'}</span>
        {holder && <span className="text-muted-foreground"> · {holder.office}</span>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Return date" htmlFor="ret-date" required error={errors.date?.message}>
          <Input type="date" max={today()} {...register('date')} {...fieldA11y('ret-date', errors.date)} />
        </FormField>
        <FormField label="Condition on return" htmlFor="ret-condition" required error={errors.condition?.message}>
          <FormSelect control={control} name="condition" id="ret-condition" options={CONDITIONS} />
        </FormField>
        <FormField label="Remarks" htmlFor="ret-remarks" wide error={errors.remarks?.message}>
          <Textarea rows={2} {...register('remarks')} {...fieldA11y('ret-remarks', errors.remarks)} placeholder="Reason for return, defects found…" />
        </FormField>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Spinner />}
          Confirm return
        </Button>
      </DialogFooter>
    </form>
  )
}
