import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Info, CaretUp, CaretDown, CheckCircle, CalendarCheck, Trophy, QrCode, Eye, BookmarkSimple, Flag, IdentificationBadge, Broadcast,
} from '@phosphor-icons/react';
import { api } from '../lib/api';
import { buildUrl, adminToken } from '../lib/api';
import { cn } from '../lib/cn';
import { useFormat, todayTashkent, addDays } from '../lib/format';
import { useCssVars } from '../lib/useCssVar';
import { Card, Segmented, Skeleton } from '../ui';

const LIVE_ICON = {
  check_in: [CheckCircle, 'bg-status-success-bg text-status-success'],
  plan_saved: [CalendarCheck, 'bg-tint-bg text-tint-text'],
  quest_started: [Flag, 'bg-module-quest-bg text-module-quest'],
  quest_completed: [Trophy, 'bg-module-quest-bg text-module-quest'],
  nature_view: [Eye, 'bg-module-nature-bg text-module-nature'],
  nature_saved: [BookmarkSimple, 'bg-module-nature-bg text-module-nature'],
  qr_entry: [QrCode, 'bg-tint-bg text-tint-text'],
  application_submitted: [IdentificationBadge, 'bg-status-info-bg text-status-info'],
};

export const PERIODS = [7, 30, 90];
export function periodRange(days) {
  const to = todayTashkent();
  return { from: addDays(to, -(days - 1)), to };
}

export function useOverview(range, enabled = true) {
  return useQuery({
    queryKey: ['analytics', 'overview', range],
    queryFn: () => api.get('/admin/analytics/overview', range),
    enabled,
  });
}

export function PeriodPicker({ value, onChange }) {
  const { t } = useTranslation();
  return <Segmented label={t('analytics.period')} value={value} onChange={onChange} options={PERIODS.map((d) => ({ value: d, label: t('analytics.days', { count: d }) }))} />;
}

/** Inline sparkline (2px line); dashed placeholder when there is no series. */
export function Sparkline({ data }) {
  const c = useCssVars(['tint-fill', 'label-tertiary']);
  if (!data?.length) {
    return <svg viewBox="0 0 200 28" preserveAspectRatio="none" className="mt-3 h-7 w-full" aria-hidden><path d="M0 22 L40 20 L80 21 L120 17 L160 18 L200 13" fill="none" stroke={c['label-tertiary']} strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" /></svg>;
  }
  const vals = data.map((d) => d.value || 0);
  const max = Math.max(1, ...vals);
  const pts = vals.map((v, i) => `${(i / Math.max(1, vals.length - 1)) * 200},${26 - (v / max) * 22}`).join(' ');
  return <svg viewBox="0 0 200 28" preserveAspectRatio="none" className="mt-3 h-7 w-full" aria-hidden><polyline points={pts} fill="none" stroke={c['tint-fill']} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>;
}

/**
 * KPI tile (Figma KPI/Tile): label · value (KPI 34) · delta chip · sparkline · footnote.
 * null -> NoData ("—"), never 0. delta null -> NoBaseline (no arrow, no fake growth).
 */
export function KpiCard({ label, value, delta, loading, hasDeltas, series }) {
  const { t } = useTranslation();
  const f = useFormat();
  if (loading) return <div className="card p-5"><Skeleton className="h-4 w-32" /><Skeleton className="mt-3 h-10 w-24" /><Skeleton className="mt-3 h-7 w-full" /></div>;
  const noData = value == null;
  const showDelta = !noData && hasDeltas && delta != null;
  return (
    <div className="card p-5">
      <p className="truncate text-footnote text-label-secondary">{label}</p>
      <div className="mt-2 flex items-center gap-2.5">
        <p className={cn('tnum text-numeric-xl', noData && 'text-label-tertiary')} title={noData ? t('analytics.noData') : undefined}>{noData ? '—' : f.number(value)}</p>
        {showDelta && delta !== 0 && (
          <span className={cn('inline-flex items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-caption1 font-semibold', delta > 0 ? 'bg-status-success-bg text-status-success' : 'bg-status-danger-bg text-status-danger')}>
            {delta > 0 ? <CaretUp size={10} weight="fill" aria-hidden /> : <CaretDown size={10} weight="fill" aria-hidden />}
            <span className="tnum">{f.number(Math.abs(delta))}</span>
          </span>
        )}
      </div>
      <Sparkline data={noData ? null : series} />
      <p className="mt-2 truncate text-caption1 text-label-secondary">
        {noData ? t('analytics.noData') : showDelta ? t('analytics.vsPrevious') : t('analytics.noBaseline')}
      </p>
    </div>
  );
}

const KPI_KEYS = ['uniqueCheckInUsers', 'visits', 'completedQuests', 'savedPlans'];
export function KpiRow({ data, loading }) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {KPI_KEYS.map((k) => (
        <KpiCard
          key={k}
          label={t(`analytics.kpi.${k}`)}
          value={data?.kpis?.[k] ?? null}
          delta={data?.deltas?.[k] ?? null}
          hasDeltas={Boolean(data?.deltas)}
          series={k === 'visits' ? data?.sparkline : null}
          loading={loading}
        />
      ))}
    </div>
  );
}

