import { useMemo, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat, todayTashkent, addDays } from '../../lib/format';
import {
  DataTable, Input, Select, Pill, Dialog,
} from '../../ui';
import { PageHeader } from '../../components/Shell';

const ENTITY_TYPES = ['location', 'festival', 'quest', 'checkpoint', 'experience', 'nature_trip', 'qr_token', 'media', 'application', 'partner', 'staff'];

/** C-15 — append-only audit log (super_admin). */
export default function AuditPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const [from, setFrom] = useState(addDays(todayTashkent(), -6));
  const [to, setTo] = useState(todayTashkent());
  const [entityType, setEntityType] = useState('');
  const [open, setOpen] = useState(null);
  const list = useInfiniteQuery({
    queryKey: ['audit', from, to, entityType],
    queryFn: ({ pageParam }) => api.get('/admin/audit-logs', {
      from: from ? new Date(`${from}T00:00:00+05:00`).toISOString() : undefined,
      to: to ? new Date(`${addDays(to, 1)}T00:00:00+05:00`).toISOString() : undefined,
      entityType: entityType || undefined,
      limit: 50,
      cursor: pageParam || undefined,
    }),
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor,
  });
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) || [], [list.data]);
  const columns = [
    { id: 'at', header: t('audit.at'), accessorKey: 'createdAt', cell: ({ getValue }) => <span className="tnum whitespace-nowrap text-footnote">{f.dateTime(getValue())}</span> },
    { id: 'action', header: t('audit.action'), accessorKey: 'action', cell: ({ getValue }) => <Pill tone="tint">{t(`audit.actions.${getValue()}`, { defaultValue: getValue() })}</Pill> },
    { id: 'entity', header: t('audit.entity'), accessorKey: 'entityType', cell: ({ row }) => <div><p>{t(`audit.entities.${row.original.entityType}`, { defaultValue: row.original.entityType })}</p><p className="font-mono text-caption2 text-label-tertiary">{row.original.entityId?.slice(0, 8)}</p></div> },
    { id: 'actor', header: t('audit.actor'), accessorFn: (r) => (r.actorRoles || []).join(', '), cell: ({ row }) => <div><p className="text-footnote">{(row.original.actorRoles || []).map((r) => t(`role.${r}`, { defaultValue: r })).join(', ') || '—'}</p><p className="font-mono text-caption2 text-label-tertiary">{row.original.actorId?.slice(0, 8)}</p></div> },
    { id: 'ip', header: 'IP', accessorKey: 'ip', cell: ({ getValue }) => <span className="font-mono text-caption1 text-label-secondary">{String(getValue() || '').replace('::ffff:', '')}</span> },
  ];
  return (
    <>
      <PageHeader title={t('nav.audit')} subtitle={t('audit.subtitle')} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Input type="date" label={t('audit.from')} value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="w-44" />
        <Input type="date" label={t('audit.to')} value={to} min={from} onChange={(e) => setTo(e.target.value)} className="w-44" />
        <Select label={t('audit.entity')} className="w-56" value={entityType} onChange={(e) => setEntityType(e.target.value)} options={[{ value: '', label: t('common.all') }, ...ENTITY_TYPES.map((v) => ({ value: v, label: t(`audit.entities.${v}`, { defaultValue: v }) }))]} />
      </div>
      <DataTable
        columns={columns}
        data={items}
        loading={list.isLoading}
        error={list.error && errorText(list.error, t)}
        onRetry={() => list.refetch()}
        onRowClick={setOpen}
        hasMore={list.hasNextPage}
        loadingMore={list.isFetchingNextPage}
        onLoadMore={() => list.fetchNextPage()}
        footer={list.data ? t('table.shown', { shown: items.length, total: list.data.pages[0].total }) : null}
      />
      <Dialog open={Boolean(open)} onClose={() => setOpen(null)} size="l" title={open ? `${t(`audit.actions.${open.action}`, { defaultValue: open.action })} · ${f.dateTime(open.createdAt)}` : ''}>
        {open && (
          <div className="grid grid-cols-2 gap-4">
            {['before', 'after'].map((k) => (
              <div key={k}>
                <p className="field-label">{t(`audit.${k}`)}</p>
                <pre className="max-h-[50vh] overflow-auto rounded-md bg-bg-secondary p-3 text-caption1">{open[k] ? JSON.stringify(open[k], null, 2) : '—'}</pre>
              </div>
            ))}
          </div>
        )}
      </Dialog>
    </>
  );
}
