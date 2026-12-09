import { useMemo, useState } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check, KeyRound, MoreHorizontal, Pencil, Plus, Power, Trash2, UserCog, X } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { FilterSelect, SearchInput } from '@/components/common/filters'
import { FormField } from '@/components/common/form-field'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState } from '@/components/common/states'
import { StatusBadge } from '@/components/common/status-badge'
import { DataTable } from '@/components/data-table'
import { FormSelect } from '@/components/forms/form-select'
import { useAuth } from '@/hooks/use-auth'
import { useAppMutation, useUsers } from '@/hooks/use-data'
import { services } from '@/services'
import { ROLES, ROLE_DESCRIPTION } from '@/lib/constants'
import { fieldA11y } from '@/lib/form'
import { PERMISSION_LABEL, ROLE_PERMISSIONS, type Permission } from '@/lib/permissions'
import { columnHelper, type Columns } from '@/lib/table'
import { formatDateTime, initials, matches } from '@/lib/util'
import {
  newUserSchema,
  setPasswordSchema,
  takenBy,
  userSchema,
  type NewUserValues,
  type SetPasswordValues,
} from '@/lib/validations'
import type { AppUser } from '@/types'

export default function UsersPage() {
  const { user: me } = useAuth()
  const users = useUsers()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<AppUser | null>(null)
  const [deleting, setDeleting] = useState<AppUser | null>(null)
  const [resetting, setResetting] = useState<AppUser | null>(null)
  const [toggling, setToggling] = useState<AppUser | null>(null)

  const remove = useAppMutation((u: AppUser) => services.users.remove(u.id), {
    success: (_d, u) => `${u.name}'s account deleted`,
    onSuccess: () => setDeleting(null),
  })
  const toggle = useAppMutation(
    (u: AppUser) => services.users.update(u.id, { status: u.status === 'Active' ? 'Inactive' : 'Active' }),
    {
      success: (u) => `${u.name} ${u.status === 'Active' ? 'activated' : 'deactivated'}`,
      onSuccess: () => setToggling(null),
    },
  )

  const rows = useMemo(
    () => (users.data ?? []).filter((u) => matches(q, u.name, u.email, u.username) && (!role || u.role === role)),
    [users.data, q, role],
  )

  const openEdit = (u: AppUser | null) => {
    setEditing(u)
    setFormOpen(true)
  }

  const columns = useMemo<Columns<AppUser>>(() => {
    const col = columnHelper<AppUser>()
    return [
      col.accessor('name', {
        header: 'User',
        sortFn: 'text',
        enableHiding: false,
        cell: ({ row }) => (
          <div className="flex min-w-52 items-center gap-3">
            <Avatar className="size-8">
              <AvatarFallback className="bg-muted text-xs font-medium">{initials(row.original.name)}</AvatarFallback>
            </Avatar>
            <div>
              <div className="font-medium">
                {row.original.name}
                {row.original.id === me?.id && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>}
              </div>
              <div className="text-xs text-muted-foreground">{row.original.email}</div>
            </div>
          </div>
        ),
      }),
      col.accessor('username', { header: 'Username', sortFn: 'text', meta: { className: 'font-mono text-xs' } }),
      col.accessor('role', {
        header: 'Role',
        sortFn: (a, b) => ROLES.indexOf(a.original.role) - ROLES.indexOf(b.original.role),
        cell: ({ getValue }) => <Badge variant={getValue() === 'Administrator' ? 'default' : 'secondary'}>{getValue()}</Badge>,
      }),
      col.accessor('status', {
        header: 'Status',
        sortFn: 'text',
        cell: ({ row }) => <StatusBadge tone={row.original.status === 'Active' ? 'good' : 'neutral'}>{row.original.status}</StatusBadge>,
      }),
      col.accessor((u) => u.lastLogin ?? '', {
        id: 'lastLogin',
        header: 'Last Login',
        sortFn: 'basic',
        sortDescFirst: true,
        meta: { className: 'whitespace-nowrap text-muted-foreground' },
        cell: ({ getValue }) => (getValue() ? formatDateTime(getValue()) : 'Never'),
      }),
      col.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        meta: { className: 'w-12 text-right' },
        cell: ({ row }) => {
          const u = row.original
          const self = u.id === me?.id
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${u.name}`}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onSelect={() => openEdit(u)}>
                  <Pencil /> Edit
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setResetting(u)}>
                  <KeyRound /> Reset password
                </DropdownMenuItem>
                <DropdownMenuItem disabled={self} onSelect={() => setToggling(u)}>
                  <Power /> {u.status === 'Active' ? 'Deactivate' : 'Activate'}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" disabled={self} onSelect={() => setDeleting(u)}>
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
      }),
    ]
  }, [me?.id])

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="User Management"
        description="Accounts that can sign in, and what each role may do"
        actions={
          <Button onClick={() => openEdit(null)}>
            <Plus /> Add user
          </Button>
        }
      />
      <Card className="gap-0 overflow-hidden py-0">
        <DataTable
          columns={columns}
          data={rows}
          getRowId={(u) => u.id}
          initialSort={[{ id: 'role', desc: false }]}
          storageKey="users"
          itemLabel="users"
          isLoading={users.isLoading}
          error={users.error}
          onRetry={() => users.refetch()}
          toolbar={
            <>
              <SearchInput value={q} onChange={setQ} placeholder="Search name, email, username…" />
              <FilterSelect label="Role" allLabel="All roles" value={role} onChange={setRole} options={ROLES} className="sm:w-48" />
            </>
          }
          empty={<EmptyState icon={UserCog} title="No users match" />}
        />
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Roles &amp; permissions</CardTitle>
          <CardDescription>The screens hide actions a role can’t perform. Once Firebase is connected, its security rules must enforce the same table.</CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-5">Permission</TableHead>
                {ROLES.map((r) => (
                  <TableHead key={r} className="text-center whitespace-nowrap">
                    {r}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {(Object.keys(PERMISSION_LABEL) as Permission[]).map((p) => (
                <TableRow key={p}>
                  <TableCell className="pl-5">{PERMISSION_LABEL[p]}</TableCell>
                  {ROLES.map((r) =>
                    ROLE_PERMISSIONS[r].includes(p) ? (
                      <TableCell key={r} className="text-center">
                        <Check className="mx-auto size-4 ink-good" aria-label="Allowed" />
                      </TableCell>
                    ) : (
                      <TableCell key={r} className="text-center">
                        <X className="mx-auto size-4 text-muted-foreground/50" aria-label="Not allowed" />
                      </TableCell>
                    ),
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <dl className="grid gap-3 px-5 pt-4 text-sm sm:grid-cols-2">
            {ROLES.map((r) => (
              <div key={r}>
                <dt className="font-medium">{r}</dt>
                <dd className="text-muted-foreground">{ROLE_DESCRIPTION[r]}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit user' : 'Add user'}</DialogTitle>
            <DialogDescription>
              {editing ? editing.email : 'Set an initial password and give it to the user. They can change it in Settings → Profile.'}
            </DialogDescription>
          </DialogHeader>
          {formOpen && <UserForm key={editing?.id ?? 'new'} user={editing ?? undefined} isSelf={editing?.id === me?.id} onDone={() => setFormOpen(false)} />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!resetting} onOpenChange={(o) => !o && setResetting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset {resetting?.name ?? 'user'}'s password</DialogTitle>
            <DialogDescription>Their current password stops working. Give them the new one.</DialogDescription>
          </DialogHeader>
          {resetting && <ResetPasswordForm key={resetting.id} user={resetting} onDone={() => setResetting(null)} />}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!toggling}
        onOpenChange={(o) => !o && setToggling(null)}
        title={toggling?.status === 'Active' ? `Deactivate ${toggling?.name}?` : `Activate ${toggling?.name}?`}
        description={toggling?.status === 'Active' ? 'They will no longer be able to sign in. Their records are kept.' : 'They will be able to sign in again.'}
        confirmLabel={toggling?.status === 'Active' ? 'Deactivate' : 'Activate'}
        destructive={toggling?.status === 'Active'}
        pending={toggle.isPending}
        onConfirm={() => toggling && toggle.mutate(toggling)}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? 'user'}'s account?`}
        description="They will no longer be able to sign in. Transactions they encoded keep their name."
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  )
}

function UserForm({ user, isSelf, onDone }: { user?: AppUser; isSelf: boolean; onDone: () => void }) {
  const users = useUsers()
  const schema = useMemo(() => {
    const taken = {
      emails: takenBy(users.data, user?.id, (u) => u.email),
      usernames: takenBy(users.data, user?.id, (u) => u.username),
    }
    // editing never touches the password (that's "Reset password")
    return user ? userSchema(taken) : newUserSchema(taken)
  }, [users.data, user])
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<NewUserValues>({
    // the edit schema has no password fields; both share this form shape
    resolver: zodResolver(schema) as unknown as Resolver<NewUserValues>,
    defaultValues: user
      ? { ...user, password: '', confirm: '' }
      : { name: '', email: '', username: '', role: 'Encoder', status: 'Active', password: '', confirm: '' },
  })
  const save = useAppMutation(
    ({ password, confirm: _c, ...v }: NewUserValues) => {
      void _c
      return user ? services.users.update(user.id, v) : services.users.create({ ...v, password })
    },
    {
      success: (u) => (user ? `${u.name} updated` : `Account created for ${u.name}`),
      onSuccess: onDone,
    },
  )
  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Full name" htmlFor="u-name" required wide error={errors.name?.message}>
          <Input {...register('name')} {...fieldA11y('u-name', errors.name)} autoComplete="off" />
        </FormField>
        <FormField label="Email" htmlFor="u-email" required error={errors.email?.message}>
          <Input type="email" {...register('email')} {...fieldA11y('u-email', errors.email)} autoComplete="off" />
        </FormField>
        <FormField label="Username" htmlFor="u-username" required error={errors.username?.message}>
          <Input {...register('username')} {...fieldA11y('u-username', errors.username)} className="font-mono" autoComplete="off" />
        </FormField>
        <FormField label="Role" htmlFor="u-role" required error={errors.role?.message} hint={isSelf ? 'You can’t change your own role' : undefined}>
          <FormSelect control={control} name="role" id="u-role" options={ROLES} disabled={isSelf} />
        </FormField>
        <FormField label="Status" htmlFor="u-status" required error={errors.status?.message}>
          <FormSelect control={control} name="status" id="u-status" options={['Active', 'Inactive']} disabled={isSelf} />
        </FormField>
        {!user && (
          <>
            <FormField label="Initial password" htmlFor="u-password" required error={errors.password?.message} hint="At least 8 characters, with a letter and a number">
              <Input type="password" {...register('password')} {...fieldA11y('u-password', errors.password)} autoComplete="new-password" />
            </FormField>
            <FormField label="Confirm password" htmlFor="u-confirm" required error={errors.confirm?.message}>
              <Input type="password" {...register('confirm')} {...fieldA11y('u-confirm', errors.confirm)} autoComplete="new-password" />
            </FormField>
          </>
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Spinner />}
          {user ? 'Save changes' : 'Create account'}
        </Button>
      </DialogFooter>
    </form>
  )
}

function ResetPasswordForm({ user, onDone }: { user: AppUser; onDone: () => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SetPasswordValues>({ resolver: zodResolver(setPasswordSchema), defaultValues: { password: '', confirm: '' } })
  const save = useAppMutation((v: SetPasswordValues) => services.users.resetPassword(user.id, v.password), {
    success: `Password reset for ${user.name}`,
    onSuccess: onDone,
  })
  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      <div className="grid gap-4">
        <FormField label="New password" htmlFor="rp-password" required error={errors.password?.message} hint="At least 8 characters, with a letter and a number">
          <Input type="password" {...register('password')} {...fieldA11y('rp-password', errors.password)} autoComplete="new-password" />
        </FormField>
        <FormField label="Confirm password" htmlFor="rp-confirm" required error={errors.confirm?.message}>
          <Input type="password" {...register('confirm')} {...fieldA11y('rp-confirm', errors.confirm)} autoComplete="new-password" />
        </FormField>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Spinner />}
          Set password
        </Button>
      </DialogFooter>
    </form>
  )
}
