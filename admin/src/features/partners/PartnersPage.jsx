import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { MagnifyingGlass, LockSimple, IdentificationBadge, Prohibit, ArrowCounterClockwise, Eye } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { useDebounced } from '../../lib/useDebounced';
import {
  Button, Chip, DataTable, Dialog, Pill, Select, Textarea, useToast,
} from '../../ui';
import { PageHeader } from '../../components/Shell';
import { useRegions, regionOptions } from '../content/fields';
import { APPLICANT_TYPES } from '../applications/ApplicationsPage';

const STATUSES = ['approved', 'pending', 'suspended', 'rejected'];
const PARTNER_TONE = { approved: 'success', pending: 'warning', suspended: 'danger', rejected: 'neutral' };
const initials = (s) => (s || '?').replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function SuspendDialog({ partner, onClose }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const m = useMutation({
    mutationFn: () => api.post(`/admin/partners/${partner.id}/suspend`, { reason: reason.trim() }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['partners'] }); toast.show({ type: 'success', text: t('partners.suspended') }); onClose(); },
  });
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('partners.suspendTitle', { name: partner.name })}
      footer={<><Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button><Button variant="destructive" loading={m.isPending} disabled={reason.trim().length < 3} onClick={() => m.mutate()}>{t('partners.suspend')}</Button></>}
    >
      <div className="flex flex-col gap-4">
        {m.error && <p role="alert" className="rounded-sm bg-status-danger-bg px-3 py-2 text-subhead text-status-danger">{errorText(m.error, t)}</p>}
        <p className="text-subhead text-label-secondary">{t('partners.suspendBody')}</p>
        <Textarea label={t('partners.reason')} required rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
    </Dialog>
  );
}

