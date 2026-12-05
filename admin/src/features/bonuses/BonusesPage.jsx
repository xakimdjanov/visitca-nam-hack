import { useMemo, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, PencilSimple, Info } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useFormat, toLocalInput, fromLocalInput } from '../../lib/format';
import {
  Button, Chip, DataTable, Dialog, Input, Select, Skeleton, StatusPill, Textarea, useToast,
} from '../../ui';
import { PageHeader } from '../../components/Shell';
import { Sparkline } from '../../components/analytics';

const STATUSES = ['draft', 'review', 'published', 'archived'];
const LANGS = ['uz', 'ru', 'en'];
const i18nOut = (v) => Object.fromEntries(LANGS.map((l) => [l, (v?.[l] || '').trim()]).filter(([, s]) => s));

function StatCard({ label, value, series, foot, loading }) {
  const f = useFormat();
  if (loading) return <div className="card p-5"><Skeleton className="h-4 w-28" /><Skeleton className="mt-3 h-10 w-20" /><Skeleton className="mt-3 h-7 w-full" /></div>;
  return (
    <div className="card p-5">
      <p className="text-footnote text-label-secondary">{label}</p>
      <p className="tnum mt-2 text-numeric-xl">{value == null ? '—' : f.number(value)}</p>
      <Sparkline data={series} />
      <p className="mt-2 text-caption1 text-label-secondary">{foot}</p>
    </div>
  );
}

/** Create / edit a reward; workflow buttons follow the content flow (draft -> review -> published -> archived). */
function RewardDialog({ id, onClose, partnerOptions, myPartnerId }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const { can } = useAuth();
  const isNew = !id;
  const detail = useQuery({ queryKey: ['rewards', id], queryFn: () => api.get(`/admin/rewards/${id}`), enabled: !isNew });
  const r = detail.data;
  const [v, setV] = useState(null);
  const form = v || (isNew
    ? { name: {}, terms: {}, partnerId: myPartnerId || '', pointsCost: '', stock: '', validFrom: '', expiresAt: '' }
    : r && { name: r.name || {}, terms: r.terms || {}, partnerId: r.partnerId, pointsCost: String(r.pointsCost ?? ''), stock: r.stock == null ? '' : String(r.stock), validFrom: toLocalInput(r.validFrom), expiresAt: toLocalInput(r.expiresAt) });
  const set = (k) => (e) => setV({ ...form, [k]: e.target.value });
  const setL = (k, l) => (e) => setV({ ...form, [k]: { ...form[k], [l]: e.target.value } });
  const done = (key) => { qc.invalidateQueries({ queryKey: ['rewards'] }); toast.show({ type: 'success', text: t(key) }); onClose(); };

  const save = useMutation({
    mutationFn: async (then) => {
      const body = {
        partnerId: form.partnerId, name: i18nOut(form.name), terms: i18nOut(form.terms), pointsCost: Number(form.pointsCost),
        stock: form.stock === '' ? null : Number(form.stock), validFrom: form.validFrom ? fromLocalInput(form.validFrom) : null, expiresAt: form.expiresAt ? fromLocalInput(form.expiresAt) : null,
      };
      const saved = isNew ? await api.post('/admin/rewards', body) : await api.patch(`/admin/rewards/${id}`, body);
      if (then) await api.post(`/admin/rewards/${saved.id || id}/${then}`);
      return then;
    },
    onSuccess: (then) => done(then ? `bonuses.done.${then}` : 'staff.saved'),
  });
  const act = useMutation({ mutationFn: (a) => api.post(`/admin/rewards/${id}/${a}`), onSuccess: (_, a) => done(`bonuses.done.${a}`) });
  const err = save.error || act.error;
  const valid = form && (form.name?.uz || '').trim().length >= 2 && form.partnerId && Number(form.pointsCost) >= 1;
  const status = r?.status || 'draft';
  const canPublish = can('rewards:publish');

  return (
    <Dialog
      open
      onClose={onClose}
      size="l"
      title={isNew ? t('bonuses.new') : t('bonuses.edit')}
      footer={form && (
        <>
          {!isNew && status !== 'archived' && <Button variant="destructive-tinted" className="mr-auto" loading={act.isPending && act.variables === 'archive'} onClick={() => act.mutate('archive')}>{t('bonuses.archive')}</Button>}
          <Button variant="outline" disabled={!valid} loading={save.isPending && !save.variables} onClick={() => save.mutate(null)}>{t('bonuses.saveDraft')}</Button>
          {canPublish
            ? <Button disabled={!valid} loading={save.isPending && save.variables === 'publish'} onClick={() => save.mutate('publish')}>{t('bonuses.publish')}</Button>
            : status === 'draft' && <Button disabled={!valid} loading={save.isPending && save.variables === 'submit'} onClick={() => save.mutate('submit')}>{t('bonuses.submit')}</Button>}
        </>
      )}
    >
      {!form ? <Skeleton className="h-64" /> : (
        <div className="flex flex-col gap-4">
          {err && <p role="alert" className="rounded-sm bg-status-danger-bg px-3 py-2 text-subhead text-status-danger">{errorText(err, t)}</p>}
          {!isNew && <div className="flex items-center gap-2 text-footnote text-label-secondary"><StatusPill status={status} />{r?.rejectionReason && <span className="text-status-danger">{r.rejectionReason}</span>}</div>}
          <div className="grid grid-cols-3 gap-3">
            {LANGS.map((l) => <Input key={l} label={`${t('bonuses.name')} · ${l.toUpperCase()}`} required={l === 'uz'} value={form.name?.[l] || ''} onChange={setL('name', l)} />)}
          </div>
          <Select label={t('bonuses.partner')} required placeholder={t('common.choose')} disabled={Boolean(myPartnerId)} value={form.partnerId} onChange={set('partnerId')} options={partnerOptions} />
          <div className="grid grid-cols-2 gap-3">
            <Input label={t('bonuses.points')} required type="number" min={1} value={form.pointsCost} onChange={set('pointsCost')} />
            <Input label={t('bonuses.stock')} type="number" min={0} value={form.stock} onChange={set('stock')} hint={t('bonuses.stockHint')} />
            <Input label={t('bonuses.validFrom')} type="datetime-local" value={form.validFrom} onChange={set('validFrom')} />
            <Input label={t('bonuses.expiresAt')} type="datetime-local" value={form.expiresAt} onChange={set('expiresAt')} />
          </div>
          {LANGS.map((l) => <Textarea key={l} label={`${t('bonuses.terms')} · ${l.toUpperCase()}`} rows={2} value={form.terms?.[l] || ''} onChange={setL('terms', l)} />)}
        </div>
      )}
    </Dialog>
  );
}

