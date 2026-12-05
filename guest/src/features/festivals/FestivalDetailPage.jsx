import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CalendarBlank, MapPin, UsersThree, Flag, MapTrifold, MapPinArea, WarningOctagon, X, CaretDown, Sparkle, Car, PersonSimpleWalk, Wheelchair } from '@phosphor-icons/react';
import { Button, Pill } from '../../ui';
import { api } from '../../lib/api';
import { useFormat, tashkentParts, todayTashkent } from '../../lib/format';
import { getPrefs } from '../../lib/prefs';
import { KEYS, read, write } from '../../lib/storage';
import { useAddToPlan } from '../../lib/plan';
import { FavoriteButton } from '../../components/FavoriteButton';
import { HeroBar, PageError, DetailSkeleton } from '../../components/layout';
import { CoverArt, NextDestinationCard, SectionHeader } from '../../components/cards';
import { EventPill, PriceText, SourceBlock, FallbackNote, TashkentTimeHint } from '../../components/truth';
import { TrustBadge } from '../../ui/feedback';
import { DirectionsSheet } from '../../components/sheets/DirectionsSheet';
import { LanguageSheet } from '../../components/sheets/LanguageSheet';
import { PersonalizeSheet } from '../../components/sheets/PersonalizeSheet';
import { LOCALE_NAMES } from '../../i18n';
import { features } from '../../config/features';
import { livePoll, useFestivalLive } from '../../lib/festivalLive';
import { AlertBanners, ParkingBadge, UpdatedAgo, useAlerts } from '../../components/festival';
import { useSeo } from '../../lib/seo';

/** A4 · live parking lots (GET /parking?festivalId): status chip, capacity, "Yangilandi", "Xaritada". */
function ParkingRows({ lots, mapHref }) {
  const { t } = useTranslation();
  return lots.map((p) => (
    <li key={p.id} className="flex items-start gap-3 px-4 py-3">
      <Car size={20} className="mt-0.5 shrink-0 text-label-secondary" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-subhead font-medium">{p.name}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5"><ParkingBadge status={p.status} />{p.capacity != null && <span className="text-footnote text-label-secondary">{t('live.parking.capacity', { count: p.capacity })}</span>}</p>
        <UpdatedAgo at={p.updatedAt} />
      </div>
      {mapHref && p.coords && <Button size="s" variant="tinted" to={`${mapHref}?parking=${p.id}`}>{t('live.parking.onMap')}</Button>}
    </li>
  ));
}

/** G-08 · Transport va parking — rows only for known values; the whole block hides when nothing is known. */
function Practical({ practical, lots = [], mapHref }) {
  const { t } = useTranslation();
  const p = practical || {};
  const rows = [];
  if (p.parking) {
    const cap = p.parking.capacity ? `${p.parking.capacity.isEstimate ? '≈' : ''}${t('festival.parkingCapacity', { count: p.parking.capacity.value })}` : null;
    rows.push({ icon: Car, label: t('festival.parking'), value: [p.parking.text, cap].filter(Boolean).join(' · ') });
  }
  if (p.walkFromCenter) {
    const w = p.walkFromCenter;
    rows.push({ icon: PersonSimpleWalk, label: t('festival.walkFromCenter'), value: [w.minutes != null && t('festival.minutes', { count: w.minutes }), w.meters != null && (w.meters >= 1000 ? `${(w.meters / 1000).toFixed(1)} km` : `${w.meters} m`)].filter(Boolean).join(' · ') });
  }
  if (p.accessibility) rows.push({ icon: Wheelchair, label: t('festival.accessibility'), value: p.accessibility });
  if (!rows.length && !lots.length) return null;
  return (
    <section aria-labelledby="practical-title">
      <h2 id="practical-title" className="mb-2 text-title3">{t('festival.practical')}</h2>
      <ul className="card divide-y divide-separator">
        {rows.map((r) => (
          <li key={r.label} className="flex items-start gap-3 px-4 py-3">
            <r.icon size={20} className="mt-0.5 shrink-0 text-label-secondary" aria-hidden />
            <div className="min-w-0"><p className="text-footnote text-label-secondary">{r.label}</p><p className="text-subhead">{r.value}</p></div>
          </li>
        ))}
        <ParkingRows lots={lots} mapHref={mapHref} />
      </ul>
    </section>
  );
}

