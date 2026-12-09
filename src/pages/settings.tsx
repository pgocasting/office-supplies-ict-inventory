import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useTheme } from 'next-themes'
import {
  Bell,
  Building2,
  Database,
  Download,
  Laptop,
  Moon,
  Package,
  Palette,
  PenLine,
  Sun,
  Trash2,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { FormField } from '@/components/common/form-field'
import { PageHeader } from '@/components/common/page-header'
import { ErrorState } from '@/components/common/states'
import { useAuth } from '@/hooks/use-auth'
import { qk, useAppMutation, useSettings } from '@/hooks/use-data'
import { services } from '@/services'
import { fieldA11y } from '@/lib/form'
import { downloadBlob, today } from '@/lib/util'
import { cn } from '@/lib/utils'
import {
  inventorySettingsSchema,
  organizationSchema,
  passwordSchema,
  profileSchema,
  signatoriesSchema,
  type InventorySettingsValues,
  type OrganizationValues,
  type PasswordValues,
  type ProfileValues,
  type SignatoriesValues,
} from '@/lib/validations'
import type { AppSettings } from '@/types'

const TABS = [
  { value: 'profile', label: 'Profile', icon: UserRound, admin: false },
  { value: 'appearance', label: 'Appearance', icon: Palette, admin: false },
  { value: 'organization', label: 'Organization', icon: Building2, admin: true },
  { value: 'inventory', label: 'Inventory', icon: Package, admin: true },
  { value: 'signatories', label: 'Signatories', icon: PenLine, admin: true },
  { value: 'notifications', label: 'Notifications', icon: Bell, admin: true },
  { value: 'data', label: 'Data', icon: Database, admin: true },
] as const

export default function SettingsPage() {
  const [params, setParams] = useSearchParams()
  const { can } = useAuth()
  const tabs = TABS.filter((t) => !t.admin || can('settings.manage'))
  const tab = tabs.some((t) => t.value === params.get('tab')) ? params.get('tab')! : 'profile'

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        description={can('settings.manage') ? 'Your profile, organization details and system preferences' : 'Your profile and display preferences'}
      />
      <Tabs
        value={tab}
        onValueChange={(v) => setParams({ tab: v }, { replace: true })}
        orientation="vertical"
        className="gap-6 lg:flex-row"
      >
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0 lg:w-52 lg:flex-col lg:items-stretch">
          {tabs.map((t) => (
            <TabsTrigger
              key={t.value}
              value={t.value}
              className="justify-start gap-2 px-3 py-2 data-[state=active]:bg-muted data-[state=active]:shadow-none lg:w-full lg:flex-none"
            >
              <t.icon /> {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="min-w-0 flex-1">
          <TabsContent value="profile" className="mt-0 grid gap-6">
            <ProfileCard />
            <PasswordCard />
          </TabsContent>
          <TabsContent value="appearance" className="mt-0">
            <AppearanceCard />
          </TabsContent>
          {can('settings.manage') && (
            <>
              <TabsContent value="organization" className="mt-0">
                <WithSettings>{(s) => <OrganizationCard settings={s} />}</WithSettings>
              </TabsContent>
              <TabsContent value="inventory" className="mt-0">
                <WithSettings>{(s) => <InventoryCard settings={s} />}</WithSettings>
              </TabsContent>
              <TabsContent value="signatories" className="mt-0">
                <WithSettings>{(s) => <SignatoriesCard settings={s} />}</WithSettings>
              </TabsContent>
              <TabsContent value="notifications" className="mt-0">
                <WithSettings>{(s) => <NotificationsCard settings={s} />}</WithSettings>
              </TabsContent>
              <TabsContent value="data" className="mt-0">
                <DataCard />
              </TabsContent>
            </>
          )}
        </div>
      </Tabs>
    </div>
  )
}

function WithSettings({ children }: { children: (s: AppSettings) => ReactNode }) {
  const settings = useSettings()
  if (settings.isLoading) return <Skeleton className="h-72 rounded-xl" />
  if (settings.error || !settings.data) return <ErrorState error={settings.error} onRetry={() => settings.refetch()} />
  return children(settings.data)
}

function SettingsCard({
  title,
  description,
  children,
  footer,
  onSubmit,
}: {
  title: string
  description: string
  children: ReactNode
  footer?: ReactNode
  onSubmit?: () => void
}) {
  const body = (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
      {footer && <CardFooter className="justify-end gap-2 border-t pt-6">{footer}</CardFooter>}
    </Card>
  )
  return onSubmit ? (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      {body}
    </form>
  ) : (
    body
  )
}

function SaveButton({ pending, dirty = true }: { pending: boolean; dirty?: boolean }) {
  return (
    <Button type="submit" disabled={pending || !dirty}>
      {pending && <Spinner />}
      Save changes
    </Button>
  )
}

function useSaveSettings(message: string) {
  return useAppMutation((patch: Partial<AppSettings>) => services.settings.update(patch), { success: message })
}

// ---------- Profile ----------

function ProfileCard() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '' },
  })
  const save = useAppMutation((v: ProfileValues) => services.auth.updateProfile(v), {
    success: 'Profile updated',
    onSuccess: (u) => {
      qc.setQueryData(qk.me, u)
      reset({ name: u.name, email: u.email })
    },
  })
  return (
    <SettingsCard
      title="Profile"
      description={`Signed in as ${user?.username ?? ''} · ${user?.role ?? ''}`}
      onSubmit={handleSubmit((v) => save.mutate(v))}
      footer={<SaveButton pending={save.isPending} dirty={isDirty} />}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Full name" htmlFor="p-name" required error={errors.name?.message}>
          <Input {...register('name')} {...fieldA11y('p-name', errors.name)} autoComplete="name" />
        </FormField>
        <FormField label="Email" htmlFor="p-email" required error={errors.email?.message} hint="Your sign-in email">
          <Input type="email" {...register('email')} {...fieldA11y('p-email', errors.email)} autoComplete="email" readOnly />
        </FormField>
      </div>
    </SettingsCard>
  )
}