/** C-11 · Bonuslar — /admin/rewards (+ /stats). Points -> partner service; reserved codes live 15 minutes. */
export default function BonusesPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const { can, hasRole, scopeOf } = useAuth();
  const [status, setStatus] = useState('');
  const [edit, setEdit] = useState(null); // null | 'new' | id
  const myPartnerId = hasRole('partner') && !can('rewards:publish') ? scopeOf('partner') : null;
  const stats = useQuery({ queryKey: ['rewards', 'stats'], queryFn: () => api.get('/admin/rewards/stats') });
  const list = useInfiniteQuery({
    queryKey: ['rewards', 'list', status],
    queryFn: ({ pageParam }) => api.get('/admin/rewards', { status: status || undefined, limit: 50, cursor: pageParam || undefined }),
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor,
  });
  const partners = useQuery({ queryKey: ['partners', 'options'], queryFn: () => api.get('/admin/partners', { status: 'approved', limit: 100 }), enabled: can('applications:read') });
  const partnerOptions = useMemo(() => {
    const opts = (partners.data?.items || []).map((p) => ({ value: p.id, label: p.name }));
    if (myPartnerId && !opts.some((o) => o.value === myPartnerId)) opts.push({ value: myPartnerId, label: t('bonuses.myPartner') });
    return opts;
  }, [partners.data, myPartnerId, t]);
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) || [], [list.data]);
  const counts = list.data?.pages[0]?.counts?.byStatus;
  const all = counts ? Object.values(counts).reduce((s, n) => s + n, 0) : undefined;
  const canWrite = can('rewards:write');
  const s = stats.data;

  const columns = [
    { id: 'name', header: t('bonuses.offer'), accessorKey: 'name', cell: ({ row: { original: r } }) => <div className="min-w-0"><p className="truncate font-semibold">{r.name}</p><p className="truncate text-caption1 text-label-secondary">{r.partner?.name || '—'}</p></div> },
    { id: 'points', header: t('bonuses.points'), accessorKey: 'pointsCost', cell: ({ getValue }) => <span className="tnum font-semibold">{f.number(getValue())}</span> },
    {
      id: 'stock', header: t('bonuses.stock'), accessorFn: (r) => r.usedCount + r.reservedCount, enableSorting: false,
      cell: ({ row: { original: r } }) => {
        const taken = r.usedCount + r.reservedCount;
        if (r.stock == null) return <span className="tnum text-footnote">{taken} / ∞</span>;
        const pct = r.stock ? Math.min(100, Math.round((taken / r.stock) * 100)) : 100;
        return (
          <div className="w-24">
            <p className="tnum text-caption1 text-label-secondary">{taken} / {r.stock}</p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-fill-tertiary" role="progressbar" aria-valuemin={0} aria-valuemax={r.stock} aria-valuenow={taken}>
              <div className={`h-full rounded-full ${pct >= 90 ? 'bg-module-passport' : 'bg-tint-fill'}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      },
    },
    { id: 'expires', header: t('bonuses.expiresAt'), accessorFn: (r) => r.expiresAt || '', cell: ({ getValue }) => <span className="whitespace-nowrap">{getValue() ? t('bonuses.until', { date: f.date(getValue()) }) : t('bonuses.noExpiry')}</span> },
    { id: 'region', header: t('bonuses.place'), accessorFn: (r) => r.region?.name || '', cell: ({ getValue }) => getValue() || t('staff.scopeGlobal') },
    { id: 'status', header: t('table.status'), accessorKey: 'status', cell: ({ getValue }) => <StatusPill status={getValue()} /> },
    { id: 'actions', header: t('staff.actions'), enableSorting: false, meta: { width: 72 }, cell: ({ row }) => canWrite && <button type="button" aria-label={t('bonuses.edit')} onClick={(e) => { e.stopPropagation(); setEdit(row.original.id); }} className="flex h-8 w-8 items-center justify-center rounded-full bg-fill-tertiary text-label-secondary hover:text-label-primary"><PencilSimple size={16} aria-hidden /></button> },
  ];

  return (
    <>
      <PageHeader
        title={t('pending.bonuses.title')}
        subtitle={counts ? t('bonuses.subtitle', { count: counts.published || 0 }) : t('pending.bonuses.subtitle')}
        actions={canWrite && <Button size="l" icon={Plus} onClick={() => setEdit('new')}>{t('bonuses.new')}</Button>}
      />
      <div className="mb-5 grid grid-cols-3 gap-4">
        <StatCard loading={stats.isLoading} label={t('bonuses.stat.reserved')} value={s?.reserved} series={s?.sparkline?.reserved} foot={t('bonuses.stat.reservedFoot')} />
        <StatCard loading={stats.isLoading} label={t('bonuses.stat.used')} value={s?.used} series={s?.sparkline?.used} foot={t('bonuses.stat.usedFoot')} />
        <StatCard loading={stats.isLoading} label={t('bonuses.stat.expired')} value={s?.expired} series={s?.sparkline?.expired} foot={t('bonuses.stat.expiredFoot')} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Chip selected={!status} onClick={() => setStatus('')} count={all}>{t('common.all')}</Chip>
        {STATUSES.map((k) => <Chip key={k} selected={status === k} onClick={() => setStatus(status === k ? '' : k)} count={counts ? counts[k] || 0 : undefined}>{t(`status.${k}`)}</Chip>)}
      </div>
      <DataTable
        columns={columns}
        data={items}
        loading={list.isLoading}
        error={list.error && errorText(list.error, t)}
        onRetry={() => list.refetch()}
        onRowClick={canWrite ? (r) => setEdit(r.id) : undefined}
        emptyTitle={t('bonuses.empty')}
        hasMore={list.hasNextPage}
        loadingMore={list.isFetchingNextPage}
        onLoadMore={() => list.fetchNextPage()}
      />
      <p className="mt-4 flex items-center gap-2 text-footnote text-label-secondary"><Info size={16} aria-hidden />{t('bonuses.footNote')}</p>
      {edit && <RewardDialog id={edit === 'new' ? null : edit} onClose={() => setEdit(null)} partnerOptions={partnerOptions} myPartnerId={myPartnerId} />}
    </>
  );
}
