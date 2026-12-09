import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { eachMonthOfInterval, format, startOfMonth, subMonths } from 'date-fns'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { cn } from '@/lib/utils'
import { num, peso } from '@/lib/util'
import type { Tone } from '@/lib/constants'
import type { Transaction } from '@/types'

/** Last `n` months (oldest first) as { key: 'YYYY-MM', label: 'Jul' }. */
function monthBuckets(n: number) {
  const now = new Date()
  return eachMonthOfInterval({ start: startOfMonth(subMonths(now, n - 1)), end: now }).map((d) => ({
    key: format(d, 'yyyy-MM'),
    label: format(d, 'MMM'),
    full: format(d, 'MMMM yyyy'),
  }))
}

const axisProps = { tickLine: false, axisLine: false, tickMargin: 8, fontSize: 12 } as const

// ---------- Monthly issuance (stacked: supplies + equipment) ----------

const issuanceConfig = {
  supplies: { label: 'Supplies (RIS lines)', color: 'var(--chart-1)' },
  equipment: { label: 'Equipment (PAR)', color: 'var(--chart-2)' },
} satisfies ChartConfig

export function MonthlyIssuanceChart({ txns, months = 6 }: { txns: Transaction[]; months?: number }) {
  const data = useMemo(() => {
    const rows = monthBuckets(months).map((m) => ({ ...m, supplies: 0, equipment: 0 }))
    const idx = new Map(rows.map((r, i) => [r.key, i]))
    for (const t of txns) {
      const i = idx.get(t.date.slice(0, 7))
      if (i === undefined) continue
      if (t.type === 'STOCK_OUT') rows[i].supplies++
      else if (t.type === 'EQUIPMENT_ISSUE') rows[i].equipment++
    }
    return rows
  }, [txns, months])

  return (
    <ChartContainer config={issuanceConfig} className="aspect-auto h-64 w-full">
      <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" {...axisProps} />
        <YAxis allowDecimals={false} {...axisProps} width="auto" />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          content={<ChartTooltipContent labelFormatter={(_, p) => p?.[0]?.payload?.full} />}
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="supplies" stackId="a" fill="var(--color-supplies)" stroke="var(--card)" strokeWidth={1} radius={[0, 0, 0, 0]} />
        <Bar dataKey="equipment" stackId="a" fill="var(--color-equipment)" stroke="var(--card)" strokeWidth={1} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  )
}

// ---------- Stock movement (supplies quantity in vs out) ----------

const movementConfig = {
  received: { label: 'Received', color: 'var(--chart-1)' },
  issued: { label: 'Issued', color: 'var(--chart-2)' },
} satisfies ChartConfig

