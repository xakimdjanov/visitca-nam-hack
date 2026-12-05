import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  MapTrifold, Flag, CaretRight, CaretDown, MapPin, Bus, Clock, Coins, Wheelchair, CalendarPlus, Phone,
} from '@phosphor-icons/react';
import { Button, TrustBadge, useToast } from '../../ui';
import { api } from '../../lib/api';
import { useFormat } from '../../lib/format';
import { useAddToPlan } from '../../lib/plan';
import { FavoriteButton } from '../../components/FavoriteButton';
import { HeroBar, PageError, DetailSkeleton } from '../../components/layout';
import { CoverArt, NextDestinationCard, SectionHeader } from '../../components/cards';
import { OpenPill, PriceText, SourceBlock, FallbackNote, InfoStrip } from '../../components/truth';
import { Description, WeeklyHours, MediaStrip } from '../../components/detail';
import { cn } from '../../lib/cn';
import { DirectionsSheet } from '../../components/sheets/DirectionsSheet';
import { WelcomeRibbon } from '../festivals/FestivalDetailPage';
import { useSeo } from '../../lib/seo';

function InfoRow({ icon: Icon, label, children, action, muted }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <Icon size={22} className="mt-2 shrink-0 text-label-secondary" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-caption1 text-label-secondary">{label}</p>
        <div className={cn('text-body', muted && 'text-label-secondary')}>{children}</div>
      </div>
      {action}
    </div>
  );
}

/** G-10 "Amaliy ma’lumot": address (copy), transport, hours (expand), price, accessibility — unknown shown honestly. */
function PracticalInfo({ place }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const hours = place.weeklyHours;
  const wheelchair = place.accessibility?.wheelchair;
  const transport = Array.isArray(place.transport) ? place.transport.join(' · ') : place.transport;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(place.address);
      toast.show({ type: 'success', text: t('place.copied') });
    } catch { /* clipboard unavailable (insecure context) */ }
  };
  return (
    <section aria-labelledby="practical-title">
      <h2 id="practical-title" className="mb-3 text-title2">{t('place.practical')}</h2>
      <div className="card divide-y divide-separator">
        <InfoRow icon={MapPin} label={t('place.address')} muted={!place.address} action={place.address && navigator.clipboard && <button type="button" onClick={copy} className="min-h-11 px-1 text-subhead font-semibold text-tint-text">{t('place.copy')}</button>}>
          {place.address || t('place.addressUnknown')}
        </InfoRow>
        {place.phone && (
          <InfoRow icon={Phone} label={t('place.phone')} action={<a href={`tel:${place.phone.replace(/[^\d+]/g, '')}`} className="flex min-h-11 items-center px-1 text-subhead font-semibold text-tint-text">{t('place.call')}</a>}>
            <a href={`tel:${place.phone.replace(/[^\d+]/g, '')}`} className="tnum">{place.phone}</a>
          </InfoRow>
        )}
        <InfoRow icon={Bus} label={t('place.transport')} muted={!transport}>{transport || t('place.transportUnknown')}</InfoRow>
        <InfoRow
          icon={Clock}
          label={t('place.hours')}
          muted={!hours?.length}
          action={hours?.length > 0 && (
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t('place.hours')} className="flex h-11 w-9 items-center justify-center text-label-secondary">
              <CaretDown size={18} className={cn('transition', open && 'rotate-180')} aria-hidden />
            </button>
          )}
        >
          {hours?.length ? <OpenPill hours={place.hours} /> : t('trust.hoursUnknown')}
        </InfoRow>
        {open && hours?.length > 0 && <div className="px-4 pb-3"><WeeklyHours hours={hours} /></div>}
        <InfoRow icon={Coins} label={t('place.price')}><PriceText price={place.price} /></InfoRow>
        <InfoRow icon={Wheelchair} label={t('place.access')} muted={wheelchair == null}>
          {wheelchair === true ? t('place.wheelchairYes') : wheelchair === false ? t('place.wheelchairNo') : t('place.accessibilityUnknown')}
        </InfoRow>
      </div>
      {place.hours?.seasonalNote && <p className="mt-2 px-1 text-footnote text-label-secondary">{place.hours.seasonalNote}</p>}
    </section>
  );
}

