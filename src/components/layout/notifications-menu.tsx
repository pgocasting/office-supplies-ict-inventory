import { useNavigate } from 'react-router-dom'
import { Bell, BellOff, CheckCheck, CircleAlert, Wrench, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/common/states'
import { useAppMutation, useNotifications } from '@/hooks/use-data'
import { services } from '@/services'
import { timeAgo } from '@/lib/util'
import { cn } from '@/lib/utils'
import type { AppNotification, NotificationKind } from '@/types'
import { useState } from 'react'

const KIND: Record<NotificationKind, { icon: typeof Bell; className: string; label: string }> = {
  'out-of-stock': { icon: XCircle, className: 'text-[var(--critical)]', label: 'Out of stock' },
  'low-stock': { icon: CircleAlert, className: 'text-[var(--warning)]', label: 'Low stock' },
  repair: { icon: Wrench, className: 'text-[var(--serious)]', label: 'Repair' },
}

export function NotificationsMenu() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const q = useNotifications()
  const list = q.data ?? []
  const unread = list.filter((n) => !n.read).length
  const markRead = useAppMutation((id: string) => services.notifications.markRead(id), { silent: true })
  const markAll = useAppMutation(() => services.notifications.markAllRead(), { success: 'All notifications marked as read' })

  const openItem = (n: AppNotification) => {
    if (!n.read) markRead.mutate(n.id)
    setOpen(false)
    if (n.href) navigate(n.href)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`}>
          <Bell />
          {unread > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-background" aria-hidden="true" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="flex max-h-[min(32rem,var(--radix-popover-content-available-height))] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden p-0"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-xs text-muted-foreground">{unread ? `${unread} unread` : 'You’re all caught up'}</p>
          </div>
          <Button variant="ghost" size="sm" disabled={!unread || markAll.isPending} onClick={() => markAll.mutate()}>
            <CheckCheck /> Mark all read
          </Button>
        </div>
        <Separator />
        {q.isLoading ? (
          <div className="space-y-3 p-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} className="py-6" />
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-sm text-muted-foreground">
            <BellOff className="size-5" /> No notifications
          </div>
        ) : (
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <ul className="divide-y">
              {list.map((n) => {
                const k = KIND[n.kind]
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => openItem(n)}
                      className={cn('flex w-full gap-3 px-4 py-3 text-left hover:bg-muted/60', !n.read && 'bg-brand-soft/40')}
                    >
                      <k.icon className={cn('mt-0.5 size-4 shrink-0', k.className)} aria-label={k.label} />
                      <span className="grid min-w-0 flex-1 gap-0.5">
                        <span className={cn('text-sm', !n.read && 'font-medium')}>{n.title}</span>
                        <span className="line-clamp-2 text-xs text-muted-foreground">{n.description}</span>
                        <span className="text-[11px] text-muted-foreground">{timeAgo(n.createdAt)}</span>
                      </span>
                      {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
