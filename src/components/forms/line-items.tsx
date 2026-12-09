import type { ReactNode } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Table-like layout for a form's repeating item lines (stock in / stock out). */
export function LineItems({
  headers,
  children,
  onAdd,
  addLabel = 'Add item',
  error,
  footer,
}: {
  /** Column headers with their grid widths. */
  headers: { label: string; className?: string }[]
  children: ReactNode
  onAdd: () => void
  addLabel?: string
  error?: string
  footer?: ReactNode
}) {
  return (
    <div className="rounded-lg border">
      <div className="hidden grid-cols-[minmax(0,1fr)_7rem_8rem_8rem_2.25rem] gap-3 border-b bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground md:grid">
        {headers.map((h) => (
          <span key={h.label} className={h.className}>
            {h.label}
          </span>
        ))}
        <span className="sr-only">Remove</span>
      </div>
      <div className="divide-y">{children}</div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-2.5">
        <Button type="button" variant="outline" size="sm" onClick={onAdd}>
          <Plus /> {addLabel}
        </Button>
        {footer}
      </div>
      {error && (
        <p role="alert" className="border-t px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export function LineRow({ children, onRemove, canRemove, index }: { children: ReactNode; onRemove: () => void; canRemove: boolean; index: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 px-3 py-3 md:grid-cols-[minmax(0,1fr)_7rem_8rem_8rem_2.25rem] md:items-start">
      {children}
      <div className="col-span-2 flex justify-end md:col-span-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onRemove}
          disabled={!canRemove}
          aria-label={`Remove line ${index + 1}`}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 />
        </Button>
      </div>
    </div>
  )
}

/** Small label shown above a line field on phones (the header row is hidden there). */
export function LineLabel({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-muted-foreground md:sr-only">
      {children}
    </label>
  )
}
