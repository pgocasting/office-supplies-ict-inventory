import {
  columnVisibilityFeature,
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  metaHelper,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  type ColumnDef,
  type RowData,
} from '@tanstack/react-table'

/** Per-column settings read by DataTable. */
export interface ColMeta {
  /** Classes for body cells (e.g. 'text-right tabular-nums'). */
  className?: string
  /** Classes for the header cell. */
  headClassName?: string
  /** Name shown in the Columns menu (needed when the header isn't plain text). */
  label?: string
}

// TanStack Table v9: features (and their row models) are registered once, at module scope.
export const tableFeats = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, basic: sortFn_basic },
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  columnVisibilityFeature,
  columnMeta: metaHelper<ColMeta>(),
})

export type TableFeats = typeof tableFeats

export const columnHelper = <T extends RowData>() => createColumnHelper<TableFeats, T>()

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Columns<T extends RowData> = ColumnDef<TableFeats, T, any>[]
