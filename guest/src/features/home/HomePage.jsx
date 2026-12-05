import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { QrCode, UserCircle, MapPin, CaretDown, Sparkle, X, Confetti, Flag, Compass, Mountains, ArrowRight, MagnifyingGlass } from '@phosphor-icons/react';
import { Button, IconButton, ProgressRing, Skeleton, ListGroup, ListRow, Sheet } from '../../ui';
import { api } from '../../lib/api';
import { useActiveQuest, useItinerary, useQuest, useRegions } from '../../lib/queries';
import { useFormat, todayTashkent, addDays } from '../../lib/format';
import { getPrefs, prefsPayload } from '../../lib/prefs';
import { KEYS, read, write, readJson, writeJson } from '../../lib/storage';
import { useGeolocation } from '../../lib/geo';
import { useAddToPlan } from '../../lib/plan';
import { LargeTitle, ErrorCard } from '../../components/layout';
import { HeroCard, NextDestinationCard, SectionHeader, CatalogTile, CatalogRow } from '../../components/cards';
import { PersonalizeSheet } from '../../components/sheets/PersonalizeSheet';
import { MODULES } from '../../components/meta';
import { features } from '../../config/features';
import { useFestivalLive } from '../../lib/festivalLive';
import { AlertBanners, useAlerts } from '../../components/festival';

function useRegion() {
  const [region, setRegion] = useState(() => readJson(KEYS.region, null));
  const update = (r) => {
    writeJson(KEYS.region, r);
    setRegion(r);
  };
  return [region, update];
}

function RegionSheet({ open, onClose, value, onChange }) {
  const { t } = useTranslation();
  const { data: regions } = useRegions();
  return (
    <Sheet open={open} onClose={onClose} title={t('home.region')} detent="large">
      <ListGroup>
        <div role="radiogroup" aria-label={t('home.region')}>
          <ListRow title={t('home.allRegions')} selected={!value} onClick={() => { onChange(null); onClose(); }} />
          {(regions || []).map((r) => (
            <ListRow key={r.id} title={r.name} selected={value?.slug === r.slug} onClick={() => { onChange({ slug: r.slug, name: r.name }); onClose(); }} />
          ))}
        </div>
      </ListGroup>
    </Sheet>
  );
}

