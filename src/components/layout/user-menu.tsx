import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, Settings, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { useAuth } from '@/hooks/use-auth'
import { errorMessage, initials } from '@/lib/util'

export function UserMenu() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState(false)
  const [pending, setPending] = useState(false)
  if (!user) return null

  const logout = async () => {
    setPending(true)
    try {
      await signOut()
      toast.success('You have been signed out')
      navigate('/login', { replace: true })
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setPending(false)
      setConfirm(false)
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="rounded-full" aria-label="Account menu">
            <Avatar className="size-8">
              <AvatarFallback className="bg-brand-soft text-xs font-semibold text-brand">{initials(user.name)}</AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="flex items-center gap-3 py-2 font-normal">
            <Avatar className="size-9">
              <AvatarFallback className="bg-brand-soft text-sm font-semibold text-brand">{initials(user.name)}</AvatarFallback>
            </Avatar>
            <div className="grid min-w-0 gap-0.5">
              <span className="truncate text-sm font-medium">{user.name}</span>
              <span className="truncate text-xs text-muted-foreground">{user.email}</span>
              <Badge variant="secondary" className="mt-0.5">
                {user.role}
              </Badge>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => navigate('/settings?tab=profile')}>
              <UserRound /> My profile
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/settings')}>
              <Settings /> Settings
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirm(true)}>
            <LogOut /> Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Log out?"
        description="You will need to sign in again to use the inventory system."
        confirmLabel="Log out"
        destructive={false}
        pending={pending}
        onConfirm={logout}
      />
    </>
  )
}
