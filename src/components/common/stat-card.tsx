import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, type LucideIcon } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import type { Tone } from '@/lib/constants'
import { cn } from '@/lib/utils'

/**
 * One panel holding several KPIs, split by hairlines.
 * Pass the column counts in className, e.g. "sm:grid-cols-2 xl:grid-cols-4".
 */
export function StatGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('grid gap-px overflow-hidden rounded-xl border bg-border', className)}>{children}</div>
}

const TONE_INK: Record<Tone, string> = {
  good: 'ink-good',
  warning: 'ink-warning',
  serious: 'ink-serious',
  critical: 'ink-critical',
  neutral: 'text-muted-foreground',
}

/** KPI cell for a StatGrid. With `to`, the whole cell links to the page behind the number. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
  loading,
  to,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon: LucideIcon
  tone?: Tone
  loading?: boolean
  to?: string
}) {
  const body = (
    <div className={cn('flex h-full flex-col bg-card px-5 py-4 transition-colors', to && 'group-hover:bg-muted/40')}>
      <div className="flex items-start gap-2 text-[13px] text-muted-foreground">
        <Icon className={cn('mt-px size-4 shrink-0', TONE_INK[tone])} aria-hidden="true" />
        <span className="min-w-0 leading-snug">{label}</span>
        {to && <ArrowUpRight className="ml-auto size-3.5 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />}
      </div>
      {loading ? (
        <>
          <Skeleton className="mt-3 h-7 w-16" />
          <Skeleton className="mt-2 h-3 w-28" />
        </>
      ) : (
        <>
          <div className="mt-2 text-[28px] leading-tight font-semibold tracking-tight tabular-nums">{value}</div>
          {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
        </>
      )}
    </div>
  )
  return to ? (
    <Link to={to} className="group block focus-visible:relative focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none">
      {body}
    </Link>
  ) : (
    body
  )
}
