import { useMemo } from 'react'
import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { services } from '@/services'
import { errorMessage } from '@/lib/util'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: false, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
})

export const qk = {
  categories: ['categories'],
  suppliers: ['suppliers'],
  employees: ['employees'],
  supplies: ['supplies'],
  equipment: ['equipment'],
  transactions: ['transactions'],
  users: ['users'],
  settings: ['settings'],
  notifications: ['notifications'],
  me: ['auth', 'me'],
} as const

export const useCategories = () => useQuery({ queryKey: qk.categories, queryFn: services.categories.list })
export const useSuppliers = () => useQuery({ queryKey: qk.suppliers, queryFn: services.suppliers.list })
export const useEmployees = () => useQuery({ queryKey: qk.employees, queryFn: services.employees.list })
export const useSupplies = () => useQuery({ queryKey: qk.supplies, queryFn: services.supplies.list })
export const useEquipment = () => useQuery({ queryKey: qk.equipment, queryFn: services.equipment.list })
export const useTransactions = () => useQuery({ queryKey: qk.transactions, queryFn: services.transactions.list })
export const useUsers = () => useQuery({ queryKey: qk.users, queryFn: services.users.list })
export const useSettings = () => useQuery({ queryKey: qk.settings, queryFn: services.settings.get })
export const useNotifications = () => useQuery({ queryKey: qk.notifications, queryFn: services.notifications.list })

/** id → record maps for showing names in tables. */
export function useLookups() {
  const categories = useCategories()
  const suppliers = useSuppliers()
  const employees = useEmployees()
  return useMemo(
    () => ({
      category: new Map((categories.data ?? []).map((c) => [c.id, c])),
      supplier: new Map((suppliers.data ?? []).map((s) => [s.id, s])),
      employee: new Map((employees.data ?? []).map((e) => [e.id, e])),
      categories: categories.data ?? [],
      suppliers: suppliers.data ?? [],
      employees: employees.data ?? [],
      isLoading: categories.isLoading || suppliers.isLoading || employees.isLoading,
    }),
    [categories.data, suppliers.data, employees.data, categories.isLoading, suppliers.isLoading, employees.isLoading],
  )
}

/**
 * A write to the data layer: shows a success toast, or an error toast with
 * the service's message, then refreshes every list (records are related:
 * a stock-out changes supplies, transactions and notifications at once).
 */
export function useAppMutation<TVars, TData = unknown>(
  fn: (vars: TVars) => Promise<TData>,
  opts: {
    success?: string | ((data: TData, vars: TVars) => string)
    description?: string | ((data: TData, vars: TVars) => string)
    onSuccess?: (data: TData, vars: TVars) => void
    silent?: boolean
  } = {},
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async (data, vars) => {
      await qc.invalidateQueries()
      if (!opts.silent && opts.success) {
        const msg = typeof opts.success === 'function' ? opts.success(data, vars) : opts.success
        const description = typeof opts.description === 'function' ? opts.description(data, vars) : opts.description
        toast.success(msg, description ? { description } : undefined)
      }
      opts.onSuccess?.(data, vars)
    },
    onError: (e) => {
      toast.error(errorMessage(e))
    },
  })
}
