import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { fieldA11y } from '@/lib/form'

type Option = string | { value: string; label: string; disabled?: boolean }

/** shadcn Select bound to react-hook-form. `''` means "nothing chosen". */
export function FormSelect<T extends FieldValues>({
  control,
  name,
  id,
  options,
  placeholder = 'Select…',
  noneLabel,
  disabled,
  emptyText = 'Nothing to choose yet',
}: {
  control: Control<T>
  name: FieldPath<T>
  id: string
  options: Option[]
  placeholder?: string
  /** Adds a "none" choice that sets the value to ''. */
  noneLabel?: string
  disabled?: boolean
  /** Shown inside the menu when there are no options. */
  emptyText?: string
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Select
          value={field.value || (noneLabel ? '__none__' : '')}
          onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
          disabled={disabled}
        >
          <SelectTrigger {...fieldA11y(id, fieldState.error)} className="w-full" onBlur={field.onBlur}>
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent>
            {noneLabel && <SelectItem value="__none__">{noneLabel}</SelectItem>}
            {options.map((o) => {
              const v = typeof o === 'string' ? o : o.value
              return (
                <SelectItem key={v} value={v} disabled={typeof o === 'string' ? false : o.disabled}>
                  {typeof o === 'string' ? o : o.label}
                </SelectItem>
              )
            })}
            {options.length === 0 && <p className="px-2 py-3 text-center text-sm text-muted-foreground">{emptyText}</p>}
          </SelectContent>
        </Select>
      )}
    />
  )
}
