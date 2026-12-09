import { useCallback, useMemo, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { services } from '@/services'
import { qk } from '@/hooks/use-data'
import { AuthContext, type AuthState } from '@/lib/auth-context'
import { can } from '@/lib/permissions'

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const me = useQuery({ queryKey: qk.me, queryFn: services.auth.currentUser, staleTime: Infinity })
  const user = me.data ?? null

  const signIn = useCallback(
    async (email: string, password: string, remember?: boolean) => {
      const u = await services.auth.signIn(email, password, remember)
      qc.setQueryData(qk.me, u)
      return u
    },
    [qc],
  )

  const signOut = useCallback(async () => {
    await services.auth.signOut()
    qc.setQueryData(qk.me, null)
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' })
  }, [qc])

  const value = useMemo<AuthState>(
    () => ({
      user,
      isLoading: me.isLoading,
      can: (p) => can(user?.role, p),
      signIn,
      signOut,
    }),
    [user, me.isLoading, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