export function StockMovementChart({ txns, months = 6 }: { txns: Transaction[]; months?: number }) {
  const data = useMemo(() => {
    const rows = monthBuckets(months).map((m) => ({ ...m, received: 0, issued: 0 }))
    const idx = new Map(rows.map((r, i) => [r.key, i]))
    for (const t of txns) {
      const i = idx.get(t.date.slice(0, 7))
      if (i === undefined || t.itemType !== 'supply') continue
      if (t.type === 'STOCK_IN') rows[i].received += t.quantity
      else if (t.type === 'STOCK_OUT') rows[i].issued += t.quantity
    }
    return rows
  }, [txns, months])

  return (
    <ChartContainer config={movementConfig} className="aspect-auto h-64 w-full">
      <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" {...axisProps} />
        <YAxis allowDecimals={false} {...axisProps} width="auto" />
        <ChartTooltip
          cursor={{ stroke: 'var(--border)' }}
          content={
            <ChartTooltipContent
              indicator="line"
              labelFormatter={(_, p) => p?.[0]?.payload?.full}
              formatter={(value, name) => (
                <div className="flex w-full items-center gap-2">
                  <span
                    className="h-0.5 w-3 rounded-full"
                    style={{ background: `var(--color-${name})` }}
                    aria-hidden="true"
                  />
                  <span className="text-muted-foreground">{movementConfig[name as keyof typeof movementConfig].label}</span>
                  <span className="ml-auto font-medium tabular-nums">{num.format(Number(value))} units</span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Line dataKey="received" type="monotone" stroke="var(--color-received)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: 'var(--card)' }} activeDot={{ r: 5 }} />
        <Line dataKey="issued" type="monotone" stroke="var(--color-issued)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: 'var(--card)' }} activeDot={{ r: 5 }} />
      </LineChart>
    </ChartContainer>
  )
}

// ---------- Inventory distribution (single series, horizontal) ----------

const distConfig = { value: { label: 'Value', color: 'var(--chart-1)' } } satisfies ChartConfig

/** money: values are pesos (equipment cost); otherwise values are item counts. */
export function DistributionChart({ data, money = true }: { data: { label: string; value: number; count: number }[]; money?: boolean }) {
  const rows = data.filter((d) => d.value > 0 || d.count > 0)
  if (rows.length === 0) return <p className="py-10 text-center text-sm text-muted-foreground">No items yet</p>
  return (
    <ChartContainer config={distConfig} className="aspect-auto w-full" style={{ height: Math.max(160, rows.length * 34 + 16) }}>
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 56, left: 0, bottom: 0 }} barCategoryGap={6}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="label" {...axisProps} width={132} tickFormatter={(v: string) => (v.length > 18 ? v.slice(0, 17) + '…' : v)} />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          content={
            <ChartTooltipContent
              hideIndicator
              formatter={(value, _n, item) =>
                money ? (
                  <div className="grid gap-0.5">
                    <span className="font-medium tabular-nums">{peso.format(Number(value))}</span>
                    <span className="text-muted-foreground">{num.format(item.payload.count)} items</span>
                  </div>
                ) : (
                  <span className="font-medium tabular-nums">{num.format(Number(value))} items</span>
                )
              }
            />
          }
        />
        <Bar
          dataKey="value"
          fill="var(--color-value)"
          radius={[0, 4, 4, 0]}
          maxBarSize={18}
          label={{ position: 'right', fontSize: 12, fill: 'var(--muted-foreground)', formatter: (v: unknown) => (money ? compactPeso(Number(v)) : num.format(Number(v))) }}
        />
      </BarChart>
    </ChartContainer>
  )
}

function compactPeso(v: number) {
  return '₱' + new Intl.NumberFormat('en-PH', { notation: 'compact', maximumFractionDigits: 1 }).format(v)
}

// ---------- Segmented bar (parts of a whole, status tones) ----------

export function SegmentBar({ data }: { data: { label: string; value: number; tone: Tone }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const total = data.reduce((s, d) => s + d.value, 0)
  if (total === 0) return <p className="py-6 text-center text-sm text-muted-foreground">No data yet</p>
  return (
    <div>
      <div className="segbar" onMouseLeave={() => setHover(null)} role="img" aria-label={data.map((d) => `${d.label}: ${d.value}`).join(', ')}>
        {data.map((d, i) =>
          d.value > 0 ? (
            <span
              key={d.label}
              className={cn('seg', `seg-${d.tone}`, hover !== null && hover !== i && 'is-dim')}
              style={{ flexGrow: d.value }}
              onMouseEnter={() => setHover(i)}
            >
              {hover === i && (
                <span className="viz-tooltip viz-tooltip-center">
                  <strong>{d.label}</strong>
                  <span>
                    {d.value} of {total} ({((d.value / total) * 100).toFixed(1)}%)
                  </span>
                </span>
              )}
            </span>
          ) : null,
        )}
      </div>
      <ul className="mt-4 grid gap-2 text-sm">
        {data.map((d, i) => (
          <li
            key={d.label}
            className={cn('flex items-center gap-2 rounded px-1 -mx-1', hover === i && 'bg-muted')}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <span className={cn('size-2.5 rounded-sm', `seg-${d.tone}`)} aria-hidden="true" />
            <span className="text-muted-foreground">{d.label}</span>
            <span className="ml-auto font-medium tabular-nums">{d.value}</span>
            <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
              {((d.value / total) * 100).toFixed(0)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