function PasswordCard() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema), defaultValues: { current: '', next: '', confirm: '' } })
  const save = useAppMutation((v: PasswordValues) => services.auth.changePassword(v.current, v.next), {
    success: 'Password changed',
    onSuccess: () => reset(),
  })
  return (
    <SettingsCard
      title="Change password"
      description="At least 8 characters, with a letter and a number."
      onSubmit={handleSubmit((v) => save.mutate(v))}
      footer={
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Spinner />}
          Update password
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label="Current password" htmlFor="pw-current" required error={errors.current?.message}>
          <Input type="password" {...register('current')} {...fieldA11y('pw-current', errors.current)} autoComplete="current-password" />
        </FormField>
        <FormField label="New password" htmlFor="pw-next" required error={errors.next?.message}>
          <Input type="password" {...register('next')} {...fieldA11y('pw-next', errors.next)} autoComplete="new-password" />
        </FormField>
        <FormField label="Confirm new password" htmlFor="pw-confirm" required error={errors.confirm?.message}>
          <Input type="password" {...register('confirm')} {...fieldA11y('pw-confirm', errors.confirm)} autoComplete="new-password" />
        </FormField>
      </div>
    </SettingsCard>
  )
}

// ---------- Appearance ----------

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Laptop },
]

function AppearanceCard() {
  const { theme, setTheme } = useTheme()
  return (
    <SettingsCard title="Appearance" description="Saved on this device.">
      <Label className="mb-3 block">Theme</Label>
      <RadioGroup
        value={theme ?? 'system'}
        onValueChange={(v) => {
          setTheme(v)
          toast.success(`Theme set to ${v}`)
        }}
        className="grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-3"
      >
        {THEMES.map((t) => (
          <Label
            key={t.value}
            htmlFor={`theme-${t.value}`}
            className={cn(
              'flex cursor-pointer flex-col items-start gap-3 rounded-lg border p-4 font-normal hover:bg-muted/50',
              theme === t.value && 'border-primary ring-1 ring-primary',
            )}
          >
            <div className="flex w-full items-center justify-between">
              <t.icon className="size-5 text-muted-foreground" />
              <RadioGroupItem id={`theme-${t.value}`} value={t.value} />
            </div>
            <span className="font-medium">{t.label}</span>
          </Label>
        ))}
      </RadioGroup>
    </SettingsCard>
  )
}

