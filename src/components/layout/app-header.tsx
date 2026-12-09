import { Fragment } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { navFor } from '@/routes/nav'
import { CommandSearch } from './command-search'
import { NotificationsMenu } from './notifications-menu'
import { ThemeToggle } from './theme-toggle'
import { UserMenu } from './user-menu'

export function AppHeader() {
  const { pathname } = useLocation()
  const page = navFor(pathname)
  const crumbs = [
    { label: 'Home', to: '/' },
    ...(page && page.path !== '/' && page.group !== 'Overview' && page.group !== page.title ? [{ label: page.group, to: undefined }] : []),
    { label: page?.title ?? 'Not found', to: undefined },
  ]

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur-md sm:px-4 md:rounded-t-xl lg:px-6 print:hidden">
      <SidebarTrigger className="-ml-1 text-muted-foreground" />
      <Breadcrumb className="min-w-0 flex-1 pl-1">
        <BreadcrumbList className="flex-nowrap text-[13px]">
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1
            return (
              <Fragment key={`${c.label}-${i}`}>
                {i > 0 && <BreadcrumbSeparator className={i < crumbs.length - 1 ? 'hidden md:block' : 'hidden sm:block'} />}
                <BreadcrumbItem className={last ? 'min-w-0' : i === 0 ? 'hidden sm:inline-flex' : 'hidden md:inline-flex'}>
                  {last ? (
                    <BreadcrumbPage className="truncate font-medium">{c.label}</BreadcrumbPage>
                  ) : c.to ? (
                    <BreadcrumbLink asChild>
                      <Link to={c.to}>{c.label}</Link>
                    </BreadcrumbLink>
                  ) : (
                    <span>{c.label}</span>
                  )}
                </BreadcrumbItem>
              </Fragment>
            )
          })}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="flex items-center gap-1">
        <CommandSearch />
        <NotificationsMenu />
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  )
}