/** Outlined select with a leading icon (Figma page-header filters). */
export function IconSelect({ icon: Icon, label, value, onChange, options, className }) {
  return (
    <label className={cn('relative inline-flex h-10 items-center rounded-sm border border-stroke bg-bg-primary pl-3 text-subhead hover:bg-fill-tertiary', className)}>
      <Icon size={16} className="pointer-events-none text-label-secondary" aria-hidden />
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-full appearance-none bg-transparent pl-2 pr-8 font-medium text-label-primary focus:outline-none">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <CaretDown size={12} className="pointer-events-none absolute right-3 text-label-secondary" aria-hidden />
    </label>
  );
}

/** Ranked horizontal bars as HTML (Figma "Eng faol lokatsiyalar"): rank. name · track · value. */
export function RankBars({ items, labelKey, valueKey, valueLabel }) {
  const f = useFormat();
  const max = Math.max(1, ...items.map((i) => i[valueKey] || 0));
  return (
    <ol className="flex flex-col gap-3">
      {items.map((i, idx) => (
        <li key={`${i[labelKey]}-${idx}`} className="grid grid-cols-[minmax(0,220px)_1fr_56px] items-center gap-4 text-subhead" title={valueLabel?.(i[valueKey])}>
          <span className="truncate">{idx + 1}. {i[labelKey]}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-fill-tertiary"><span className="block h-full rounded-full bg-tint-fill" style={{ width: `${((i[valueKey] || 0) / max) * 100}%` }} /></span>
          <span className="tnum text-right font-semibold">{f.number(i[valueKey] || 0)}</span>
        </li>
      ))}
    </ol>
  );
}

/** Nature interest funnel (C-01 / I06): stages counted separately — never merged. */
export function NatureFunnel({ stages }) {
  const { t } = useTranslation();
  const f = useFormat();
  const max = Math.max(1, ...stages.map((s) => (s.tracked && s.events != null ? s.events : 0)));
  return (
    <div className="grid grid-cols-4 gap-3">
      {stages.map((s, i) => {
        const prev = stages[i - 1];
        const known = s.tracked && s.events != null;
        const pct = i > 0 && known && prev?.tracked && prev.events ? Math.round((s.events / prev.events) * 100) : null;
        return (
          <div key={s.stage} className="min-w-0">
            <div className="flex h-24 items-end overflow-hidden rounded-[10px] bg-fill-tertiary">
              {known && <div className="w-full rounded-[10px] bg-module-nature" style={{ height: `${Math.max(4, (s.events / max) * 100)}%` }} />}
            </div>
            <p className={cn('tnum mt-3 text-title2', !known && 'text-label-tertiary')}>{known ? f.number(s.events) : '—'}</p>
            <p className="mt-1 truncate text-footnote text-label-secondary">{t(`analytics.stage.${s.stage}`)}</p>
            <p className={cn('mt-1 text-caption1', pct != null ? 'text-status-success' : 'text-label-secondary')}>
              {!s.tracked ? t('analytics.notTracked') : i === 0 ? t('analytics.firstStage') : pct != null ? `→ ${t('analytics.fromPrev', { pct })}` : '—'}
            </p>
          </div>
        );
      })}
    </div>
  );
}

/** Coverage note under every analytics block (what the numbers cover). */
export function CoverageNote({ coverage }) {
  const { t } = useTranslation();
  const f = useFormat();
  if (!coverage) return null;
  return (
    <p className="flex items-start gap-2 text-caption1 text-label-secondary">
      <Info size={14} className="mt-px shrink-0" aria-hidden />
      <span>
        {t('analytics.coverage', { from: f.date(coverage.from), to: f.date(new Date(new Date(coverage.to).getTime() - 1)), events: f.number(coverage.eventsInPeriod) })}
        {' · '}
        {coverage.dataSince ? t('analytics.dataSince', { date: f.date(coverage.dataSince) }) : t('analytics.noDataYet')}
        {' · '}
        {t('analytics.qrCount', { count: coverage.checkpointQrCount })}
      </span>
    </p>
  );
}

function ChartTooltip({ active, payload, label, format }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-separator bg-bg-tertiary px-3 py-2 text-footnote shadow-e2">
      <p className="text-label-secondary">{format.label(label)}</p>
      <p className="tnum font-semibold">{format.value(payload[0].value)}</p>
    </div>
  );
}

