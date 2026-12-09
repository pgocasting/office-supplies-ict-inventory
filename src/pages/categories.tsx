import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MoreHorizontal, Pencil, Plus, Tags, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { SearchInput } from '@/components/common/filters'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState } from '@/components/common/states'
import { DataTable } from '@/components/data-table'
import { CategoryFormDialog } from '@/components/forms/master-data-dialogs'
import { useAuth } from '@/hooks/use-auth'
import { useAppMutation, useCategories, useEquipment, useSupplies } from '@/hooks/use-data'
import { services } from '@/services'
import { columnHelper, type Columns } from '@/lib/table'
import { matches } from '@/lib/util'
import type { Category, CategoryType } from '@/types'

export default function CategoriesPage() {
  const [params, setParams] = useSearchParams()
  const { can } = useAuth()
  const categories = useCategories()
  const supplies = useSupplies()
  const equipment = useEquipment()

  const q = params.get('q') ?? ''
  const type = (params.get('type') ?? '') as CategoryType | ''
  const setParam = (k: string, v: string) =>
    setParams(
      (p) => {
        if (v) p.set(k, v)
        else p.delete(k)
        return p
      },
      { replace: true },
    )

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)
  const remove = useAppMutation((c: Category) => services.categories.remove(c.id), {
    success: (_d, c) => `${c.name} deleted`,
    onSuccess: () => setDeleting(null),
  })

  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of supplies.data ?? []) m.set(s.categoryId, (m.get(s.categoryId) ?? 0) + 1)
    for (const e of equipment.data ?? []) m.set(e.categoryId, (m.get(e.categoryId) ?? 0) + 1)
    return m
  }, [supplies.data, equipment.data])

  const all = useMemo(() => categories.data ?? [], [categories.data])
  const rows = useMemo(() => all.filter((c) => matches(q, c.code, c.name, c.description) && (!type || c.type === type)), [all, q, type])

  const openEdit = (c: Category | null) => {
    setEditing(c)
    setFormOpen(true)
  }

  const columns = useMemo<Columns<Category>>(() => {
    const col = columnHelper<Category>()
    return [
      col.accessor('code', { header: 'Code', sortFn: 'alphanumeric', meta: { className: 'font-mono text-xs' } }),
      col.accessor('name', { header: 'Name', sortFn: 'text', enableHiding: false, meta: { className: 'font-medium' } }),
      col.accessor('type', {
        header: 'Type',
        sortFn: 'text',
        cell: ({ getValue }) => <Badge variant={getValue() === 'Supply' ? 'secondary' : 'outline'}>{getValue()}</Badge>,
      }),
      col.accessor('description', { header: 'Description', enableSorting: false, meta: { className: 'text-muted-foreground' } }),
      col.accessor((c) => counts.get(c.id) ?? 0, {
        id: 'items',
        header: 'Items',
        sortFn: 'basic',
        sortDescFirst: true,
        meta: { className: 'text-right tabular-nums', headClassName: 'text-right' },
      }),
      col.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        meta: { className: 'w-12 text-right' },
        cell: ({ row }) =>
          can('masterdata.write') ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.original.name}`}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => openEdit(row.original)}>
                  <Pencil /> Edit
                </DropdownMenuItem>
                {can('masterdata.delete') && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(row.original)}>
                      <Trash2 /> Delete
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null,
      }),
    ]
  }, [counts, can])

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Categories"
        description="Group supplies and equipment for filtering and reports"
        actions={
          can('masterdata.write') && (
            <Button onClick={() => openEdit(null)}>
              <Plus /> Add category
            </Button>
          )
        }
      />
      <Card className="gap-0 overflow-hidden py-0">
        <DataTable
          columns={columns}
          data={rows}
          getRowId={(c) => c.id}
          initialSort={[{ id: 'type', desc: true }]}
          storageKey="categories"
          itemLabel="categories"
          isLoading={categories.isLoading}
          error={categories.error}
          onRetry={() => categories.refetch()}
          toolbar={
            <>
              <SearchInput value={q} onChange={(v) => setParam('q', v)} placeholder="Search categories…" />
              <ToggleGroup
                type="single"
                variant="outline"
                value={type || 'all'}
                onValueChange={(v) => v && setParam('type', v === 'all' ? '' : v)}
                aria-label="Category type"
              >
                <ToggleGroupItem value="all" className="px-3">
                  All
                </ToggleGroupItem>
                <ToggleGroupItem value="Supply" className="px-3">
                  Supplies
                </ToggleGroupItem>
                <ToggleGroupItem value="Equipment" className="px-3">
                  Equipment
                </ToggleGroupItem>
              </ToggleGroup>
            </>
          }
          empty={<EmptyState icon={Tags} title={q || type ? 'No categories match' : 'No categories yet'} />}
        />
      </Card>
      <CategoryFormDialog open={formOpen} onOpenChange={setFormOpen} category={editing} defaultType={type || 'Supply'} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? 'category'}?`}
        description={
          deleting && counts.get(deleting.id)
            ? `${counts.get(deleting.id)} item(s) use this category, so it can't be deleted until they are moved.`
            : 'This category is not used by any item.'
        }
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  )
}
