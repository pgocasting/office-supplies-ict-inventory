import { Suspense, useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { Spinner } from '@/components/ui/spinner'
import { ErrorBoundary } from '@/components/common/error-boundary'
import { PageSkeleton } from '@/components/common/states'
import { AppHeader } from '@/components/layout/app-header'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { useAuth } from '@/hooks/use-auth'

export function FullPageSpinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="grid min-h-svh place-items-center bg-page">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner /> {label}
      </div>
    </div>
  )
}

/**
 * Signed-in shell: a quiet sidebar on the page background, and the page itself
 * in one inset panel (on desktop it scrolls inside the panel, under a sticky header).
 * Redirects to /login when signed out.
 */
export function AppLayout() {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  // the panel is the scroll container on desktop: start each page at the top
  useEffect(() => {
    document.querySelector('[data-slot=sidebar-inset]')?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }, [location.pathname])

  if (isLoading) return <FullPageSpinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0 md:h-[calc(100svh-1rem)] md:overflow-y-auto md:border md:shadow-none! print:h-auto print:overflow-visible print:border-0">
        <AppHeader />
        <div id="content" className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto w-full max-w-[1320px]">
            <ErrorBoundary key={location.pathname}>
              <Suspense fallback={<PageSkeleton />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