// ---------- Admin settings ----------

function OrganizationCard({ settings }: { settings: AppSettings }) {
  const save = useSaveSettings('Organization details saved')
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<OrganizationValues>({ resolver: zodResolver(organizationSchema), defaultValues: settings })
  return (
    <SettingsCard
      title="Organization"
      description="Shown in the sidebar and on printed reports."
      onSubmit={handleSubmit((v) => save.mutate(v, { onSuccess: () => reset(v) }))}
      footer={<SaveButton pending={save.isPending} dirty={isDirty} />}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Agency name" htmlFor="o-agency" required error={errors.agencyName?.message}>
          <Input {...register('agencyName')} {...fieldA11y('o-agency', errors.agencyName)} />
        </FormField>
        <FormField label="Office name" htmlFor="o-office" required error={errors.officeName?.message}>
          <Input {...register('officeName')} {...fieldA11y('o-office', errors.officeName)} />
        </FormField>
        <FormField label="Address" htmlFor="o-address" error={errors.address?.message}>
          <Input {...register('address')} {...fieldA11y('o-address', errors.address)} />
        </FormField>
        <FormField label="Fiscal year" htmlFor="o-fy" required error={errors.fiscalYear?.message}>
          <Input type="number" {...register('fiscalYear', { valueAsNumber: true })} {...fieldA11y('o-fy', errors.fiscalYear)} />
        </FormField>
      </div>
    </SettingsCard>
  )
}

function InventoryCard({ settings }: { settings: AppSettings }) {
  const save = useSaveSettings('Inventory settings saved')
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<InventorySettingsValues>({ resolver: zodResolver(inventorySettingsSchema), defaultValues: settings })
  return (
    <SettingsCard
      title="Inventory"
      description="Defaults for new items and reference numbers."
      onSubmit={handleSubmit((v) => save.mutate(v, { onSuccess: () => reset(v) }))}
      footer={<SaveButton pending={save.isPending} dirty={isDirty} />}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Default reorder level" htmlFor="i-reorder" required error={errors.defaultReorderLevel?.message} hint="Pre-filled when adding a supply item">
          <Input type="number" min={0} {...register('defaultReorderLevel', { valueAsNumber: true })} {...fieldA11y('i-reorder', errors.defaultReorderLevel)} />
        </FormField>
        <div className="hidden sm:block" />
        <FormField label="Stock in prefix" htmlFor="i-in" required error={errors.prefixes?.stockIn?.message} hint="e.g. DR-2026-0001">
          <Input {...register('prefixes.stockIn')} {...fieldA11y('i-in', errors.prefixes?.stockIn)} className="font-mono uppercase" />
        </FormField>
        <FormField label="Stock out prefix" htmlFor="i-out" required error={errors.prefixes?.stockOut?.message} hint="e.g. RIS-2026-0001">
          <Input {...register('prefixes.stockOut')} {...fieldA11y('i-out', errors.prefixes?.stockOut)} className="font-mono uppercase" />
        </FormField>
        <FormField label="Equipment issue prefix" htmlFor="i-issue" required error={errors.prefixes?.issue?.message} hint="e.g. PAR-2026-0001">
          <Input {...register('prefixes.issue')} {...fieldA11y('i-issue', errors.prefixes?.issue)} className="font-mono uppercase" />
        </FormField>
      </div>
    </SettingsCard>
  )
}

