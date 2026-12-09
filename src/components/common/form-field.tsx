import type { ReactNode } from 'react'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { cn } from '@/lib/utils'

/**
 * Label + control + hint/error, on shadcn Field.
 * Give the control `id={htmlFor}`, `aria-invalid` and `aria-describedby={`${htmlFor}-msg`}`
 * (see `fieldA11y` in lib/form).
 */
export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  wide,
  className,
  children,
}: {
  label: ReactNode
  htmlFor: string
  error?: string
  hint?: ReactNode
  required?: boolean
  wide?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <Field data-invalid={!!error || undefined} className={cn('gap-2', wide && 'sm:col-span-2', className)}>
      <FieldLabel htmlFor={htmlFor}>
        {label}
        {required && (
          <span className="text-destructive" aria-hidden="true">
            *
          </span>
        )}
      </FieldLabel>
      {children}
      {error ? (
        <FieldError id={`${htmlFor}-msg`} className="text-xs">
          {error}
        </FieldError>
      ) : hint ? (
        <FieldDescription id={`${htmlFor}-msg`} className="text-xs">
          {hint}
        </FieldDescription>
      ) : null}
    </Field>
  )
}
