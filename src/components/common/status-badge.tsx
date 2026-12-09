import type { ReactNode } from 'react'
import { TONE_ICON, type Tone } from '@/lib/constants'
import { cn } from '@/lib/utils'

/** Status pill: colored icon + text label (never color alone). */
export function StatusBadge({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  const Icon = TONE_ICON[tone]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
        `status-${tone}`,
        className,
      )}
    >
      <Icon className="status-icon size-3.5" aria-hidden="true" />
      {children}
    </span>
  )
}