function ContinueCard({ quest }) {
  const { t } = useTranslation();
  const { data } = useQuest(quest.id);
  const next = data?.nextCheckpoint;
  const p = quest.progress;
  return (
    <section className="card p-4" aria-label={t('home.continue')}>
      <div className="flex items-center gap-3">
        <ProgressRing value={p.done} total={p.total} size={56} label={t('quest.progressLabel', { done: p.done, total: p.total })} />
        <div className="min-w-0 flex-1">
          <p className="text-caption1 font-semibold uppercase text-module-quest">{t('home.activeQuest')}</p>
          <h2 className="truncate text-headline">{quest.title}</h2>
          {next?.location && (
            <p className="truncate text-footnote text-label-secondary">
              {t('journey.next', { title: next.location.title })}
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button className="flex-1" to={`/quests/${quest.id}`}>{t('home.continueCta')}</Button>
        <Button variant="tinted" icon={QrCode} to="/scan">{t('journey.scan')}</Button>
      </div>
    </section>
  );
}

function PlanTodayCard({ itinerary }) {
  const { t } = useTranslation();
  const today = todayTashkent();
  const day = itinerary.dayPlans.find((d) => d.date === today);
  if (!day || !day.stops.length) return null;
  return (
    <Link to="/plan" className="card pressable flex items-center gap-3 p-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-tint-fill text-on-tint"><Compass size={24} weight="fill" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-caption1 font-semibold uppercase text-tint-text">{t('home.planToday')}</span>
        <span className="block truncate text-headline">{t('plan.stopsCount', { count: day.stops.length })}</span>
        <span className="block truncate text-footnote text-label-secondary">{day.stops[0].item?.title}</span>
      </span>
      <ArrowRight size={20} className="text-label-secondary" aria-hidden />
    </Link>
  );
}

const MODULE_TILES = [
  { key: 'festival', to: '/festivals', icon: Confetti },
  { key: 'quest', to: '/quests', icon: Flag },
  { key: 'experience', to: '/experiences', icon: Compass },
  { key: 'nature', to: '/nature', icon: Mountains },
];

/** G-01 · Bugun — finite feed that answers "what now, and where next?" */
export default function HomePage() {
  const { t } = useTranslation();
  const f = useFormat();
  const navigate = useNavigate();
  const [region, setRegion] = useRegion();
  const [regionOpen, setRegionOpen] = useState(false);
  const [personalizeOpen, setPersonalizeOpen] = useState(false);
  const [prefsVersion, setPrefsVersion] = useState(0);
  const activeQuest = useActiveQuest();
  const { data: itinerary } = useItinerary();
  const { coords } = useGeolocation();
  const { add, pendingId } = useAddToPlan();
  const regionSlug = region?.slug;
  const tomorrow = addDays(todayTashkent(), 1);

  const festivals = useQuery({ queryKey: ['festivals', regionSlug], queryFn: () => api.get('/festivals', { region: regionSlug, limit: 10 }) });
  const next = useQuery({
    queryKey: ['next', 'home', regionSlug, coords?.lat, coords?.lng, prefsVersion],
    queryFn: () => api.post('/recommendations/next', { ...prefsPayload(), ...(coords || {}), region: regionSlug, limit: 3 }),
  });
  const experiences = useQuery({ queryKey: ['experiences', 'home', regionSlug], queryFn: () => api.get('/experiences', { region: regionSlug, limit: 6 }) });
  const nature = useQuery({ queryKey: ['nature', 'tomorrow', regionSlug, tomorrow], queryFn: () => api.get('/nature', { region: regionSlug, date: tomorrow, limit: 2 }) });

  const showPersonalize = !getPrefs() && !read(KEYS.personalizeDismissed);
  const subtitle = `${f.date(new Date().toISOString(), { weekday: true })} · ${region?.name || 'Namangan'}`;
  const sortedFestivals = [...(festivals.data?.items || [])].sort((a, b) => Number(b.isLive) - Number(a.isLive));
  // A2: alerts of the festival happening now (+ region / city-wide), otherwise city-wide only
  const liveFid = features.festivalZones && festivals.isSuccess ? sortedFestivals.find((x) => x.isLive)?.id || null : null;
  const connected = useFestivalLive(liveFid);
  const alerts = useAlerts(liveFid, { connected, enabled: features.festivalZones && festivals.isSuccess });

  return (
    <div>
      <LargeTitle
        title={t('tabs.today')}
        subtitle={subtitle.charAt(0).toUpperCase() + subtitle.slice(1)}
        actions={(
          <>
            <IconButton icon={QrCode} label={t('scan.title')} to="/scan" />
            <IconButton icon={UserCircle} label={t('profile.title')} to="/profile" variant="plain" size={30} />
          </>
        )}
      />

      <div className="px-screen flex flex-col gap-8">
        {features.festivalZones && alerts.data?.items?.length > 0 && <AlertBanners alerts={alerts.data.items} className="-mb-4" />}
        <div>
          <button type="button" onClick={() => navigate('/explore?focus=1')} className="flex h-13 w-full items-center gap-3 rounded-full bg-fill-secondary px-4 text-left text-callout text-label-secondary">
            <MagnifyingGlass size={20} aria-hidden /> {t('home.searchPlaceholder')}
          </button>
          <button type="button" onClick={() => setRegionOpen(true)} className="mt-1 inline-flex min-h-11 items-center gap-1 text-footnote font-semibold text-tint-text">
            <MapPin size={16} aria-hidden /> {region?.name || t('home.allRegions')} <CaretDown size={12} weight="bold" aria-hidden />
          </button>
        </div>

        {(activeQuest || (itinerary && itinerary.dayPlans)) && (
          <div className="-mt-4 flex flex-col gap-3">
            {activeQuest && <ContinueCard quest={activeQuest} />}
            {!activeQuest && itinerary?.dayPlans && <PlanTodayCard itinerary={itinerary} />}
          </div>
        )}

        {showPersonalize && (
          <section className="card relative -mt-4 p-4">
            <button type="button" aria-label={t('common.close')} onClick={() => { write(KEYS.personalizeDismissed, '1'); setPrefsVersion((v) => v + 1); }} className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center text-label-secondary">
              <X size={16} weight="bold" aria-hidden />
            </button>
            <p className="flex items-center gap-1.5 text-footnote font-semibold text-tint-text"><Sparkle size={14} weight="fill" aria-hidden />{t('home.personalizeEyebrow')}</p>
            <h2 className="mt-1 pr-8 text-headline">{t('home.personalizeTitle')}</h2>
            <Button className="mt-3" variant="tinted" size="s" onClick={() => setPersonalizeOpen(true)}>{t('home.personalizeCta')}</Button>
          </section>
        )}

        {(festivals.isLoading || sortedFestivals.length > 0) && (
          <section aria-labelledby="now-title">
            <SectionHeader id="now-title" title={t('home.nowInNamangan')} to="/festivals" />
            <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 md:-mx-5 md:px-5">
              {festivals.isLoading
                ? [0, 1].map((i) => <Skeleton key={i} className="aspect-[4/5] w-[78%] max-w-[300px] shrink-0" rounded="rounded-xl" />)
                : sortedFestivals.map((item) => <HeroCard key={item.id} item={item} />)}
            </div>
          </section>
        )}
        {festivals.isError && <ErrorCard error={festivals.error} onRetry={festivals.refetch} />}

        <section aria-labelledby="next-title">
          <SectionHeader id="next-title" title={t('next.title')} to="/next" />
          {next.isLoading && <div className="flex flex-col gap-3">{[0, 1].map((i) => <Skeleton key={i} className="h-40 w-full" rounded="rounded-lg" />)}</div>}
          {next.isError && <ErrorCard error={next.error} onRetry={next.refetch} />}
          {next.data && (
            <div className="flex flex-col gap-3">
              {next.data.items.map((item) => <NextDestinationCard key={item.id} item={item} onAddToPlan={add} adding={pendingId === item.id} />)}
              {!next.data.items.length && <p className="card p-4 text-subhead text-label-secondary">{t('next.empty')}</p>}
              {next.data.sponsored?.length > 0 && (
                <div className="mt-2 flex flex-col gap-3" aria-label={t('next.partnerOffers')}>
                  <h3 className="text-footnote font-semibold uppercase text-label-secondary">{t('next.partnerOffers')}</h3>
                  {next.data.sponsored.map((item) => <NextDestinationCard key={item.id} item={item} onAddToPlan={add} adding={pendingId === item.id} />)}
                </div>
              )}
            </div>
          )}
        </section>

        <section aria-labelledby="modules-title">
          <SectionHeader id="modules-title" title={t('home.modules')} />
          <div className="grid grid-cols-2 gap-3">
            {MODULE_TILES.map(({ key, to, icon: Icon }) => (
              <Link key={key} to={to} className="card pressable flex flex-col gap-2 p-3.5">
                <span className={`flex h-7 w-7 items-center justify-center rounded-[8px] ${MODULES[key].text}`} style={{ background: MODULES[key].bg }}><Icon size={17} aria-hidden /></span>
                <span className="text-headline">{t(`module.${key}s`)}</span>
              </Link>
            ))}
          </div>
        </section>

        {experiences.data?.items?.length > 0 && (
          <section aria-labelledby="routes-title">
            <SectionHeader id="routes-title" title={t('home.readyRoutes')} to="/experiences" />
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 md:-mx-5 md:px-5">
              {experiences.data.items.map((item) => <CatalogTile key={item.id} item={item} />)}
            </div>
          </section>
        )}

        {nature.data?.items?.length > 0 && (
          <section aria-labelledby="tomorrow-title">
            <SectionHeader id="tomorrow-title" title={t('home.forTomorrow')} to="/nature" />
            <div className="flex flex-col gap-3">{nature.data.items.map((item) => <CatalogRow key={item.id} item={item} />)}</div>
          </section>
        )}

        {/* AI card: gradient stroke only (design.md module/ai — never on text) */}
        <Link to="/plan/new" className="pressable block rounded-lg p-[2px]" style={{ background: 'linear-gradient(135deg, #3CC6CF, #8C87FF, #FF6FA0)' }}>
          <span className="block rounded-[18px] bg-bg-tertiary p-4">
            <span className="flex items-center gap-2 text-title3"><Sparkle size={20} className="text-module-quest" aria-hidden />{t('home.plannerTitle')}</span>
            <span className="mt-2 block text-subhead text-label-secondary">{t('home.plannerBody')}</span>
            <span className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-tint-bg px-4 text-subhead font-semibold text-tint-text"><Sparkle size={16} aria-hidden />{t('home.plannerCta')}</span>
          </span>
        </Link>

        <p className="pb-2 text-center text-subhead text-label-secondary">
          {t('home.end')}{' '}
          <Link to="/explore" className="font-semibold text-tint-text">{t('home.endLink')} →</Link>
        </p>
      </div>

      <RegionSheet open={regionOpen} onClose={() => setRegionOpen(false)} value={region} onChange={setRegion} />
      <PersonalizeSheet open={personalizeOpen} onClose={() => setPersonalizeOpen(false)} onSaved={() => setPrefsVersion((v) => v + 1)} />
    </div>
  );
}
