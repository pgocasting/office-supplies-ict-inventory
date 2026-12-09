import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileBarChart2,
  Monitor,
  MonitorCheck,
  Package,
  PackageMinus,
  PackagePlus,
  Plus,
  Send,
  UserCheck,
  Wrench,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DistributionChart, MonthlyIssuanceChart, SegmentBar, StockMovementChart } from '@/components/charts/dashboard-charts'
import { PageHeader } from '@/components/common/page-header'
import { StatCard, StatGrid } from '@/components/common/stat-card'
import { EmptyState, ErrorState } from '@/components/common/states'
import { StatusBadge } from '@/components/common/status-badge'
import { TxnTypeBadge } from '@/components/common/txn-type-badge'
import { EquipmentFormDialog } from '@/components/forms/equipment-form-dialog'
import { SupplyFormDialog } from '@/components/forms/supply-form-dialog'
import { useAuth } from '@/hooks/use-auth'
import { useEquipment, useLookups, useSupplies, useTransactions } from '@/hooks/use-data'
import { DASHBOARD } from '@/data'
import { CONDITIONS, CONDITION_TONE, SUPPLY_STATUS_TONE, signedQty, supplyStatus } from '@/lib/constants'
import { formatDate, num, peso } from '@/lib/util'
import { cn } from '@/lib/utils'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function DashboardPage() {
  const { user, can } = useAuth()
  const supplies = useSupplies()
  const equipment = useEquipment()
  const txns = useTransactions()
  const { category, employee, supplier } = useLookups()
  const [addSupply, setAddSupply] = useState(false)
  const [addEquipment, setAddEquipment] = useState(false)
  const [dist, setDist] = useState<'supplies' | 'equipment'>('supplies')

  const sup = useMemo(() => supplies.data ?? [], [supplies.data])
  const eqs = useMemo(() => equipment.data ?? [], [equipment.data])
  const tx = useMemo(() => txns.data ?? [], [txns.data])

  const kpi = useMemo(() => {
    const active = eqs.filter((e) => e.status !== 'Disposed')
    return {
      supplyItems: sup.length,
      supplyUnits: sup.reduce((a, s) => a + s.quantity, 0),
      equipment: active.length,
      equipmentValue: active.reduce((a, e) => a + e.cost, 0),
      issued: eqs.filter((e) => e.status === 'Issued').length,
      holders: new Set(eqs.filter((e) => e.status === 'Issued').map((e) => e.employeeId)).size,
      available: eqs.filter((e) => e.status === 'Available').length,
      low: sup.filter((s) => s.quantity <= s.reorderLevel).length,
      out: sup.filter((s) => s.quantity <= 0).length,
      damaged: active.filter((e) => e.condition === 'Damaged').length,
      repair: active.filter((e) => e.condition === 'For Repair').length,
    }
  }, [sup, eqs])

  const lowStock = useMemo(
    () =>
      sup
        .filter((s) => s.quantity <= s.reorderLevel)
        .sort((a, b) => a.quantity / Math.max(a.reorderLevel, 1) - b.quantity / Math.max(b.reorderLevel, 1)),
    [sup],
  )

  const conditions = useMemo(() => {
    const active = eqs.filter((e) => e.status !== 'Disposed')
    return CONDITIONS.map((c) => ({ label: c, value: active.filter((e) => e.condition === c).length, tone: CONDITION_TONE[c] }))
  }, [eqs])

  const distribution = useMemo(() => {
    const m = new Map<string, { label: string; value: number; count: number }>()
    const add = (catId: string, value: number) => {
      const label = category.get(catId)?.name ?? 'Uncategorized'
      const row = m.get(label) ?? { label, value: 0, count: 0 }
      row.value += value
      row.count++
      m.set(label, row)
    }
    if (dist === 'supplies') sup.forEach((s) => add(s.categoryId, 1))
    else eqs.filter((e) => e.status !== 'Disposed').forEach((e) => add(e.categoryId, e.cost))
    return [...m.values()].sort((a, b) => b.value - a.value)
  }, [dist, sup, eqs, category])

  const recent = useMemo(
    () => [...tx].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, DASHBOARD.recentTransactions),
    [tx],
  )

  const loading = supplies.isLoading || equipment.isLoading
  const error = supplies.error ?? equipment.error

  if (error) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Dashboard" />
        <Card>
          <ErrorState error={error} onRetry={() => (supplies.refetch(), equipment.refetch(), txns.refetch())} />
        </Card>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`${greeting()}, ${user?.name.split(' ')[0] ?? ''}`}
        description={`Inventory overview as of ${formatDate(new Date().toISOString())}`}
      />

      <StatGrid className="grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Total Office Supplies" value={num.format(kpi.supplyItems)} hint={`${num.format(kpi.supplyUnits)} units on hand`} icon={Package} loading={loading} to="/office-supplies" />
        <StatCard label="Total ICT Equipment" value={num.format(kpi.equipment)} hint={`${peso.format(kpi.equipmentValue)} acquisition cost`} icon={Monitor} loading={loading} to="/ict-equipment" />
        <StatCard label="Issued Equipment" value={num.format(kpi.issued)} hint={`Held by ${kpi.holders} employees`} icon={UserCheck} loading={loading} to="/ict-equipment?status=Issued" />
        <StatCard label="Available Equipment" value={num.format(kpi.available)} hint="Ready to issue" icon={MonitorCheck} tone="good" loading={loading} to="/ict-equipment?status=Available" />
        <StatCard
          label="Low Stock Items"
          value={num.format(kpi.low)}
          hint={kpi.out ? `${kpi.out} out of stock` : 'None out of stock'}
          icon={AlertTriangle}
          tone="warning"
          loading={loading}
          to="/office-supplies?status=Low Stock"
        />
        <StatCard
          label="Damaged / For Repair"
          value={num.format(kpi.damaged + kpi.repair)}
          hint={`${kpi.repair} for repair · ${kpi.damaged} damaged`}
          icon={Wrench}
          tone="serious"
          loading={loading}
          to="/ict-equipment?condition=For Repair"
        />
      </StatGrid>

      <section aria-labelledby="quick-actions" className="flex flex-wrap items-center gap-2">
        <h2 id="quick-actions" className="mr-1 w-full text-[13px] font-medium text-muted-foreground sm:w-auto">
          Quick actions
        </h2>
          {can('transactions.write') && (
            <>
              <QuickAction to="/stock-in" icon={PackagePlus} label="Receive stock" />
              <QuickAction to="/stock-out" icon={PackageMinus} label="Issue supplies" />
              <QuickAction to="/stock-out?tab=equipment" icon={Send} label="Issue equipment" />
            </>
          )}
          {can('inventory.write') && (
            <>
              <QuickAction onClick={() => setAddSupply(true)} icon={Plus} label="Add supply item" />
              <QuickAction onClick={() => setAddEquipment(true)} icon={Plus} label="Add equipment" />
            </>
          )}
          <QuickAction to="/reports" icon={FileBarChart2} label="Print reports" />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Monthly issuance" description="Issuance lines per month, last 6 months" className="lg:col-span-2" loading={txns.isLoading}>
          <MonthlyIssuanceChart txns={tx} months={DASHBOARD.chartMonths} />
        </Panel>
        <Panel
          title="Equipment condition"
          description="All equipment in service"
          loading={loading}
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/ict-equipment">
                View <ArrowRight />
              </Link>
            </Button>
          }
        >
          <SegmentBar data={conditions} />
        </Panel>

        <Panel title="Stock movement" description="Supply units received vs issued per month" className="lg:col-span-2" loading={txns.isLoading}>
          <StockMovementChart txns={tx} months={DASHBOARD.chartMonths} />
        </Panel>
        <Panel
          title="Inventory distribution"
          description={dist === 'supplies' ? 'Supply items by category' : 'Acquisition cost by category'}
          loading={loading}
          action={
            <ToggleGroup type="single" size="sm" variant="outline" value={dist} onValueChange={(v) => v && setDist(v as typeof dist)} aria-label="Inventory type">
              <ToggleGroupItem value="supplies" className="px-2.5 text-xs">
                Supplies
              </ToggleGroupItem>
              <ToggleGroupItem value="equipment" className="px-2.5 text-xs">
                Equipment
              </ToggleGroupItem>
            </ToggleGroup>
          }
        >
          <DistributionChart data={distribution} money={dist === 'equipment'} />
        </Panel>

        <Panel
          title="Recent transactions"
          description="Latest stock movements"
          className="lg:col-span-2"
          contentClassName="px-0"
          loading={txns.isLoading}
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/transactions">
                View all <ArrowRight />
              </Link>
            </Button>
          }
        >
          {recent.length === 0 ? (
            <EmptyState title="No transactions yet" className="py-6" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="hidden pr-5 md:table-cell">Employee / Supplier</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((t) => {
                  const q = signedQty(t)
                  return (
                    <TableRow key={t.id}>
                      <TableCell className="pl-5 whitespace-nowrap">
                        <div>{formatDate(t.date)}</div>
                        <div className="font-mono text-xs text-muted-foreground">{t.refNo}</div>
                      </TableCell>
                      <TableCell>
                        <TxnTypeBadge type={t.type} />
                      </TableCell>
                      <TableCell className="max-w-56">
                        <div className="truncate font-medium">{t.itemName}</div>
                      </TableCell>
                      <TableCell className={cn('text-right font-medium whitespace-nowrap tabular-nums', q > 0 && 'ink-good')}>
                        {q > 0 ? '+' : '−'}
                        {num.format(Math.abs(q))} <span className="font-normal text-muted-foreground">{t.unit}</span>
                      </TableCell>
                      <TableCell className="hidden max-w-48 truncate pr-5 text-muted-foreground md:table-cell">
                        {t.employeeId ? employee.get(t.employeeId)?.name : t.supplierId ? supplier.get(t.supplierId)?.name : '—'}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </Panel>

        <Panel
          title="Low-stock alerts"
          description={lowStock.length ? `${lowStock.length} items at or below reorder level` : 'Everything is above its reorder level'}
          loading={loading}
          action={
            lowStock.length > 0 && (
              <Button variant="ghost" size="sm" asChild>
                <Link to="/reports">
                  Reorder report <ArrowRight />
                </Link>
              </Button>
            )
          }
        >
          {lowStock.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="All stocked up" className="py-6" />
          ) : (
            <ul className="-my-1 divide-y">
              {lowStock.slice(0, 6).map((s) => {
                const st = supplyStatus(s)
                return (
                  <li key={s.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium">{s.name}</span>
                        <StatusBadge tone={SUPPLY_STATUS_TONE[st]}>{st}</StatusBadge>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <Progress
                          value={Math.min(100, (s.quantity / Math.max(s.reorderLevel, 1)) * 100)}
                          className="h-1.5 flex-1"
                          aria-label={`${s.quantity} of reorder level ${s.reorderLevel}`}
                        />
                        <span className="w-20 text-right text-xs text-muted-foreground tabular-nums">
                          {num.format(s.quantity)} / {num.format(s.reorderLevel)} {s.unit}
                        </span>
                      </div>
                    </div>
                    {can('transactions.write') && (
                      <Button variant="outline" size="icon-sm" asChild>
                        <Link to={`/stock-in?item=${s.id}`} aria-label={`Receive stock for ${s.name}`}>
                          <PackagePlus />
                        </Link>
                      </Button>
                    )}
                  </li>
                )
              })}
              {lowStock.length > 6 && (
                <li className="pt-2.5">
                  <Button variant="link" size="sm" className="h-auto p-0" asChild>
                    <Link to="/office-supplies?status=Low Stock">+{lowStock.length - 6} more</Link>
                  </Button>
                </li>
              )}
            </ul>
          )}
        </Panel>
      </div>

      <SupplyFormDialog open={addSupply} onOpenChange={setAddSupply} />
      <EquipmentFormDialog open={addEquipment} onOpenChange={setAddEquipment} />
    </div>
  )
}

function Panel({
  title,
  description,
  action,
  className,
  contentClassName,
  loading,
  children,
}: {
  title: string
  description?: string
  action?: ReactNode
  className?: string
  contentClassName?: string
  loading?: boolean
  children: ReactNode
}) {
  return (
    <Card className={cn('min-w-0', className)}>
      <CardHeader>
        <CardTitle className="text-[15px]">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className={contentClassName}>{loading ? <Skeleton className="h-56" /> : children}</CardContent>
    </Card>
  )
}

function QuickAction({
  icon: Icon,
  label,
  to,
  onClick,
}: {
  icon: typeof Package
  label: string
  to?: string
  onClick?: () => void
}) {
  const inner = (
    <>
      <Icon className="text-muted-foreground" />
      <span className="truncate">{label}</span>
    </>
  )
  return to ? (
    <Button variant="outline" size="sm" className="rounded-full font-normal" asChild>
      <Link to={to}>{inner}</Link>
    </Button>
  ) : (
    <Button variant="outline" size="sm" className="rounded-full font-normal" onClick={onClick}>
      {inner}
    </Button>
  )
}