/** G-00 ribbon (first QR visit): "Namangan 365 ga xush kelibsiz · O‘zbekcha ▾ · ✕". */
export function WelcomeRibbon() {
  const { t, i18n } = useTranslation();
  const [hidden, setHidden] = useState(Boolean(read(KEYS.welcomeDismissed)));
  const [lang, setLang] = useState(false);
  const [ask, setAsk] = useState(false);
  const [personalize, setPersonalize] = useState(false);
  useState(() => {
    if (!getPrefs() && !read(KEYS.personalizeDismissed)) setTimeout(() => setAsk(true), 3000);
  });
  return (
    <>
      {!hidden && (
        <div className="glass safe-top fixed inset-x-0 top-0 z-30 mx-auto flex max-w-[430px] items-center gap-2 rounded-b-md px-4 py-2 text-footnote">
          <span className="min-w-0 flex-1 truncate">{t('qr.welcome')}</span>
          <button type="button" className="inline-flex min-h-11 items-center gap-1 font-semibold text-tint-text" onClick={() => setLang(true)}>
            {LOCALE_NAMES[i18n.language]} <CaretDown size={12} weight="bold" aria-hidden />
          </button>
          <button type="button" aria-label={t('common.close')} className="flex h-11 w-11 items-center justify-center" onClick={() => { write(KEYS.welcomeDismissed, '1'); setHidden(true); }}>
            <X size={16} weight="bold" aria-hidden />
          </button>
        </div>
      )}
      {ask && (
        <div className="card fixed inset-x-4 z-30 mx-auto flex max-w-[398px] items-center gap-3 p-3 shadow-e2" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 136px)' }}>
          <Sparkle size={20} weight="fill" className="shrink-0 text-tint-text" aria-hidden />
          <span className="min-w-0 flex-1 text-subhead">{t('qr.personalizeAsk')}</span>
          <Button size="s" variant="tinted" onClick={() => { setAsk(false); setPersonalize(true); }}>{t('common.yes')}</Button>
          <button type="button" aria-label={t('common.close')} className="flex h-11 w-8 items-center justify-center text-label-secondary" onClick={() => { write(KEYS.personalizeDismissed, '1'); setAsk(false); }}>
            <X size={16} weight="bold" aria-hidden />
          </button>
        </div>
      )}
      <LanguageSheet open={lang} onClose={() => setLang(false)} />
      <PersonalizeSheet open={personalize} onClose={() => setPersonalize(false)} />
    </>
  );
}

function SessionRow({ s, highlight }) {
  const { t } = useTranslation();
  const f = useFormat();
  return (
    <li className={highlight ? 'bg-module-festival-bg p-4' : 'flex gap-4 px-4 py-3'}>
      {highlight ? (
        <>
          <div className="flex items-center gap-2 text-caption1"><Pill tone="festival" dot pulse>{t('event.live')}</Pill>{s.stage && <span className="text-label-secondary">{s.stage}</span>}</div>
          <p className="mt-1 text-headline"><span className="tnum">{f.time(s.startAt)}</span> · {s.title}</p>
        </>
      ) : (
        <>
          <span className="w-12 shrink-0">
            <span className="tnum block text-subhead font-semibold text-module-festival">{f.time(s.startAt)}</span>
            {tashkentParts(s.startAt).date !== todayTashkent() && <span className="block text-caption2 text-label-secondary">{f.date(s.startAt, { short: true })}</span>}
          </span>
          <span className="min-w-0">
            <span className="block text-body">{s.title}</span>
            <span className="block text-footnote text-label-secondary">{[s.stage, s.location?.title].filter(Boolean).join(' · ')}</span>
          </span>
        </>
      )}
    </li>
  );
}

