import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { WarningCircle, CalendarX } from '@phosphor-icons/react';
import { features } from '../../config/features';
import { useFestivalLive } from '../../lib/festivalLive';
import { Chip, ChipRow, EmptyState, Pill, Segmented } from '../../ui';
import { cn } from '../../lib/cn';
import { api } from '../../lib/api';
import { useFormat, tashkentParts, todayTashkent } from '../../lib/format';
import { InlineBar, PageError, ListSkeleton } from '../../components/layout';
import { TashkentTimeHint } from '../../components/truth';

const LIVE = features.festivalZones;
const RANK = { live: 0 }; // "Hozir" rows first, the rest keep time order

/** A3 · displayStatus badge: Rejada · Hozir (green, pulsing) · Tugadi · Ko‘chirildi · Bekor qilindi (+ reason). */
function StatusBadges({ s }) {
  const { t } = useTranslation();
  if (!LIVE) {
    return (
      <>
        {s.isNow && <Pill tone="festival" dot pulse>{t('event.live')}</Pill>}
        {s.status === 'changed' && <Pill tone="warning" icon={WarningCircle}>{t('festival.timeChanged')}</Pill>}
        {s.status === 'cancelled' && <Pill tone="danger">{t('event.cancelled')}</Pill>}
      </>
    );
  }
  const d = s.displayStatus || 'scheduled';
  const tone = { live: 'success', postponed: 'warning', cancelled: 'danger' }[d] || 'neutral';
  return (
    <>
      <Pill tone={tone} dot={d === 'live'} pulse={d === 'live'}>{t(`live.program.${d}`)}</Pill>
      {s.changed && d !== 'cancelled' && <Pill tone="warning" icon={WarningCircle}>{t('festival.timeChanged')}</Pill>}
      {s.reason && ['postponed', 'cancelled'].includes(d) && <span className="w-full text-footnote text-label-secondary">{t('live.program.reason', { reason: s.reason })}</span>}
    </>
  );
}

/** G-09 · Festival dasturi — day segments, stage chips, live rows on top, displayStatus marks (GET /festivals/:id/events). */
export default function FestivalProgramPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const f = useFormat();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['festival', id], queryFn: () => api.get(`/festivals/${id}`) });
  const connected = useFestivalLive(LIVE ? data?.id : null);
  const ev = useQuery({
    queryKey: ['festival-events', id],
    queryFn: () => api.get(`/festivals/${id}/events`),
    enabled: LIVE,
    // displayStatus moves with the clock: refresh each minute even while SSE is up
    refetchInterval: connected ? 60000 : 30000,
  });
  const sessions = useMemo(() => (LIVE ? ev.data?.items : data?.sessions?.all) || [], [ev.data, data]);
  const days = useMemo(() => [...new Set(sessions.map((s) => tashkentParts(s.startAt).date))].sort(), [sessions]);
  const stages = useMemo(() => [...new Set(sessions.map((s) => s.stage).filter(Boolean))], [sessions]);
  const [day, setDay] = useState(null);
  const [stage, setStage] = useState(null);
  const today = todayTashkent();
  const activeDay = day || (days.includes(today) ? today : days[0]);
  const visible = sessions
    .filter((s) => tashkentParts(s.startAt).date === activeDay && (!stage || s.stage === stage))
    .sort((a, b) => (RANK[a.displayStatus] ?? 1) - (RANK[b.displayStatus] ?? 1));
  const loading = isLoading || (LIVE && ev.isLoading);

  if (error || ev.error) return <PageError error={error || ev.error} onRetry={() => { refetch(); ev.refetch(); }} />;
  return (
    <div>
      <InlineBar title={data?.title || t('festival.fullProgram')} fallback={`/festivals/${id}`} />
      <div className="px-screen flex flex-col gap-4">
        {loading ? <ListSkeleton /> : sessions.length === 0 ? (
          <EmptyState icon={CalendarX} title={t('festival.noProgram')} />
        ) : (
          <>
            {days.length > 1 && (
              <div className="no-scrollbar -mx-4 overflow-x-auto px-4">
                <Segmented label={t('festival.days')} value={activeDay} onChange={setDay} options={days.map((d) => ({ value: d, label: f.date(d, { short: true }) }))} />
              </div>
            )}
            {stages.length > 1 && (
              <ChipRow label={t('festival.stages')}>
                <Chip selected={!stage} onClick={() => setStage(null)}>{t('common.all')}</Chip>
                {stages.map((s) => <Chip key={s} selected={stage === s} onClick={() => setStage(stage === s ? null : s)}>{s}</Chip>)}
              </ChipRow>
            )}
            <TashkentTimeHint />
            <ul className="card overflow-hidden [&>li+li]:border-t [&>li+li]:border-separator">
              {visible.map((s) => {
                const d = LIVE ? s.displayStatus : s.isNow ? 'live' : s.status === 'cancelled' ? 'cancelled' : null;
                return (
                  <li key={s.id} className={cn('flex gap-4 px-4 py-3', d === 'live' && 'bg-status-success-bg', d === 'completed' && 'opacity-50', d === 'cancelled' && 'opacity-60')}>
                    <span className="tnum w-24 shrink-0 text-subhead font-semibold text-module-festival">{f.time(s.startAt)}–{f.time(s.endAt)}</span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-body', d === 'cancelled' && 'line-through')}>{s.title}</span>
                      <span className="block text-footnote text-label-secondary">{[s.stage, s.location?.title].filter(Boolean).join(' · ')}</span>
                      <span className="mt-1 flex flex-wrap gap-1.5"><StatusBadges s={s} /></span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
