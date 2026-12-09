import { createContext } from 'react'
import type { AppUser } from '@/types'
import type { Permission } from './permissions'

export interface AuthState {
  user: AppUser | null
  isLoading: boolean
  can: (p: Permission) => boolean
  signIn: (email: string, password: string, remember?: boolean) => Promise<AppUser>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)
