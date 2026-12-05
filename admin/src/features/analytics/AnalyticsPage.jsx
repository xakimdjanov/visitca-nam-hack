import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DownloadSimple, Info } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { downloadCsv } from '../../lib/csv';
import {
  Button, Card, Select, Alert, Skeleton, DataTable, Pill,
} from '../../ui';
import { PageHeader } from '../../components/Shell';
import {
  KpiRow, VisitsChart, CoverageNote, BarList, LiveFeed, PeriodPicker, periodRange, useOverview,
} from '../../components/analytics';
import { useRegions, regionOptions } from '../content/fields';

function NoData() {
  const { t } = useTranslation();
  return <div className="flex h-40 items-center justify-center rounded-sm bg-table-head text-subhead text-label-secondary">{t('analytics.noData')}</div>;
}

/** C-02 analytics + C-03 CSV (built in the browser) + live feed. Never sends `mode`. */
export default function AnalyticsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const { can } = useAuth();
  const [days, setDays] = useState(30);
  const [region, setRegion] = useState('');
  const regions = useRegions();
  const range = useMemo(() => ({ ...periodRange(days), region: region || undefined }), [days, region]);
  const overview = useOverview(range);
  const locations = useQuery({ queryKey: ['analytics', 'locations', range], queryFn: () => api.get('/admin/analytics/locations', range) });
  const funnel = useQuery({ queryKey: ['analytics', 'nature', range], queryFn: () => api.get('/admin/analytics/nature-funnel', range) });
  const slugOptions = useMemo(() => {
    const bySlug = new Map((regions.data || []).map((r) => [r.id, r.slug]));
    return regionOptions(regions.data).map((o) => ({ value: bySlug.get(o.value), label: o.label }));
  }, [regions.data]);

  const file = (name) => `namangan365-${name}-${range.from}_${range.to}.csv`;
  const exportOverview = () => downloadCsv(file('overview'), [
    { label: t('csv.date'), value: 'date' }, { label: t('analytics.kpi.visits'), value: 'value' },
  ], overview.data?.sparkline || []);
  const exportLocations = () => downloadCsv(file('locations'), [
    { label: t('table.name'), value: 'title' }, { label: 'slug', value: 'slug' }, { label: t('editor.category'), value: (r) => (r.category ? t(`category.${r.category}`) : '') },
    { label: t('analytics.kpi.visits'), value: 'visits' }, { label: t('analytics.uniqueUsers'), value: 'uniqueUsers' },
  ], locations.data?.items || []);
  const exportFunnel = () => downloadCsv(file('nature'), [
    { label: t('table.name'), value: 'title' }, { label: 'slug', value: 'slug' }, { label: t('analytics.views'), value: 'views' }, { label: t('analytics.saves'), value: 'saves' },
  ], funnel.data?.byTrip || []);

  const locColumns = [
    { id: 'title', header: t('table.name'), accessorKey: 'title', cell: ({ getValue }) => <span className="font-medium">{getValue() || '—'}</span> },
    { id: 'category', header: t('editor.category'), accessorKey: 'category', cell: ({ getValue }) => (getValue() ? t(`category.${getValue()}`, { defaultValue: getValue() }) : '—') },
    { id: 'visits', header: t('analytics.kpi.visits'), accessorKey: 'visits', cell: ({ getValue }) => <span className="tnum">{f.number(getValue())}</span> },
    { id: 'uniqueUsers', header: t('analytics.uniqueUsers'), accessorKey: 'uniqueUsers', cell: ({ getValue }) => <span className="tnum">{f.number(getValue())}</span> },
  ];
  const tripColumns = [
    { id: 'title', header: t('table.name'), accessorKey: 'title' },
    { id: 'views', header: t('analytics.views'), accessorKey: 'views', cell: ({ getValue }) => <span className="tnum">{f.number(getValue())}</span> },
    { id: 'saves', header: t('analytics.saves'), accessorKey: 'saves', cell: ({ getValue }) => <span className="tnum">{f.number(getValue())}</span> },
  ];
  const maxStage = Math.max(1, ...(funnel.data?.stages || []).map((s) => s.events || 0));

  return (
    <>
      <PageHeader
        title={t('nav.analytics')}
        subtitle={t('analytics.subtitle')}
        actions={(
          <>
            <Select aria-label={t('editor.region')} className="w-60" value={region} onChange={(e) => setRegion(e.target.value)} options={[{ value: '', label: t('analytics.allRegions') }, ...slugOptions]} />
            <PeriodPicker value={days} onChange={setDays} />
          </>
        )}
      />
      {overview.error && <Alert tone="danger" className="mb-5">{errorText(overview.error, t)}</Alert>}
      <KpiRow data={overview.data} loading={overview.isLoading} />

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_380px] gap-5">
        <Card title={t('analytics.visitsChart')} actions={<Button size="s" variant="gray" icon={DownloadSimple} disabled={!overview.data?.sparkline?.length} onClick={exportOverview}>CSV</Button>}>
          <VisitsChart data={overview.data?.sparkline} loading={overview.isLoading} />
          <div className="mt-3"><CoverageNote coverage={overview.data?.coverage} /></div>
        </Card>
        {can('events:stream') && <LiveFeed />}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-5">
        <Card title={t('analytics.topLocations')}>
          {locations.isLoading ? <Skeleton className="h-40 w-full" /> : locations.data?.items?.length ? (
            <BarList data={locations.data.items.slice(0, 10).map((i) => ({ ...i, title: i.title || '—' }))} labelKey="title" valueKey="visits" valueLabel={(v) => t('analytics.visitsValue', { count: v })} />
          ) : <NoData />}
        </Card>
        <Card title={t('analytics.byCategory')}>
          {locations.isLoading ? <Skeleton className="h-40 w-full" /> : locations.data?.byCategory?.length ? (
            <BarList data={locations.data.byCategory.map((c) => ({ ...c, label: c.category === 'unknown' ? t('common.unknown') : t(`category.${c.category}`, { defaultValue: c.category }) }))} labelKey="label" valueKey="visits" valueLabel={(v) => t('analytics.visitsValue', { count: v })} />
          ) : <NoData />}
        </Card>
      </div>

      <section className="mt-5" aria-labelledby="loc-table">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="loc-table" className="text-title3">{t('analytics.locationsTable')}</h2>
          <Button size="s" variant="gray" icon={DownloadSimple} disabled={!locations.data?.items?.length} onClick={exportLocations}>CSV</Button>
        </div>
        <DataTable columns={locColumns} data={locations.data?.items || []} getRowId={(r) => r.locationId} loading={locations.isLoading} error={locations.error && errorText(locations.error, t)} emptyTitle={t('analytics.noData')} />
        <div className="mt-2"><CoverageNote coverage={locations.data?.coverage} /></div>
      </section>

      <section className="mt-8" aria-labelledby="funnel-title">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="funnel-title" className="text-title3">{t('analytics.natureFunnel')}</h2>
          <Button size="s" variant="gray" icon={DownloadSimple} disabled={!funnel.data?.byTrip?.length} onClick={exportFunnel}>CSV</Button>
        </div>
        <div className="grid grid-cols-[360px_minmax(0,1fr)] gap-5">
          <Card>
            {funnel.isLoading ? <Skeleton className="h-40 w-full" /> : (
              <ol className="flex flex-col gap-4">
                {(funnel.data?.stages || []).map((s) => (
                  <li key={s.stage}>
                    <div className="mb-1 flex items-center justify-between text-subhead">
                      <span className="font-medium">{t(`analytics.stage.${s.stage}`)}</span>
                      {!s.tracked ? <Pill>{t('analytics.notTracked')}</Pill> : <span className="tnum font-semibold">{s.events == null ? '—' : f.number(s.events)}</span>}
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-fill-tertiary">
                      {s.tracked && s.events != null && <div className="h-full rounded-full bg-tint-fill" style={{ width: `${(s.events / maxStage) * 100}%` }} />}
                    </div>
                    {s.tracked && s.uniqueUsers != null && <p className="mt-1 text-caption1 text-label-secondary">{t('analytics.uniqueUsersValue', { count: s.uniqueUsers })}</p>}
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-4 flex gap-2 text-caption1 text-label-secondary"><Info size={14} className="mt-px shrink-0" aria-hidden />{t('analytics.funnelNote')}</p>
          </Card>
          <DataTable columns={tripColumns} data={funnel.data?.byTrip || []} getRowId={(r) => r.natureTripId} loading={funnel.isLoading} error={funnel.error && errorText(funnel.error, t)} emptyTitle={t('analytics.noData')} />
        </div>
      </section>
    </>
  );
}
