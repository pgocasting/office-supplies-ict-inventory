import { NavLink, useLocation } from 'react-router-dom'
import { Boxes, HardDrive } from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar'
import { useAuth } from '@/hooks/use-auth'
import { useEquipment, useSettings, useSupplies } from '@/hooks/use-data'
import { NAV_GROUPS } from '@/routes/nav'

export function AppSidebar() {
  const { pathname } = useLocation()
  const { can } = useAuth()
  const { setOpenMobile, isMobile } = useSidebar()
  const supplies = useSupplies()
  const equipment = useEquipment()
  const settings = useSettings()

  const badges: Record<string, number> = {
    '/office-supplies': (supplies.data ?? []).filter((s) => s.quantity <= s.reorderLevel).length,
    '/ict-equipment': (equipment.data ?? []).filter((e) => e.condition === 'For Repair' && e.status !== 'Disposed').length,
  }
  const badgeLabel: Record<string, string> = {
    '/office-supplies': 'low or out of stock',
    '/ict-equipment': 'for repair',
  }
  const close = () => isMobile && setOpenMobile(false)

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="pb-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Dashboard" className="hover:bg-transparent active:bg-transparent">
              <NavLink to="/" onClick={close}>
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                  <Boxes className="size-4" />
                </span>
                <span className="grid min-w-0 leading-tight">
                  <span className="truncate font-semibold tracking-tight text-foreground">Inventory</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {settings.data?.officeName || 'Supplies & ICT Equipment'}
                  </span>
                </span>
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="gap-1">
        {NAV_GROUPS.map((group, gi) => {
          const items = group.items.filter((i) => !i.permission || can(i.permission))
          if (items.length === 0) return null
          return (
            <SidebarGroup key={group.label} className="py-1">
              {/* the first group (Dashboard, Reports) needs no heading */}
              {gi > 0 && <SidebarGroupLabel className="text-[11px] font-medium tracking-wide text-muted-foreground/80 uppercase">{group.label}</SidebarGroupLabel>}
              <SidebarGroupContent>
                <SidebarMenu className="gap-0.5">
                  {items.map((item) => {
                    const active = item.path === '/' ? pathname === '/' : pathname.startsWith(item.path)
                    const count = badges[item.path]
                    return (
                      <SidebarMenuItem key={item.path}>
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          tooltip={item.title}
                          className="text-sidebar-foreground/90 data-[active=true]:bg-background data-[active=true]:font-medium data-[active=true]:text-foreground data-[active=true]:shadow-[0_1px_2px_rgba(0,0,0,0.06)] data-[active=true]:ring-1 data-[active=true]:ring-sidebar-border [&>svg]:text-muted-foreground data-[active=true]:[&>svg]:text-primary"
                        >
                          <NavLink to={item.path} onClick={close}>
                            <item.icon />
                            <span>{item.title}</span>
                          </NavLink>
                        </SidebarMenuButton>
                        {count > 0 && (
                          <SidebarMenuBadge
                            className="rounded-full bg-warning-soft px-1.5 text-[11px] text-warning-ink"
                            aria-label={`${count} ${badgeLabel[item.path]}`}
                            title={`${count} ${badgeLabel[item.path]}`}
                          >
                            {count}
                          </SidebarMenuBadge>
                        )}
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )
        })}
      </SidebarContent>

      <SidebarFooter className="group-data-[collapsible=icon]:hidden">
        <div className="flex items-start gap-2 rounded-lg px-2 py-2 text-xs leading-relaxed text-muted-foreground">
          <HardDrive className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>Not yet connected to Firebase. Data is saved in this browser only.</span>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
