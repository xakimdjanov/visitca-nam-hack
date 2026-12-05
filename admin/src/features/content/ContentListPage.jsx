import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Plus, MagnifyingGlass, Warning, PaperPlaneTilt, CheckCircle, Archive, Clock, X, PencilSimple,
} from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useFormat, useTr, todayTashkent } from '../../lib/format';
import { cn } from '../../lib/cn';
import { useDebounced } from '../../lib/useDebounced';
import {
  Button, Chip, DataTable, StatusPill, Pill, ConfirmDialog,
} from '../../ui';
import { useToast } from '../../ui/Toast';
import { PageHeader } from '../../components/Shell';
import { RESOURCES } from './config';
import { usePriceText } from './PhonePreview';

const CATEGORY_PREFIX = { locations: 'category', festivals: 'festivalCategory', quests: 'questTheme', experiences: 'experienceCategory', nature: 'natureCategory' };
const STALE_DAYS = 90; // design.md: freshness threshold (90 days)
const ageDays = (iso) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000) : null);

/** Freshness: verified · date / N days ago (stale) / unverified — icon + text, never color alone. */
function Freshness({ row }) {
  const { t } = useTranslation();
  const f = useFormat();
  const age = ageDays(row.verifiedAt);
  if (age == null) return <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-footnote text-status-warning"><Warning size={14} aria-hidden />{t('trust.unverified')}</span>;
  if (age > STALE_DAYS) return <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-footnote text-status-warning"><Clock size={14} aria-hidden />{t('trust.daysAgo', { count: age })}</span>;
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-footnote text-label-secondary"><CheckCircle size={14} className="text-status-success" aria-hidden />{t('trust.verifiedShort', { date: f.date(row.verifiedAt).replace(/ \d{4}$/, '') })}</span>;
}

function Thumb({ row, resource }) {
  const Icon = RESOURCES[resource].icon;
  return row.coverUrl
    ? <img src={row.coverUrl} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-[8px] object-cover" />
    : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-tint-bg text-tint-text"><Icon size={18} aria-hidden /></span>;
}