/** G-10 · Joy kartochkasi — hours, price, trust, quests that pass here, next destinations. */
export default function PlaceDetailPage() {
  const { slug } = useParams();
  const { t } = useTranslation();
  const f = useFormat();
  const location = useLocation();
  const [directions, setDirections] = useState(false);
  const { add, pendingId } = useAddToPlan();
  const { data: place, isLoading, error, refetch } = useQuery({ queryKey: ['place', slug], queryFn: () => api.get(`/places/${slug}`) });

  useSeo({ title: place?.title, description: place?.summary || place?.description, image: place?.coverUrl });
  if (isLoading) return <DetailSkeleton />;
  if (error) return <PageError error={error} onRetry={refetch} />;

  const priceUnknown = !place.price || place.price.status === 'unknown';
  return (
    <article className="pb-28">
      {location.state?.fromQr && <WelcomeRibbon />}
      <div className="relative">
        <CoverArt item={place} className="aspect-[4/3] w-full" rounded="rounded-none" iconSize={96} eager />
        <HeroBar title={place.title} fallback="/explore" extra={<FavoriteButton type="place" item={place} queryKey={['place', slug]} />} />
      </div>
      <div className="px-screen flex flex-col gap-6 pt-5">
        <FallbackNote show={place.localeFallback} />
        <header className="flex flex-col gap-2">
          <p className="text-footnote font-semibold uppercase text-module-place">{t(`cat.${place.category}`, { defaultValue: t('module.place') })}{place.region ? ` · ${place.region.name}` : ''}</p>
          <h1 className="text-title1">{place.title}</h1>
          {place.summary && <p className="text-subhead text-label-secondary">{place.summary}</p>}
          <div className="flex flex-wrap items-center gap-2"><OpenPill hours={place.hours} /><TrustBadge trust={place.trust} /></div>
        </header>

        <InfoStrip cells={[
          { label: t('place.price'), value: priceUnknown ? '—' : <PriceText price={place.price} />, note: priceUnknown ? t('trust.unknownShort') : null, muted: priceUnknown },
          { label: t('place.hoursShort'), value: place.hours?.status === 'known' ? (place.hours.openNow ? t('open.nowShort') : t('open.closedShort')) : '—', note: place.hours?.closesAt ? t('open.until', { time: place.hours.closesAt }) : place.hours?.status !== 'known' ? t('trust.unknownShort') : null, muted: place.hours?.status !== 'known' },
          place.duration?.minFrom != null && { label: t('place.duration'), value: `≈ ${f.duration(place.duration.minFrom)}` },
          place.quests?.length > 0 && { label: t('module.quests'), value: place.quests.length },
        ]} />

        <Description text={place.description} />
        <MediaStrip media={place.media} />

        {place.quests?.length > 0 && (
          <section aria-label={t('place.questsHere')} className="flex flex-col gap-2">
            {place.quests.map((q) => (
              <Link key={q.id} to={`/quests/${q.id}`} className="pressable flex items-center gap-3 rounded-lg bg-module-quest-bg p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-module-quest text-white"><Flag size={20} weight="fill" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-subhead font-semibold text-label-primary">{t('place.inQuest', { title: q.title })}</span>
                  {q.points != null && <span className="block text-footnote text-label-secondary">{t('place.questPoints', { count: q.points })}</span>}
                </span>
                <CaretRight size={18} className="shrink-0 text-module-quest" aria-hidden />
              </Link>
            ))}
          </section>
        )}

        <PracticalInfo place={place} />

        {place.nextDestinations?.length > 0 && (
          <section aria-labelledby="pn-title">
            <SectionHeader id="pn-title" title={t('next.title')} to="/next" />
            <div className="flex flex-col gap-3">
              {place.nextDestinations.map((item) => <NextDestinationCard key={`${item.type}-${item.id}`} item={item} onAddToPlan={add} adding={pendingId === item.id} />)}
            </div>
          </section>
        )}

        <SourceBlock trust={place.trust} entityType="place" entityId={place.id} />
      </div>
      {/* G-10 sticky action bar (tab bar hidden on this screen) */}
      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-[430px] gap-3 border-t border-separator bg-bg-primary px-4 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        <Button size="l" variant="tinted" icon={MapTrifold} onClick={() => setDirections(true)}>{t('place.go')}</Button>
        <Button size="l" className="flex-1" icon={CalendarPlus} loading={pendingId === place.id} onClick={() => add(place)}>{t('place.addToPlan')}</Button>
      </div>
      <DirectionsSheet item={place} open={directions} onClose={() => setDirections(false)} />
    </article>
  );
}