/** G-08 · Festival detail — live / upcoming / archived / cancelled. */
export default function FestivalDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const f = useFormat();
  const location = useLocation();
  const [more, setMore] = useState(false);
  const [directions, setDirections] = useState(false);
  const { add, pendingId } = useAddToPlan();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['festival', id], queryFn: () => api.get(`/festivals/${id}`) });
  // Festival First (flag): live alerts + parking while the festival is not over
  const liveFid = features.festivalZones && data && !['finished', 'cancelled'].includes(data.phase) ? data.id : null;
  const connected = useFestivalLive(liveFid);
  const alerts = useAlerts(liveFid, { connected, enabled: Boolean(liveFid) });
  const lots = useQuery({
    queryKey: ['parking', liveFid],
    queryFn: () => api.get('/parking', { festivalId: liveFid }),
    enabled: Boolean(liveFid),
    refetchInterval: livePoll(connected),
  });

  useSeo({ title: data?.title, description: data?.summary || data?.description, image: data?.coverUrl });
  if (isLoading) return <DetailSkeleton />;
  if (error) return <PageError error={error} onRetry={refetch} />;

  const fest = data;
  const archived = fest.phase === 'finished';
  const cancelled = fest.phase === 'cancelled';
  const after = fest.afterFestival;
  // F05: order and title come from the API ("programme_over" in the evening of a live festival: dinner first)
  const afterCards = after ? (after.order || ['quest', 'food', 'experience', 'tomorrowNature']).map((k) => after[k]).filter(Boolean) : [];
  const nowSessions = fest.sessions?.now || [];
  const upcoming = fest.sessions?.upcoming || [];

  return (
    <article>
      {location.state?.fromQr && <WelcomeRibbon />}
      <div className="relative">
        <CoverArt item={fest} className="aspect-[4/5] max-h-[62dvh] w-full" rounded="rounded-none" iconSize={120} overlay eager />
        <HeroBar title={fest.title} fallback="/festivals" extra={<FavoriteButton type="festival" item={fest} queryKey={['festival', id]} />} />
        <div className="absolute bottom-4 left-4"><EventPill festival={fest} light /></div>
      </div>

      <div className="px-screen flex flex-col gap-6 pt-5">
        <FallbackNote show={data.localeFallback} />
        {liveFid && <AlertBanners alerts={alerts.data?.items} />}
        {cancelled && (
          <div role="alert" className="flex gap-3 rounded-md bg-status-danger-bg p-4 text-status-danger">
            <WarningOctagon size={24} weight="fill" className="shrink-0" aria-hidden />
            <div>
              <p className="text-headline">{t('festival.cancelledTitle')}</p>
              {fest.cancelReason && <p className="mt-1 text-subhead">{fest.cancelReason}</p>}
            </div>
          </div>
        )}

        <header className="flex flex-col gap-2">
          <h1 className="text-title1">{archived ? `${fest.title} · ${t('festival.archiveYear', { year: new Date(fest.startAt).getFullYear() })}` : fest.title}</h1>
          <p className="flex items-start gap-2 text-subhead"><CalendarBlank size={18} className="mt-0.5 shrink-0 text-label-secondary" aria-hidden />
            <span>{f.dateRange(fest.startAt, fest.endAt)} · <span className="tnum">{f.time(fest.startAt)}–{f.time(fest.endAt)}</span> <TashkentTimeHint /></span>
          </p>
          {fest.datesAreEstimate && <p className="rounded-md bg-status-warning-bg p-3 text-footnote text-status-warning">{t('festival.datesEstimateNote')}</p>}
          {fest.venue && (
            <Link to={`/places/${fest.venue.slug}`} className="flex items-start gap-2 text-subhead"><MapPin size={18} className="mt-0.5 shrink-0 text-label-secondary" aria-hidden />{fest.venue.title}{fest.region ? `, ${fest.region.name}` : ''}</Link>
          )}
          {fest.organizer && <p className="flex items-start gap-2 text-subhead"><UsersThree size={18} className="mt-0.5 shrink-0 text-label-secondary" aria-hidden />{fest.organizer.name}</p>}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-subhead"><PriceText price={fest.price} /><TrustBadge trust={fest.trust} /></p>
        </header>

        {archived || cancelled ? (
          <Button block size="l" to="/festivals">{t('festival.seeNext')}</Button>
        ) : (
          <div className="flex flex-col gap-2">
            {after?.quest && <Button block size="l" icon={Flag} to={`/quests/${after.quest.id}`}>{t('festival.startQuest')}</Button>}
            {liveFid ? (
              <div className="flex gap-2">
                <Button size="l" className="flex-1" variant={after?.quest ? 'tinted' : 'filled'} icon={MapPinArea} to={`/festivals/${id}/map`}>{t('live.map.open')}</Button>
                <Button size="l" className="flex-1" variant="tinted" icon={MapTrifold} onClick={() => setDirections(true)}>{t('festival.directions')}</Button>
              </div>
            ) : <Button block size="l" variant={after?.quest ? 'tinted' : 'filled'} icon={MapTrifold} onClick={() => setDirections(true)}>{t('festival.directions')}</Button>}
          </div>
        )}

        {!archived && !cancelled && (nowSessions.length > 0 || upcoming.length > 0) && (
          <section aria-labelledby="stage-title">
            <SectionHeader id="stage-title" title={t(nowSessions.length ? 'festival.onStageNow' : 'festival.onStage')} to={`/festivals/${id}/program`} linkLabel={t('festival.fullProgram')} />
            <ul className="card overflow-hidden [&>li+li]:border-t [&>li+li]:border-separator">
              {nowSessions.map((s) => <SessionRow key={s.id} s={s} highlight />)}
              {upcoming.map((s) => <SessionRow key={s.id} s={s} />)}
            </ul>
          </section>
        )}
        {(archived || cancelled || (!nowSessions.length && !upcoming.length)) && fest.sessions?.all?.length > 0 && (
          <Link to={`/festivals/${id}/program`} className="text-subhead font-semibold text-tint-text">{t('festival.fullProgram')} →</Link>
        )}

        {fest.description && (
          <section>
            <p className={more ? 'whitespace-pre-line text-body-long' : 'line-clamp-3 text-body-long'}>{fest.description}</p>
            {!more && <button type="button" onClick={() => setMore(true)} className="min-h-11 font-semibold text-tint-text">{t('common.more')}</button>}
          </section>
        )}

        <Practical practical={fest.practical} lots={liveFid ? lots.data?.items || [] : []} mapHref={liveFid ? `/festivals/${id}/map` : null} />

        {afterCards.length > 0 && (
          <section aria-labelledby="after-title">
            <SectionHeader id="after-title" title={after.title || t('festival.after')} to="/next" linkLabel={t('common.all')} />
            <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-4 md:-mx-5 md:px-5">
              {afterCards.map((item) => <NextDestinationCard key={`${item.type}-${item.id}`} item={item} className={afterCards.length > 1 ? 'w-[85%] shrink-0 snap-start' : 'w-full'} onAddToPlan={(i) => add(i, i === after.tomorrowNature ? { date: after.tomorrowNature.date } : undefined)} adding={pendingId === item.id} />)}
            </div>
          </section>
        )}

        <SourceBlock trust={fest.trust} entityType="festival" entityId={fest.id} />
      </div>
      <DirectionsSheet item={fest} open={directions} onClose={() => setDirections(false)} />
    </article>
  );
}
