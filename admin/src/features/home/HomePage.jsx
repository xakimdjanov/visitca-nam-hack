import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle, Circle, ArrowRight, Plus, QrCode, Eye, CalendarBlank, MapPin, SealCheck,
} from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useFormat, useTr } from '../../lib/format';
import {
  Button, Card, StatusPill, Pill, Skeleton, Alert, EmptyState,
} from '../../ui';
import { PageHeader } from '../../components/Shell';
import {
  KpiRow, CoverageNote, LiveFeed, PERIODS, periodRange, useOverview, IconSelect, RankBars, NatureFunnel,
} from '../../components/analytics';
import { useRegions, regionOptions } from '../content/fields';

function Greeting({ subtitle, actions }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const first = (user?.fullName || '').split(' ')[0];
  return <PageHeader title={first ? t('home.hello', { name: first }) : t('nav.home')} subtitle={subtitle} actions={actions} />;
}

function StatLink({ to, icon: Icon, label, value, tone = 'tint' }) {
  return (
    <Link to={to} className="card flex items-center gap-4 p-5 transition hover:shadow-e2">
      <span className={`flex h-11 w-11 items-center justify-center rounded-full ${tone === 'warning' ? 'bg-status-warning-bg text-status-warning' : 'bg-tint-bg text-tint-text'}`}><Icon size={22} aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-footnote text-label-secondary">{label}</span>
        <span className="tnum block text-title2">{value ?? '—'}</span>
      </span>
      <ArrowRight size={18} className="text-label-tertiary" aria-hidden />
    </Link>
  );
}

/** C-01 (admins) and V-01 (gov_viewer, read-only, no PII) — Figma "C-01 · Overview · Live". */
function Dashboard({ readOnly }) {
  const { t } = useTranslation();
  const tr = useTr();
  const { can } = useAuth();
  const [days, setDays] = useState('7');
  const [region, setRegion] = useState('');
  const regions = useRegions();
  const range = useMemo(() => ({ ...periodRange(Number(days)), region: region || undefined }), [days, region]);
  const overview = useOverview(range);
  const locations = useQuery({ queryKey: ['analytics', 'locations', range], queryFn: () => api.get('/admin/analytics/locations', range) });
  const funnel = useQuery({ queryKey: ['analytics', 'nature', range], queryFn: () => api.get('/admin/analytics/nature-funnel', range) });
  const regionOpts = useMemo(() => {
    const bySlug = new Map((regions.data || []).map((r) => [r.id, r.slug]));
    return regionOptions(regions.data).map((o) => ({ value: bySlug.get(o.value), label: o.label }));
  }, [regions.data]);
  const rootId = (regions.data || []).find((r) => !r.parentId)?.id;
  const regionName = region ? regionOpts.find((o) => o.value === region)?.label?.replace(/^[—\s]+/, '') : tr((regions.data || []).find((r) => r.parentId && r.parentId === rootId)?.name);
  const period = t('home.lastDays', { count: Number(days) });
  return (
    <>
      <PageHeader
        title={t('home.overviewTitle')}
        subtitle={[regionName, period].filter(Boolean).join(' · ')}
        actions={(
          <>
            <IconSelect icon={CalendarBlank} label={t('analytics.period')} value={days} onChange={setDays} options={PERIODS.map((d) => ({ value: String(d), label: t('home.lastDays', { count: d }) }))} />
            <IconSelect icon={MapPin} label={t('editor.region')} value={region} onChange={setRegion} options={[{ value: '', label: t('analytics.allRegions') }, ...regionOpts]} />
          </>
        )}
      />
      {readOnly && <Alert tone="info" icon={Eye} className="mb-5">{t('home.readOnly')}</Alert>}
      {overview.error && <Alert tone="danger" className="mb-5">{errorText(overview.error, t)}</Alert>}
      <KpiRow data={overview.data} loading={overview.isLoading} />
      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title={t('analytics.topLocations')} subtitle={t('analytics.topLocationsSub', { period })}>
            {locations.isLoading ? <Skeleton className="h-40 w-full" />
              : locations.error ? <Alert tone="danger">{errorText(locations.error, t)}</Alert>
                : locations.data?.items?.length ? <RankBars items={locations.data.items.slice(0, 6).map((i) => ({ ...i, title: i.title || '—' }))} labelKey="title" valueKey="visits" valueLabel={(v) => t('analytics.visitsValue', { count: v })} />
                  : <p className="py-8 text-center text-subhead text-label-secondary">{t('analytics.noData')}</p>}
          </Card>
          <Card title={t('analytics.natureFunnel')} subtitle={t('analytics.funnelSub')}>
            {funnel.isLoading ? <Skeleton className="h-40 w-full" />
              : funnel.error ? <Alert tone="danger">{errorText(funnel.error, t)}</Alert>
                : <NatureFunnel stages={funnel.data?.stages || []} />}
          </Card>
        </div>
        {can('events:stream') && <LiveFeed className="self-start xl:sticky xl:top-20" />}
      </div>
      <div className="mt-5"><CoverageNote coverage={overview.data?.coverage} /></div>
    </>
  );
}

