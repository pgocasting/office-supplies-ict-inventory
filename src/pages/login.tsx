import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { FormField } from '@/components/common/form-field'
import { useAuth } from '@/hooks/use-auth'
import { DEFAULT_ADMIN } from '@/data'
import { fieldA11y } from '@/lib/form'
import { errorMessage } from '@/lib/util'
import { loginSchema, type LoginValues } from '@/lib/validations'

function PasswordInput({ id, ...props }: React.ComponentProps<typeof Input> & { id: string }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <Input id={id} type={show ? 'text' : 'password'} className="pr-10" {...props} />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff /> : <Eye />}
      </Button>
    </div>
  )
}

/** Sign-in only. Accounts are created by an Administrator in User Management. */
export default function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const [error, setError] = useState('')

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', remember: true },
  })

  const onSubmit = async (v: LoginValues) => {
    setError('')
    try {
      const u = await signIn(v.email, v.password, v.remember)
      toast.success(`Welcome, ${u.name.split(' ')[0]}`)
      if (u.username === DEFAULT_ADMIN.username && v.password === DEFAULT_ADMIN.password)
        toast.warning('You are using the default password', { description: 'Change it now in Settings → Profile.', duration: 10000 })
      navigate(from === '/login' ? '/' : from, { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <div className="w-full">
      <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1 text-sm text-muted-foreground">Use your work email or username.</p>

      <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 grid gap-4">
        {error && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <FormField label="Email or username" htmlFor="login-email" error={errors.email?.message}>
          <Input {...register('email')} {...fieldA11y('login-email', errors.email)} autoComplete="username" autoFocus />
        </FormField>
        <FormField label="Password" htmlFor="login-password" error={errors.password?.message}>
          <PasswordInput {...register('password')} {...fieldA11y('login-password', errors.password)} autoComplete="current-password" />
        </FormField>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Controller
              control={control}
              name="remember"
              render={({ field }) => <Checkbox id="remember" checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />}
            />
            <Label htmlFor="remember" className="font-normal">
              Keep me signed in
            </Label>
          </div>
          <Button
            type="button"
            variant="link"
            className="h-auto p-0 text-sm"
            onClick={() => toast.info('Ask your system administrator to reset your password.', { description: 'They can set a new one in User Management.' })}
          >
            Forgot password?
          </Button>
        </div>
        <Button type="submit" disabled={isSubmitting} className="mt-1">
          {isSubmitting && <Spinner />}
          Sign in
        </Button>
      </form>
    </div>
  )
}