/** Daily check-ins — single series, so no legend; the title names it. */
export function VisitsChart({ data, loading }) {
  const { t } = useTranslation();
  const f = useFormat();
  const c = useCssVars(['tint-fill', 'separator', 'label-secondary']);
  if (loading) return <Skeleton className="h-56 w-full" />;
  if (!data?.length) return <div className="flex h-56 items-center justify-center rounded-sm bg-table-head text-subhead text-label-secondary">{t('analytics.noData')}</div>;
  return (
    <div className="h-56" role="img" aria-label={t('analytics.visitsChart')}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <defs>
            <linearGradient id="visitsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c['tint-fill']} stopOpacity={0.25} />
              <stop offset="100%" stopColor={c['tint-fill']} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={c.separator} strokeDasharray="0" />
          <XAxis dataKey="date" tickFormatter={(d) => f.date(`${d}T12:00:00Z`).replace(/ \d{4}$/, '')} tick={{ fontSize: 11, fill: c['label-secondary'] }} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: c['label-secondary'] }} axisLine={false} tickLine={false} width={40} />
          <Tooltip content={<ChartTooltip format={{ label: (d) => f.date(`${d}T12:00:00Z`), value: (v) => t('analytics.visitsValue', { count: v }) }} />} cursor={{ stroke: c['label-secondary'], strokeWidth: 1 }} />
          <Area type="monotone" dataKey="value" stroke={c['tint-fill']} strokeWidth={2} fill="url(#visitsFill)" activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal bars (magnitude by category / location) — single hue, value labels in text ink. */
export function BarList({ data, labelKey, valueKey, valueLabel, height }) {
  const f = useFormat();
  const c = useCssVars(['tint-fill', 'label-secondary', 'label-primary', 'fill-tertiary']);
  const h = height || Math.max(120, data.length * 34 + 16);
  return (
    <div style={{ height: h }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 48, bottom: 4, left: 8 }} barCategoryGap={8}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey={labelKey} width={170} tick={{ fontSize: 12, fill: c['label-primary'] }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: c['fill-tertiary'] }} content={<ChartTooltip format={{ label: (l) => l, value: (v) => valueLabel(v) }} />} />
          <Bar dataKey={valueKey} fill={c['tint-fill']} radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false} label={{ position: 'right', fontSize: 12, fill: c['label-secondary'], formatter: (v) => f.number(v) }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Live feed — SSE /admin/events/stream?access_token= (no mode param).
 * Demo events are filtered out silently; last 50; EventSource reconnects by itself.
 */
export function LiveFeed({ className }) {
  const { t } = useTranslation();
  const f = useFormat();
  const [items, setItems] = useState([]);
  const [state, setState] = useState('connecting');
  const [, tick] = useState(0);
  const esRef = useRef(null);

  useEffect(() => {
    const token = adminToken.get();
    if (!token) return undefined;
    const es = new EventSource(buildUrl('/admin/events/stream', { access_token: token }));
    esRef.current = es;
    es.addEventListener('ready', () => setState('live'));
    es.addEventListener('activity', (e) => {
      try {
        const ev = JSON.parse(e.data);
        if (ev.isDemo) return;
        setItems((prev) => [ev, ...prev.filter((p) => p.id !== ev.id)].slice(0, 50));
      } catch {
        /* malformed event */
      }
    });
    es.onerror = () => setState(es.readyState === EventSource.CLOSED ? 'closed' : 'reconnecting');
    es.onopen = () => setState('live');
    const id = setInterval(() => tick((n) => n + 1), 30_000);
    return () => {
      clearInterval(id);
      es.close();
    };
  }, []);

  return (
    <Card
      title={t('live.title')}
      subtitle={t('live.subtitle')}
      className={className}
      actions={(
        <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption1 font-semibold', state === 'live' ? 'bg-status-success-bg text-status-success' : 'bg-fill-tertiary text-label-secondary')}>
          <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', state === 'live' ? 'animate-pulse-dot bg-status-success' : 'bg-label-tertiary')} />
          {t(`live.state.${state}`)}
        </span>
      )}
      bodyClassName="px-3 pb-4"
    >
      <ul aria-live="polite" className="flex max-h-[520px] flex-col gap-1 overflow-y-auto">
        {items.map((ev, i) => {
          const [Icon, tone] = LIVE_ICON[ev.type] || [Broadcast, 'bg-fill-tertiary text-label-secondary'];
          return (
            <li key={ev.id} className={cn('flex items-center gap-3 rounded-sm px-2 py-2.5 animate-fade-in', i === 0 && 'bg-tint-bg')}>
              <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]', tone)}><Icon size={18} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-subhead font-semibold">{t(`live.type.${ev.type}`, { defaultValue: ev.type })}{ev.meta?.label ? ` · ${ev.meta.label}` : ''}</p>
                {ev.meta?.sub && <p className="truncate text-caption1 text-label-secondary">{ev.meta.sub}</p>}
              </div>
              <time dateTime={ev.occurredAt} className="shrink-0 text-caption1 text-label-secondary tnum">{f.relative(ev.occurredAt)}</time>
            </li>
          );
        })}
        {!items.length && <li className="px-4 py-12 text-center text-subhead text-label-secondary">{t('live.empty')}</li>}
      </ul>
    </Card>
  );
}
