import { useMemo, useState, type ReactNode } from 'react'
import {
  useTable,
  type ColumnVisibilityState,
  type PaginationState,
  type RowData,
  type SortingState,
} from '@tanstack/react-table'
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
  Columns3,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ErrorState, TableSkeleton } from '@/components/common/states'
import { usePersistentState } from '@/hooks/use-persistent-state'
import { cn } from '@/lib/utils'
import { tableFeats, type Columns } from '@/lib/table'

const PAGE_SIZES = [10, 25, 50, 100]

/**
 * Sortable, paginated table with a Columns (visibility) menu,
 * on TanStack Table v9 + shadcn Table.
 *
 * Search and filters are applied by the page before `data` comes in.
 * Give each DataTable that shares a spot with another one its own `key`,
 * or the sort/page state carries over.
 */
export function DataTable<T extends RowData>({
  columns,
  data,
  getRowId,
  initialSort = [],
  initialHidden = {},
  storageKey,
  toolbar,
  footer,
  itemLabel = 'items',
  pageSize = 10,
  isLoading,
  error,
  onRetry,
  empty,
  hidePagination,
  onRowClick,
}: {
  columns: Columns<T>
  data: T[]
  getRowId: (row: T) => string
  initialSort?: SortingState
  /** Columns hidden until the user turns them on. */
  initialHidden?: ColumnVisibilityState
  /** Remember the visible columns under this key. */
  storageKey?: string
  /** Search box and filters, shown left of the Columns menu. */
  toolbar?: ReactNode
  footer?: ReactNode
  itemLabel?: string
  pageSize?: number
  isLoading?: boolean
  error?: unknown
  onRetry?: () => void
  /** Shown when there are no rows. */
  empty?: ReactNode
  hidePagination?: boolean
  onRowClick?: (row: T) => void
}) {
  const [sorting, setSorting] = useState<SortingState>(initialSort)
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize })
  const [columnVisibility, setColumnVisibility] = usePersistentState<ColumnVisibilityState>(
    storageKey ? `inv.cols.${storageKey}` : null,
    initialHidden,
  )

  // Rows cache their accessor values. Accessors often read lookups (category names,
  // employee names) that load after the rows, so rebuild the rows when the columns change.
  const rows = useMemo(() => {
    void columns // a new columns array means the lookups changed
    return data.slice()
  }, [data, columns])

  const table = useTable({
    features: tableFeats,
    columns,
    data: rows,
    getRowId,
    state: { sorting, pagination, columnVisibility },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    onColumnVisibilityChange: setColumnVisibility,
    autoResetPageIndex: true,
  })

  const total = table.getRowCount()
  const { pageIndex, pageSize: size } = table.state.pagination
  const from = total === 0 ? 0 : pageIndex * size + 1
  const to = Math.min(total, (pageIndex + 1) * size)
  const pageCount = Math.max(table.getPageCount(), 1)
  const hideable = table.getAllLeafColumns().filter((c) => c.getCanHide())
  const visibleCount = table.getVisibleLeafColumns().length

  return (
    <div className="min-w-0">
      <div className="flex flex-col gap-2 border-b px-3 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:px-4">
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">{toolbar}</div>
        {hideable.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-9 self-end text-muted-foreground sm:self-auto">
                <Columns3 /> Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel>Show columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {hideable.map((c) => {
                const def = c.columnDef
                const name = def.meta?.label ?? (typeof def.header === 'string' ? def.header : c.id)
                return (
                  <DropdownMenuCheckboxItem
                    key={c.id}
                    checked={c.getIsVisible()}
                    onCheckedChange={(v) => c.toggleVisibility(!!v)}
                    onSelect={(e) => e.preventDefault()}
                  >
                    {name}
                  </DropdownMenuCheckboxItem>
                )
              })}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setColumnVisibility(initialHidden)}>Reset to default</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : isLoading ? (
        <TableSkeleton cols={Math.min(visibleCount, 7)} />
      ) : (
        <>
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id} className="bg-muted/30 hover:bg-muted/30">
                  {group.headers.map((header) => {
                    const meta = header.column.columnDef.meta
                    const sortable = header.column.getCanSort()
                    const dir = header.column.getIsSorted()
                    const right = meta?.headClassName?.includes('text-right')
                    return (
                      <TableHead
                        key={header.id}
                        className={cn('h-9 text-xs font-medium text-muted-foreground first:pl-4 last:pr-4 sm:first:pl-5 sm:last:pr-5', meta?.headClassName)}
                        aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}
                      >
                        {header.isPlaceholder ? null : sortable ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className={cn(
                              '-mx-1.5 inline-flex items-center gap-1 rounded px-1.5 py-1 hover:bg-muted hover:text-foreground',
                              right && 'flex-row-reverse',
                              dir && 'text-foreground',
                            )}
                          >
                            <table.FlexRender header={header} />
                            {dir === 'asc' ? (
                              <ArrowUp className="size-3.5" />
                            ) : dir === 'desc' ? (
                              <ArrowDown className="size-3.5" />
                            ) : (
                              <ChevronsUpDown className="size-3.5 opacity-40" />
                            )}
                          </button>
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                      </TableHead>
                    )
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className={cn('hover:bg-muted/30', onRowClick && 'cursor-pointer')}
                  onClick={onRowClick ? (e) => {
                    // ignore clicks on buttons/menus inside the row
                    if ((e.target as HTMLElement).closest('button,a,[role=menuitem],input')) return
                    onRowClick(row.original)
                  } : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className={cn('py-2.5 first:pl-4 last:pr-4 sm:first:pl-5 sm:last:pr-5', cell.column.columnDef.meta?.className)}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
            {footer && total > 0 && <TableFooter>{footer}</TableFooter>}
          </Table>
          {total === 0 && empty}
        </>
      )}

      {!hidePagination && !error && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2.5 text-[13px] sm:px-5">
          <p className="text-muted-foreground tabular-nums">
            {isLoading ? 'Loading…' : `${from}–${to} of ${total} ${itemLabel}`}
          </p>
          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-muted-foreground">Rows per page</span>
              <Select value={String(size)} onValueChange={(v) => table.setPageSize(Number(v))}>
                <SelectTrigger size="sm" className="w-18" aria-label="Rows per page">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  {PAGE_SIZES.map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <span className="text-muted-foreground tabular-nums">
              Page {pageIndex + 1} of {pageCount}
            </span>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon-sm" onClick={() => table.firstPage()} disabled={!table.getCanPreviousPage()} aria-label="First page">
                <ChevronsLeft />
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Previous page">
                <ChevronLeft />
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Next page">
                <ChevronRight />
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => table.lastPage()} disabled={!table.getCanNextPage()} aria-label="Last page">
                <ChevronsRight />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