/** C-10 · Hamkorlar — GET /admin/partners; suspend / unsuspend (applications:review). Contacts stay in the application. */
export default function PartnersPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const navigate = useNavigate();
  const { can } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [region, setRegion] = useState('');
  const [q, setQ] = useState('');
  const [suspending, setSuspending] = useState(null);
  const term = useDebounced(q.trim(), 350);
  const regions = useRegions();
  const list = useInfiniteQuery({
    queryKey: ['partners', status, type, region, term],
    queryFn: ({ pageParam }) => api.get('/admin/partners', {
      status: status || undefined, type: type || undefined, region: region || undefined, q: term || undefined, limit: 50, cursor: pageParam || undefined,
    }),
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor,
  });
  const apps = useQuery({ queryKey: ['applications', 'counts'], queryFn: () => api.get('/admin/applications', { limit: 1 }) });
  const unsuspend = useMutation({
    mutationFn: (p) => api.post(`/admin/partners/${p.id}/unsuspend`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['partners'] }); toast.show({ type: 'success', text: t('partners.unsuspended') }); },
    onError: (e) => toast.show({ type: 'error', text: errorText(e, t) }),
  });
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) || [], [list.data]);
  const counts = list.data?.pages[0]?.counts?.byStatus;
  const all = counts ? Object.values(counts).reduce((s, n) => s + n, 0) : undefined;
  const byApp = apps.data?.counts?.byStatus;
  const openApps = byApp ? (byApp.submitted || 0) + (byApp.in_review || 0) + (byApp.needs_info || 0) : null;
  const canReview = can('applications:review');

  const columns = [
    {
      id: 'name', header: t('partners.partner'), accessorKey: 'name',
      cell: ({ row: { original: p } }) => (
        <div className="flex items-center gap-3">
          <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tint-bg text-caption1 font-semibold text-tint-text">{initials(p.name)}</span>
          <div className="min-w-0"><p className="truncate font-semibold">{p.name}</p>{p.statusReason && <p className="truncate text-caption1 text-label-secondary">{p.statusReason}</p>}</div>
        </div>
      ),
    },
    { id: 'type', header: t('applications.type'), accessorKey: 'type', cell: ({ getValue }) => <Pill>{t(`applicantType.${getValue()}`)}</Pill> },
    { id: 'region', header: t('partners.region'), accessorFn: (r) => r.region?.name || '', cell: ({ getValue }) => getValue() || t('staff.scopeGlobal') },
    { id: 'offers', header: t('partners.offers'), accessorKey: 'offersCount', cell: ({ getValue }) => <span className="tnum">{getValue() ?? '—'}</span> },
    { id: 'status', header: t('table.status'), accessorKey: 'status', cell: ({ getValue }) => <Pill tone={PARTNER_TONE[getValue()] || 'neutral'} dot>{t(`partners.status.${getValue()}`)}</Pill> },
    { id: 'activity', header: t('partners.lastActivity'), accessorFn: (r) => r.lastActivityAt || '', cell: ({ getValue }) => <span className="tnum whitespace-nowrap">{getValue() ? f.relative(getValue()) : '—'}</span> },
    {
      id: 'actions', header: t('staff.actions'), enableSorting: false, meta: { width: 120 },
      cell: ({ row: { original: p } }) => (
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          {p.applicationId && <button type="button" aria-label={t('partners.openApplication')} title={t('partners.openApplication')} onClick={() => navigate(`/applications/${p.applicationId}`)} className="flex h-8 w-8 items-center justify-center rounded-full bg-fill-tertiary text-label-secondary hover:text-label-primary"><Eye size={16} aria-hidden /></button>}
          {canReview && p.status === 'approved' && <button type="button" aria-label={t('partners.suspend')} title={t('partners.suspend')} onClick={() => setSuspending(p)} className="flex h-8 w-8 items-center justify-center rounded-full bg-status-danger-bg text-status-danger"><Prohibit size={16} aria-hidden /></button>}
          {canReview && p.status === 'suspended' && <button type="button" aria-label={t('partners.unsuspend')} title={t('partners.unsuspend')} disabled={unsuspend.isPending} onClick={() => unsuspend.mutate(p)} className="flex h-8 w-8 items-center justify-center rounded-full bg-status-success-bg text-status-success"><ArrowCounterClockwise size={16} aria-hidden /></button>}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('partners.title')}
        subtitle={counts ? t('partners.subtitle', { count: counts.approved || 0, open: openApps ?? 0 }) : undefined}
        actions={<Button size="l" variant="gray" icon={IdentificationBadge} to="/applications">{t('nav.applications')}{openApps ? ` · ${openApps}` : ''}</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative w-64">
          <span className="sr-only">{t('common.search')}</span>
          <MagnifyingGlass size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-label-secondary" aria-hidden />
          <input type="search" className="search-input pl-9" placeholder={t('partners.searchPh')} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <Chip selected={!status} onClick={() => setStatus('')} count={all}>{t('common.all')}</Chip>
        {STATUSES.map((s) => <Chip key={s} selected={status === s} onClick={() => setStatus(status === s ? '' : s)} count={counts ? counts[s] || 0 : undefined}>{t(`partners.status.${s}`)}</Chip>)}
        <Select aria-label={t('applications.type')} className="ml-auto w-44" value={type} onChange={(e) => setType(e.target.value)} options={[{ value: '', label: t('applications.allTypes') }, ...APPLICANT_TYPES.map((v) => ({ value: v, label: t(`applicantType.${v}`) }))]} />
        <Select aria-label={t('partners.region')} className="w-56" value={region} onChange={(e) => setRegion(e.target.value)} options={[{ value: '', label: t('analytics.allRegions') }, ...regionOptions(regions.data)]} />
      </div>
      <DataTable
        columns={columns}
        data={items}
        loading={list.isLoading}
        error={list.error && errorText(list.error, t)}
        onRetry={() => list.refetch()}
        onRowClick={(p) => p.applicationId && navigate(`/applications/${p.applicationId}`)}
        emptyTitle={t('partners.empty')}
        emptyBody={t('partners.emptyBody')}
        hasMore={list.hasNextPage}
        loadingMore={list.isFetchingNextPage}
        onLoadMore={() => list.fetchNextPage()}
      />
      <p className="mt-4 flex items-center gap-2 text-footnote text-label-secondary"><LockSimple size={16} aria-hidden />{t('partners.piiNote')}</p>
      {suspending && <SuspendDialog partner={suspending} onClose={() => setSuspending(null)} />}
    </>
  );
}