function todayHours(row) {
  const iso = ((new Date(`${todayTashkent()}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
  return row.hours?.find((h) => h.weekday === iso);
}

/** C-04 Inspector (380): selected row summary + edit. */
function Inspector({ row, resource, onClose }) {
  const { t } = useTranslation();
  const tr = useTr();
  const f = useFormat();
  const priceText = usePriceText();
  const Icon = RESOURCES[resource].icon;
  const age = ageDays(row.verifiedAt);
  const category = row.category || row.theme;
  const h = todayHours(row);
  const rows = [
    category && [t(resource === 'quests' ? 'editor.theme' : 'editor.category'), t(`${CATEGORY_PREFIX[resource]}.${category}`, { defaultValue: category })],
    [t('editor.region'), tr(row.region?.name) || '—'],
    resource === 'festivals' && [t('table.dates'), `${f.date(row.startAt)} — ${f.date(row.endAt)}`],
    'hoursStatus' in row && [t('editor.hoursStatus'), row.hoursStatus === 'unknown' || !h ? t('trust.hoursUnknown') : h.isClosed ? t('editor.closedDay') : `${row.hoursStatus === 'estimate' ? '≈ ' : ''}${h.open?.slice(0, 5)}–${h.close?.slice(0, 5)}`, age != null && age > STALE_DAYS && row.hoursStatus !== 'unknown'],
    'priceStatus' in row && [t('editor.price'), priceText(row.priceStatus, row.priceMin, row.priceMax)],
    [t('inspector.source'), row.sourceName || row.sourceUrl || t('trust.noSource')],
    [t('inspector.updated'), f.dateTime(row.updatedAt)],
  ].filter(Boolean);
  return (
    <aside aria-label={t('inspector.title')} className="card sticky top-20 w-[380px] shrink-0 self-start p-5 animate-fade-in">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-footnote text-label-secondary">{t('inspector.title')}</p>
        <button type="button" onClick={onClose} aria-label={t('common.close')} className="flex h-7 w-7 items-center justify-center rounded-full text-label-secondary hover:bg-fill-tertiary"><X size={16} aria-hidden /></button>
      </div>
      {row.coverUrl
        ? <img src={row.coverUrl} alt="" className="aspect-[2.27] w-full rounded-sm object-cover" />
        : <div className="flex aspect-[2.27] w-full items-center justify-center rounded-sm bg-gradient-to-br from-tint-bg to-fill-tertiary text-tint-text"><Icon size={56} weight="light" aria-hidden /></div>}
      <h2 className="mt-4 text-title2">{tr(row.name) || t('common.untitled')}</h2>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <span className="font-mono text-footnote text-label-secondary">{row.slug}</span>
        <StatusPill status={row.status} />
      </div>
      {age == null ? (
        <p className="mt-4 flex gap-2.5 rounded-sm bg-status-warning-bg p-3 text-footnote text-label-primary"><Warning size={18} className="shrink-0 text-status-warning" aria-hidden />{t('inspector.unverifiedNote')}</p>
      ) : age > STALE_DAYS ? (
        <p className="mt-4 flex gap-2.5 rounded-sm bg-status-warning-bg p-3 text-footnote text-label-primary"><Warning size={18} className="shrink-0 text-status-warning" aria-hidden />{t('inspector.staleNote', { count: age })}</p>
      ) : null}
      <dl className="mt-4 divide-y divide-stroke">
        {rows.map(([k, v, warn]) => (
          <div key={k} className="grid grid-cols-[108px_1fr] gap-3 py-2.5 text-subhead">
            <dt className="text-label-secondary">{k}</dt>
            <dd className={cn('min-w-0 break-words', warn && 'text-status-warning')}>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex gap-3">
        <Button icon={PencilSimple} size="l" className="flex-1" to={`/${resource}/${row.id}`}>{t('common.edit')}</Button>
      </div>
    </aside>
  );
}

/** C-04 (and festivals / quests / experiences / nature lists): status chips, search, cursor pagination, bulk actions. */
export default function ContentListPage({ resource }) {
  const { t } = useTranslation();
  const tr = useTr();
  const f = useFormat();
  const qc = useQueryClient();
  const toast = useToast();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const [q, setQ] = useState(params.get('q') || '');
  const term = useDebounced(q.trim(), 350);
  const [selection, setSelection] = useState({});
  const [bulk, setBulk] = useState(null);
  const [busy, setBusy] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const conf = RESOURCES[resource];
  const canWrite = can(`${resource}:write`);
  const canPublish = can(`${resource}:publish`);

  const list = useInfiniteQuery({
    queryKey: ['content', resource, 'list', status, term],
    queryFn: ({ pageParam }) => api.get(`/admin/${resource}`, { status: status || undefined, q: term || undefined, limit: 50, cursor: pageParam || undefined }),
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor,
  });
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) || [], [list.data]);
  const total = list.data?.pages[0]?.total;
  const active = items.find((i) => i.id === activeId) || null;

  const setStatus = (s) => {
    const next = new URLSearchParams(params);
    if (s) next.set('status', s); else next.delete('status');
    setParams(next, { replace: true });
    setSelection({});
  };

  const narrow = Boolean(active);
  const columns = useMemo(() => {
    const cols = [
      {
        id: 'name',
        header: t('table.name'),
        accessorFn: (r) => tr(r.name),
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-3">
            <Thumb row={row.original} resource={resource} />
            <div className="min-w-0">
              <p className={cn('truncate font-semibold', narrow ? 'max-w-[170px]' : 'max-w-[260px]')}>{tr(row.original.name) || t('common.untitled')}</p>
              <p className={cn('truncate font-mono text-footnote text-label-secondary', narrow ? 'max-w-[170px]' : 'max-w-[260px]')}>{row.original.slug}</p>
            </div>
          </div>
        ),
      },
      {
        id: 'category',
        header: t(resource === 'quests' ? 'editor.theme' : 'editor.category'),
        accessorFn: (r) => r.category || r.theme,
        cell: ({ getValue }) => (getValue() ? t(`${CATEGORY_PREFIX[resource]}.${getValue()}`, { defaultValue: getValue() }) : '—'),
      },
      { id: 'region', header: t('editor.region'), accessorFn: (r) => tr(r.region?.name), cell: ({ getValue }) => <span className="whitespace-nowrap">{getValue() || '—'}</span>, meta: { hideWithInspector: true } },
    ];
    if (resource === 'festivals') {
      cols.push({ id: 'dates', header: t('table.dates'), accessorFn: (r) => r.startAt, cell: ({ row }) => <span className="whitespace-nowrap text-footnote">{f.date(row.original.startAt)} — {f.date(row.original.endAt)}</span> });
    }
    if (resource === 'quests') {
      cols.push({ id: 'checkpoints', header: t('table.checkpoints'), accessorFn: (r) => r.checkpoints?.length ?? 0, cell: ({ getValue }) => <span className="tnum">{getValue()}</span> });
      cols.push({ id: 'active', header: t('table.active'), accessorFn: (r) => r.isActive, cell: ({ getValue }) => <Pill tone={getValue() ? 'success' : 'neutral'} dot>{getValue() ? t('quest.active') : t('quest.inactive')}</Pill> });
    }
    cols.push(
      { id: 'status', header: t('table.status'), accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusPill status={getValue()} /> },
      {
        id: 'trust',
        header: t('table.trust'),
        accessorFn: (r) => r.verifiedAt || '',
        cell: ({ row }) => <Freshness row={row.original} />,
      },
      { id: 'updatedAt', header: t('table.updated'), accessorFn: (r) => r.updatedAt, cell: ({ getValue }) => <span className="tnum whitespace-nowrap text-footnote text-label-secondary">{f.date(getValue())}</span>, meta: { hideWithInspector: true } },
    );
    return cols;
  }, [t, tr, f, resource, narrow]);

  const selected = items.filter((i) => selection[i.id]);
  const bulkTargets = {
    submit: selected.filter((i) => i.status === 'draft'),
    publish: selected.filter((i) => ['draft', 'review'].includes(i.status)),
    archive: selected.filter((i) => i.status !== 'archived'),
  };
  const runBulk = async () => {
    const targets = bulkTargets[bulk];
    setBusy(true);
    const results = await Promise.allSettled(targets.map((i) => api.post(`/admin/${resource}/${i.id}/${bulk}`)));
    const failed = results.filter((r) => r.status === 'rejected');
    setBusy(false);
    setBulk(null);
    setSelection({});
    qc.invalidateQueries({ queryKey: ['content', resource] });
    qc.invalidateQueries({ queryKey: ['moderation'] });
    if (failed.length) toast.show({ type: 'error', text: t('bulk.partial', { ok: targets.length - failed.length, failed: failed.length, reason: errorText(failed[0].reason, t) }) });
    else toast.show({ type: 'success', text: t('bulk.done', { count: targets.length }) });
  };

  return (
    <>
      <PageHeader
        title={t(`nav.${resource}`)}
        subtitle={total != null ? t('table.total', { count: total }) : undefined}
        actions={canWrite && <Button icon={Plus} to={`/${resource}/new`}>{t(`content.${resource}.new`)}</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <label className="relative w-64">
          <span className="sr-only">{t('common.search')}</span>
          <MagnifyingGlass size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-label-secondary" aria-hidden />
          <input type="search" className="search-input" placeholder={t('table.searchPlaceholder')} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('table.status')}>
          <Chip selected={!status} onClick={() => setStatus('')}>{t('common.all')}</Chip>
          {conf.statuses.map((s) => <Chip key={s} selected={status === s} onClick={() => setStatus(s)}>{t(`status.${s}`)}</Chip>)}
        </div>
        {(status || q) && <button type="button" onClick={() => { setQ(''); setStatus(''); }} className="px-2 text-footnote font-semibold text-tint-text hover:underline">{t('common.clear')}</button>}
      </div>

      {selected.length > 0 && (canWrite || canPublish) && (
        <div className="mb-3 flex items-center gap-2 rounded-lg bg-tint-bg px-4 py-2.5">
          <span className="flex-1 text-subhead font-semibold text-tint-text">{t('bulk.selected', { count: selected.length })}</span>
          {canWrite && <Button size="s" variant="gray" icon={PaperPlaneTilt} disabled={!bulkTargets.submit.length} onClick={() => setBulk('submit')}>{t('editor.submitReview')} ({bulkTargets.submit.length})</Button>}
          {canPublish && <Button size="s" icon={CheckCircle} disabled={!bulkTargets.publish.length} onClick={() => setBulk('publish')}>{t('editor.publish')} ({bulkTargets.publish.length})</Button>}
          {canPublish && <Button size="s" variant="destructive-tinted" icon={Archive} disabled={!bulkTargets.archive.length} onClick={() => setBulk('archive')}>{t('editor.archive')} ({bulkTargets.archive.length})</Button>}
        </div>
      )}

      <div className="flex items-start gap-5">
      <div className="min-w-0 flex-1">
      <DataTable
        columns={active ? columns.filter((c) => !c.meta?.hideWithInspector) : columns}
        activeRowId={activeId}
        data={items}
        loading={list.isLoading}
        error={list.error && errorText(list.error, t)}
        onRetry={() => list.refetch()}
        onRowClick={(r) => setActiveId((cur) => (cur === r.id ? null : r.id))}
        selectable={(canWrite || canPublish) && !active}
        selection={selection}
        onSelectionChange={setSelection}
        emptyTitle={term || status ? t('table.noResults') : t(`content.${resource}.empty`)}
        emptyAction={!term && !status && canWrite && <Button icon={Plus} to={`/${resource}/new`}>{t(`content.${resource}.new`)}</Button>}
        hasMore={list.hasNextPage}
        loadingMore={list.isFetchingNextPage}
        onLoadMore={() => list.fetchNextPage()}
        footer={total != null && items.length > 0 ? t('table.shown', { shown: items.length, total }) : null}
      />
      </div>
      {active && <Inspector row={active} resource={resource} onClose={() => setActiveId(null)} />}
      </div>

      <ConfirmDialog
        open={Boolean(bulk)}
        onClose={() => setBulk(null)}
        onConfirm={runBulk}
        loading={busy}
        destructive={bulk === 'archive'}
        title={bulk ? t(`bulk.${bulk}Title`, { count: bulkTargets[bulk].length }) : ''}
        body={bulk === 'archive' ? t('editor.archiveBody') : undefined}
        confirmLabel={bulk ? t(`bulk.${bulk}Confirm`) : ''}
      />
    </>
  );
}
