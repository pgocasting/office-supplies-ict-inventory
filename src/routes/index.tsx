import { lazy, type ReactNode } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common/states'
import { useAuth } from '@/hooks/use-auth'
import type { Permission } from '@/lib/permissions'
import { AppLayout } from '@/layouts/app-layout'
import { AuthLayout } from '@/layouts/auth-layout'

// Pages load on demand, so the first screen downloads less.
const Dashboard = lazy(() => import('@/pages/dashboard'))
const OfficeSupplies = lazy(() => import('@/pages/office-supplies'))
const IctEquipment = lazy(() => import('@/pages/ict-equipment'))
const StockIn = lazy(() => import('@/pages/stock-in'))
const StockOut = lazy(() => import('@/pages/stock-out'))
const Transactions = lazy(() => import('@/pages/transactions'))
const Employees = lazy(() => import('@/pages/employees'))
const Categories = lazy(() => import('@/pages/categories'))
const Suppliers = lazy(() => import('@/pages/suppliers'))
const Reports = lazy(() => import('@/pages/reports'))
const Users = lazy(() => import('@/pages/users'))
const Settings = lazy(() => import('@/pages/settings'))
const Login = lazy(() => import('@/pages/login'))
const NotFound = lazy(() => import('@/pages/not-found'))

function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { can } = useAuth()
  if (can(permission)) return children
  return (
    <EmptyState
      icon={Lock}
      title="Access restricted"
      description="Your role doesn't include this page. Ask an administrator if you need access."
      action={
        <Button asChild variant="outline">
          <Link to="/">Back to dashboard</Link>
        </Button>
      }
      className="mt-10"
    />
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
      </Route>
      <Route element={<AppLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="/office-supplies" element={<OfficeSupplies />} />
        <Route path="/ict-equipment" element={<IctEquipment />} />
        <Route path="/stock-in" element={<StockIn />} />
        <Route path="/stock-out" element={<StockOut />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/employees" element={<Employees />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/suppliers" element={<Suppliers />} />
        <Route path="/reports" element={<Reports />} />
        <Route
          path="/users"
          element={
            <RequirePermission permission="users.manage">
              <Users />
            </RequirePermission>
          }
        />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
