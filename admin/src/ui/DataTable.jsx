import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { flexRender, getCoreRowModel, getSortedRowModel, useReactTable } from '@tanstack/react-table';
import { CaretUp, CaretDown, Tray } from '@phosphor-icons/react';
import { cn } from '../lib/cn';
import { Skeleton, EmptyState } from './feedback';
import { Button } from './Button';

/**
 * Table: sticky header, hover, optional bulk selection, aria-sort on sortable columns,
 * empty / loading / error states, "load more" for cursor pagination.
 */
export function DataTable({
  columns, data, loading, error, onRetry, emptyTitle, emptyBody, emptyAction, onRowClick, selectable = false, selection, onSelectionChange,
  getRowId = (r) => r.id, hasMore, onLoadMore, loadingMore, footer, activeRowId,
}) {
  const { t } = useTranslation();
  const [sorting, setSorting] = useState([]);
  const allColumns = selectable ? [{
    id: '__select',
    enableSorting: false,
    header: ({ table }) => (
      <input type="checkbox" aria-label={t('table.selectAll')} className="h-4 w-4 accent-[var(--tint-fill)]" checked={table.getIsAllRowsSelected()} onChange={table.getToggleAllRowsSelectedHandler()} />
    ),
    cell: ({ row }) => (
      <input type="checkbox" aria-label={t('table.selectRow')} className="h-4 w-4 accent-[var(--tint-fill)]" checked={row.getIsSelected()} onChange={row.getToggleSelectedHandler()} onClick={(e) => e.stopPropagation()} />
    ),
    meta: { width: 40 },
  }, ...columns] : columns;

  const table = useReactTable({
    data: data || [],
    columns: allColumns,
    state: { sorting, ...(selectable && { rowSelection: selection || {} }) },
    onSortingChange: setSorting,
    enableRowSelection: selectable,
    onRowSelectionChange: onSelectionChange,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="card overflow-hidden">
      <div className="max-h-[calc(100vh-260px)] overflow-auto">
        <table className="w-full border-collapse text-left text-subhead">
          <thead className="sticky top-0 z-[1] bg-table-head shadow-[inset_0_-1px_0_var(--stroke)]">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => {
                  const sortable = h.column.getCanSort() && h.column.columnDef.enableSorting !== false;
                  const dir = h.column.getIsSorted();
                  return (
                    <th
                      key={h.id}
                      scope="col"
                      aria-sort={sortable ? (dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none') : undefined}
                      style={{ width: h.column.columnDef.meta?.width }}
                      className="h-10 whitespace-nowrap px-4 text-footnote font-normal text-label-secondary"
                    >
                      {sortable ? (
                        <button type="button" onClick={h.column.getToggleSortingHandler()} className="inline-flex items-center gap-1 hover:text-label-primary">
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {dir === 'asc' ? <CaretUp size={12} weight="bold" aria-hidden /> : dir === 'desc' ? <CaretDown size={12} weight="bold" aria-hidden /> : null}
                        </button>
                      ) : flexRender(h.column.columnDef.header, h.getContext())}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {loading && Array.from({ length: 6 }, (_, i) => (
              <tr key={`s${i}`} className="border-t border-stroke first:border-t-0">
                {allColumns.map((c, j) => <td key={c.id || c.accessorKey || j} className="px-4 py-3"><Skeleton className="h-4 w-full max-w-[160px]" /></td>)}
              </tr>
            ))}
            {!loading && table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter') onRowClick(row.original); } : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                aria-selected={activeRowId != null ? row.id === activeRowId : undefined}
                className={cn('h-14 border-t border-stroke transition-colors first:border-t-0', onRowClick && 'cursor-pointer hover:bg-fill-tertiary focus-visible:bg-fill-tertiary', (row.getIsSelected?.() || row.id === activeRowId) && 'bg-tint-bg hover:bg-tint-bg')}
              >
                {row.getVisibleCells().map((cell) => <td key={cell.id} className="px-4 py-2 align-middle">{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && error && (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <p className="text-subhead">{error}</p>
            {onRetry && <Button variant="gray" size="s" onClick={onRetry}>{t('common.retry')}</Button>}
          </div>
        )}
        {!loading && !error && !data?.length && <EmptyState icon={Tray} title={emptyTitle || t('table.empty')} body={emptyBody} action={emptyAction} />}
      </div>
      {(hasMore || footer) && (
        <div className="flex items-center justify-between gap-3 border-t border-stroke px-4 py-3">
          <div className="text-footnote text-label-secondary">{footer}</div>
          {hasMore && <Button variant="gray" size="s" loading={loadingMore} onClick={onLoadMore}>{t('common.loadMore')}</Button>}
        </div>
      )}
    </div>
  );
}