function SignatoriesCard({ settings }: { settings: AppSettings }) {
  const save = useSaveSettings('Signatories saved')
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<SignatoriesValues>({ resolver: zodResolver(signatoriesSchema), defaultValues: settings.signatories })
  return (
    <SettingsCard
      title="Report signatories"
      description="Printed at the bottom of every report."
      onSubmit={handleSubmit((v) => save.mutate({ signatories: v }, { onSuccess: () => reset(v) }))}
      footer={<SaveButton pending={save.isPending} dirty={isDirty} />}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Prepared by" htmlFor="s-prep" error={errors.preparedBy?.message}>
          <Input {...register('preparedBy')} {...fieldA11y('s-prep', errors.preparedBy)} />
        </FormField>
        <FormField label="Position" htmlFor="s-prep-pos" error={errors.preparedByPosition?.message}>
          <Input {...register('preparedByPosition')} {...fieldA11y('s-prep-pos', errors.preparedByPosition)} />
        </FormField>
        <FormField label="Approved by" htmlFor="s-appr" error={errors.approvedBy?.message}>
          <Input {...register('approvedBy')} {...fieldA11y('s-appr', errors.approvedBy)} />
        </FormField>
        <FormField label="Position" htmlFor="s-appr-pos" error={errors.approvedByPosition?.message}>
          <Input {...register('approvedByPosition')} {...fieldA11y('s-appr-pos', errors.approvedByPosition)} />
        </FormField>
      </div>
    </SettingsCard>
  )
}

const NOTIFY = [
  { key: 'lowStock', label: 'Low and out-of-stock alerts', desc: 'When a supply reaches its reorder level' },
  { key: 'repair', label: 'Repair alerts', desc: 'When equipment is marked For Repair' },
] as const

function NotificationsCard({ settings }: { settings: AppSettings }) {
  const save = useSaveSettings('Notification preferences saved')
  return (
    <SettingsCard title="Notifications" description="What appears in the bell menu for everyone.">
      <div className="divide-y rounded-lg border">
        {NOTIFY.map((n) => (
          <div key={n.key} className="flex items-center justify-between gap-4 p-4">
            <div>
              <Label htmlFor={`n-${n.key}`} className="font-medium">
                {n.label}
              </Label>
              <p className="text-sm text-muted-foreground">{n.desc}</p>
            </div>
            <Switch
              id={`n-${n.key}`}
              checked={settings.notifications[n.key]}
              disabled={save.isPending}
              onCheckedChange={(v) => save.mutate({ notifications: { ...settings.notifications, [n.key]: v } })}
            />
          </div>
        ))}
      </div>
    </SettingsCard>
  )
}

function DataCard() {
  const qc = useQueryClient()
  const [confirm, setConfirm] = useState(false)
  const clear = useAppMutation(() => services.maintenance.clearInventory(), {
    success: 'Inventory data cleared',
    onSuccess: () => {
      setConfirm(false)
      qc.invalidateQueries()
    },
  })
  const exportJson = async () => {
    try {
      const json = await services.maintenance.exportData()
      downloadBlob(`inventory-data-${today()}.json`, new Blob([json], { type: 'application/json' }))
      toast.success('Data exported as JSON')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Export failed')
    }
  }
  return (
    <div className="grid gap-6">
      <Alert>
        <Database />
        <AlertTitle>Saved in Firebase</AlertTitle>
        <AlertDescription>
          Records are stored in Cloud Firestore and shared by every user who signs in. Sign-in accounts are managed by Firebase Authentication.
        </AlertDescription>
      </Alert>
      <SettingsCard title="Backup" description="Download every record (items, master data, transactions, users and settings; no passwords) as a JSON file.">
        <div>
          <Button variant="outline" onClick={exportJson}>
            <Download /> Export JSON
          </Button>
        </div>
      </SettingsCard>
      <SettingsCard title="Clear inventory data" description="Delete all items, employees, categories, suppliers and transactions. User accounts and settings are kept.">
        <div>
          <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setConfirm(true)}>
            <Trash2 /> Clear inventory data
          </Button>
        </div>
      </SettingsCard>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Clear all inventory data?"
        description="Every item, employee, category, supplier and transaction is deleted from Firestore for all users. This cannot be undone. Export a backup first if you may need them."
        confirmLabel="Clear data"
        pending={clear.isPending}
        onConfirm={() => clear.mutate()}
      />
    </div>
  )
}
