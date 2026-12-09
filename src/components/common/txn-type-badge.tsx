import { TXN_LABEL } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { TxnType } from '@/types'

/** Inbound movements use series 1, outbound series 2; adjustments stay neutral. */
const DOT: Record<TxnType, string> = {
  STOCK_IN: 'bg-chart-1',
  EQUIPMENT_RETURN: 'bg-chart-1',
  STOCK_OUT: 'bg-chart-2',
  EQUIPMENT_ISSUE: 'bg-chart-2',
  ADJUSTMENT: 'bg-muted-foreground/50',
}

/** Transaction type: the label carries the meaning; the dot is a hint. */
export function TxnTypeBadge({ type }: { type: TxnType }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-foreground/80">
      <span className={cn('size-1.5 shrink-0 rounded-full', DOT[type])} aria-hidden="true" />
      {TXN_LABEL[type]}
    </span>
  )
}
