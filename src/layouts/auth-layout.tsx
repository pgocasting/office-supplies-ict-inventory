import { Suspense } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { Boxes } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { FullPageSpinner } from './app-layout'

/** Sign-in screen: one centered card. Signed-in users go straight to the dashboard. */
export function AuthLayout() {
  const { user, isLoading } = useAuth()
  if (isLoading) return <FullPageSpinner />
  if (user) return <Navigate to="/" replace />

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-page px-4 py-10">
      <div className="mb-6 flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
          <Boxes className="size-[18px]" />
        </span>
        <div className="leading-tight">
          <p className="font-semibold tracking-tight">Inventory</p>
          <p className="text-xs text-muted-foreground">Office Supplies &amp; ICT Equipment</p>
        </div>
      </div>
      <main className="w-full max-w-[400px] rounded-2xl border bg-background p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] sm:p-8">
        <Suspense fallback={<FullPageSpinner />}>
          <Outlet />
        </Suspense>
      </main>
      <p className="mt-6 text-xs text-muted-foreground">Not yet connected to Firebase · data is saved in this browser only</p>
    </div>
  )
}
