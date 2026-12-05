import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { useDebounced } from '../../lib/useDebounced';
import {
  Chip, DataTable, StatusPill, Pill, Select,
} from '../../ui';
import { PageHeader } from '../../components/Shell';
import { useRegions, regionOptions } from '../content/fields';

export const APPLICANT_TYPES = ['business', 'guide', 'agency', 'organizer'];
const STATUSES = ['submitted', 'in_review', 'needs_info', 'approved', 'rejected', 'withdrawn'];

/** C-17 list — chips from counts.byStatus, filters type / region / q. */
export default function ApplicationsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const type = params.get('type') || '';
  const region = params.get('region') || '';
  const [q, setQ] = useState('');
  const term = useDebounced(q.trim(), 350);
  const regions = useRegions();
  const set = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };
  const list = useInfiniteQuery({
    queryKey: ['applications', 'list', status, type, region, term],
    queryFn: ({ pageParam }) => api.get('/admin/applications', {
      status: status || undefined, type: type || undefined, region: region || undefined, q: term || undefined, limit: 50, cursor: pageParam || undefined,
    }),
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor,
  });
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) || [], [list.data]);
  const counts = list.data?.pages[0]?.counts?.byStatus || {};
  const allCount = Object.values(counts).reduce((s, n) => s + n, 0);

  const columns = [
    { id: 'code', header: t('applications.code'), accessorKey: 'code', cell: ({ row }) => <span className="inline-flex items-center gap-2 font-mono text-footnote font-semibold">{row.original.isNew && <span aria-label={t('applications.new')} className="h-2 w-2 rounded-full bg-status-danger" />}{row.original.code}</span> },
    { id: 'org', header: t('applications.org'), accessorFn: (r) => r.orgName || '', cell: ({ row }) => <div><p className="font-semibold">{row.original.orgName || '—'}</p><p className="text-caption1 text-label-secondary">{row.original.category || ''}</p></div> },
    { id: 'type', header: t('applications.type'), accessorKey: 'applicantType', cell: ({ getValue }) => <Pill tone="tint">{t(`applicantType.${getValue()}`)}</Pill> },
    { id: 'applicant', header: t('applications.applicant'), accessorFn: (r) => r.applicant?.name || '', cell: ({ row }) => <div><p>{row.original.applicant?.name || '—'}</p><p className="text-caption1 text-label-secondary">{row.original.applicant?.email}{row.original.applicant?.phone ? ` · ${row.original.applicant.phone}` : ''}</p></div> },
    { id: 'region', header: t('editor.region'), accessorFn: (r) => r.region?.name || '', cell: ({ getValue }) => getValue() || '—' },
    { id: 'status', header: t('table.status'), accessorKey: 'status', cell: ({ getValue }) => <StatusPill status={getValue()} /> },
    { id: 'submitted', header: t('applications.submittedAt'), accessorFn: (r) => r.submittedAt || '', cell: ({ getValue }) => <span className="tnum whitespace-nowrap text-footnote text-label-secondary">{getValue() ? f.dateTime(getValue()) : '—'}</span> },
  ];

  return (
    <>
      <PageHeader title={t('nav.applications')} subtitle={t('applications.subtitle')} />
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={t('table.status')}>
        <Chip selected={!status} onClick={() => set('status', '')} count={list.data ? allCount : undefined}>{t('common.all')}</Chip>
        {STATUSES.map((s) => <Chip key={s} selected={status === s} onClick={() => set('status', s)} count={list.data ? counts[s] ?? 0 : undefined}>{t(`status.${s}`)}</Chip>)}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select aria-label={t('applications.type')} className="w-48" value={type} onChange={(e) => set('type', e.target.value)} options={[{ value: '', label: t('applications.allTypes') }, ...APPLICANT_TYPES.map((v) => ({ value: v, label: t(`applicantType.${v}`) }))]} />
        <Select aria-label={t('editor.region')} className="w-60" value={region} onChange={(e) => set('region', e.target.value)} options={[{ value: '', label: t('analytics.allRegions') }, ...regionOptions(regions.data)]} />
        <label className="relative ml-auto w-72">
          <span className="sr-only">{t('common.search')}</span>
          <MagnifyingGlass size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-label-secondary" aria-hidden />
          <input type="search" className="field-input pl-9" placeholder={t('applications.searchPh')} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>
      <DataTable
        columns={columns}
        data={items}
        loading={list.isLoading}
        error={list.error && errorText(list.error, t)}
        onRetry={() => list.refetch()}
        onRowClick={(r) => navigate(`/applications/${r.id}`)}
        emptyTitle={t('applications.empty')}
        hasMore={list.hasNextPage}
        loadingMore={list.isFetchingNextPage}
        onLoadMore={() => list.fetchNextPage()}
      />
    </>
  );
}