function MiniList({ title, resource, items, loading, empty, to, extra }) {
  const { t } = useTranslation();
  const tr = useTr();
  const f = useFormat();
  return (
    <Card title={title} actions={<Link to={to} className="text-footnote font-semibold text-tint-text">{t('common.viewAll')}</Link>} bodyClassName="p-0">
      {loading ? <div className="p-5"><Skeleton className="h-24 w-full" /></div> : !items?.length ? <p className="px-5 py-6 text-subhead text-label-secondary">{empty}</p> : (
        <ul className="divide-y divide-separator">
          {items.slice(0, 5).map((i) => (
            <li key={i.id}>
              <Link to={`/${resource}/${i.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-fill-tertiary">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-subhead font-semibold">{tr(i.name)}</span>
                  <span className="block text-caption1 text-label-secondary">{i.startAt ? `${f.date(i.startAt)} — ${f.date(i.endAt)}` : f.date(i.updatedAt)}</span>
                </span>
                {extra?.(i)}
                <StatusPill status={i.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** O-01 — organizer: own festivals, quests and QR codes (backend scopes the lists). */
function OrganizerHome() {
  const { t } = useTranslation();
  const festivals = useQuery({ queryKey: ['content', 'festivals', 'home'], queryFn: () => api.get('/admin/festivals', { limit: 5 }) });
  const quests = useQuery({ queryKey: ['content', 'quests', 'home'], queryFn: () => api.get('/admin/quests', { limit: 5 }) });
  const qr = useQuery({ queryKey: ['qr', 'list', '', ''], queryFn: () => api.get('/admin/qr-tokens').then((r) => r.items) });
  const activeQr = (qr.data || []).filter((q) => q.state === 'active').length;
  return (
    <>
      <Greeting
        subtitle={t('home.organizerSubtitle')}
        actions={(
          <>
            <Button variant="gray" icon={QrCode} to="/qr">{t('qr.create')}</Button>
            <Button icon={Plus} to="/festivals/new">{t('content.festivals.new')}</Button>
          </>
        )}
      />
      <div className="mb-5 grid grid-cols-3 gap-4">
        <StatLink to="/festivals" icon={SealCheck} label={t('nav.festivals')} value={festivals.data?.total} />
        <StatLink to="/quests" icon={SealCheck} label={t('nav.quests')} value={quests.data?.total} />
        <StatLink to="/qr" icon={QrCode} label={t('home.activeQr')} value={qr.isLoading ? null : activeQr} />
      </div>
      <div className="grid grid-cols-2 gap-5">
        <MiniList title={t('nav.festivals')} resource="festivals" to="/festivals" items={festivals.data?.items} loading={festivals.isLoading} empty={t('content.festivals.empty')} />
        <MiniList
          title={t('nav.quests')}
          resource="quests"
          to="/quests"
          items={quests.data?.items}
          loading={quests.isLoading}
          empty={t('content.quests.empty')}
          extra={(q) => q.status === 'published' && <Pill tone={q.isActive ? 'success' : 'neutral'} dot>{q.isActive ? t('quest.active') : t('quest.inactive')}</Pill>}
        />
      </div>
    </>
  );
}

const STEP_LINKS = { account: '/profile', first_service: null, media: null, verified: null, submitted: null };

/** H-00 checklist (computed by backend) -> H-01 once complete. */
function PartnerHome() {
  const { t } = useTranslation();
  const tr = useTr();
  const { can } = useAuth();
  const onboarding = useQuery({ queryKey: ['onboarding'], queryFn: () => api.get('/admin/onboarding') });
  const resource = can('experiences:write') ? 'experiences' : 'nature';
  const experiences = useQuery({ queryKey: ['content', 'experiences', 'home'], queryFn: () => api.get('/admin/experiences', { limit: 5 }), enabled: can('experiences:read') });
  const nature = useQuery({ queryKey: ['content', 'nature', 'home'], queryFn: () => api.get('/admin/nature', { limit: 5 }), enabled: can('nature:read') });
  const data = onboarding.data;
  const complete = data && data.completed >= data.total;
  const partner = data?.partners?.[0];

  return (
    <>
      <Greeting subtitle={partner ? tr(partner.name) : t('home.partnerSubtitle')} actions={<Button icon={Plus} to={`/${resource}/new`}>{t('home.addService')}</Button>} />
      {onboarding.error && <Alert tone="danger" className="mb-5">{errorText(onboarding.error, t)}</Alert>}
      {onboarding.isLoading && <Skeleton className="h-48 w-full" />}
      {data && !complete && (
        <Card title={t('onboarding.title')} actions={<span className="tnum text-footnote font-semibold text-label-secondary">{t('onboarding.progress', { done: data.completed, total: data.total })}</span>} className="mb-5">
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-fill-tertiary" role="progressbar" aria-valuemin={0} aria-valuemax={data.total} aria-valuenow={data.completed} aria-label={t('onboarding.title')}>
            <div className="h-full rounded-full bg-status-success transition-all" style={{ width: `${(data.completed / data.total) * 100}%` }} />
          </div>
          <ol className="flex flex-col gap-1">
            {data.steps.map((s) => (
              <li key={s.key} className="flex items-center gap-3 rounded-md px-2 py-2.5">
                {s.done ? <CheckCircle size={22} weight="fill" className="text-status-success" aria-hidden /> : <Circle size={22} className="text-label-tertiary" aria-hidden />}
                <span className="min-w-0 flex-1">
                  <span className={`block text-subhead font-semibold ${s.done ? 'text-label-secondary line-through' : ''}`}>{t(`onboarding.step.${s.key}`)}</span>
                  {!s.done && <span className="block text-caption1 text-label-secondary">{t(`onboarding.hint.${s.key}`)}</span>}
                </span>
                <span className="sr-only">{s.done ? t('password.ok') : t('password.notYet')}</span>
                {!s.done && <Button size="s" variant="tinted" to={STEP_LINKS[s.key] || `/${resource}${s.key === 'first_service' ? '/new' : ''}`}>{t('onboarding.go')}</Button>}
              </li>
            ))}
          </ol>
        </Card>
      )}
      {complete && <Alert tone="success" icon={CheckCircle} className="mb-5">{t('onboarding.complete')}</Alert>}
      <div className="grid grid-cols-2 gap-5">
        {can('experiences:read') && <MiniList title={t('nav.experiences')} resource="experiences" to="/experiences" items={experiences.data?.items} loading={experiences.isLoading} empty={t('content.experiences.empty')} />}
        {can('nature:read') && <MiniList title={t('nav.nature')} resource="nature" to="/nature" items={nature.data?.items} loading={nature.isLoading} empty={t('content.nature.empty')} />}
      </div>
    </>
  );
}

/** Home by role (B3): admins -> C-01; gov_viewer -> V-01; organizer -> O-01; partner / guide -> H-00 / H-01. */
export default function HomePage() {
  const { t } = useTranslation();
  const { isAdmin, isGov, hasRole } = useAuth();
  if (isAdmin) return <Dashboard />;
  if (isGov) return <Dashboard readOnly />;
  if (hasRole('organizer')) return <OrganizerHome />;
  if (hasRole('partner', 'guide')) return <PartnerHome />;
  return <EmptyState title={t('home.noRole')} body={t('home.noRoleBody')} />;
}
