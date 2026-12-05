import { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Clock, Wheelchair, MapPin, Bus } from '@phosphor-icons/react';
import { Pill, Spinner } from '../ui';
import { cn } from '../lib/cn';
import { useFormat, tashkentParts } from '../lib/format';
import { Img } from './Img';

const MapView = lazy(() => import('./MapView'));

/** Expandable description (3 lines + "Batafsil"). */
export function Description({ text }) {
  const { t } = useTranslation();
  const [more, setMore] = useState(false);
  if (!text) return null;
  return (
    <section>
      <p className={more ? 'whitespace-pre-line text-body-long' : 'line-clamp-3 whitespace-pre-line text-body-long'}>{text}</p>
      {!more && text.length > 160 && <button type="button" onClick={() => setMore(true)} className="min-h-11 font-semibold text-tint-text">{t('common.more')}</button>}
    </section>
  );
}

/** Weekly hours with today's row highlighted; unknown -> honest label (never invent hours). */
export function WeeklyHours({ hours }) {
  const { t } = useTranslation();
  if (!hours?.length) {
    return <p className="flex items-center gap-2 text-subhead text-label-secondary"><Clock size={18} aria-hidden />{t('trust.hoursUnknown')}</p>;
  }
  const today = ((new Date(`${tashkentParts(new Date()).date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1; // ISO: 1 = Monday … 7 = Sunday
  const days = t('festivals.weekdaysLong', { returnObjects: true });
  return (
    <section aria-labelledby="hours-title">
      <h2 id="hours-title" className="mb-2 text-title3">{t('place.hours')}</h2>
      <ul className="card divide-y divide-separator text-subhead">
        {hours.map((h) => (
          <li key={h.weekday} className={cn('flex items-center justify-between px-4 py-2.5', h.weekday === today && 'font-semibold')}>
            <span>{days[h.weekday - 1]}</span>
            <span className={cn('tnum', h.isClosed && 'text-status-danger')}>{h.isClosed ? t('open.closedDay') : `${h.open}–${h.close}`}</span>
          </li>
        ))}
      </ul>
      {hours.find((h) => h.seasonalNote)?.seasonalNote && <p className="mt-2 text-footnote text-label-secondary">{hours.find((h) => h.seasonalNote).seasonalNote}</p>}
    </section>
  );
}

/** Accessibility JSON: { wheelchair: true|false|null, ... }; null = unknown (shown honestly). */
export function Accessibility({ value }) {
  const { t } = useTranslation();
  const wheelchair = value?.wheelchair;
  return (
    <p className="flex items-center gap-2 text-subhead">
      <Wheelchair size={18} className="text-label-secondary" aria-hidden />
      {wheelchair === true ? t('place.wheelchairYes') : wheelchair === false ? t('place.wheelchairNo') : <span className="text-label-secondary">{t('place.accessibilityUnknown')}</span>}
    </p>
  );
}

export function AddressBlock({ address, transport }) {
  if (!address && !transport) return null;
  return (
    <div className="flex flex-col gap-2 text-subhead">
      {address && <p className="flex items-start gap-2"><MapPin size={18} className="mt-0.5 shrink-0 text-label-secondary" aria-hidden />{address}</p>}
      {transport && <p className="flex items-start gap-2"><Bus size={18} className="mt-0.5 shrink-0 text-label-secondary" aria-hidden />{transport}</p>}
    </div>
  );
}

/** Photo strip from the API (license + attribution always visible). */
export function MediaStrip({ media }) {
  const { t } = useTranslation();
  const photos = (media || []).filter((m) => m.kind === 'photo' || m.kind === 'image');
  if (!photos.length) return null;
  return (
    <section aria-label={t('place.photos')}>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4">
        {photos.map((m) => (
          <figure key={m.url} className="w-[260px] shrink-0 snap-start">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-md bg-fill-tertiary"><Img src={m.url} sizes="260px" className="h-full w-full object-cover" /></div>
            {(m.attribution || m.license) && <figcaption className="mt-1 truncate text-caption2 text-label-secondary">{[m.attribution, m.license].filter(Boolean).join(' · ')}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  );
}

/** Ready-made route stops (E03 / N03) — travel between stops is always "≈". */
export function RouteStops({ route }) {
  const { t } = useTranslation();
  const f = useFormat();
  if (!route?.stops?.length) return null;
  const mapItems = route.stops.filter((s) => s.coords).map((s) => ({ id: `s${s.sequence}`, type: 'experience', title: s.name, coords: s.coords }));
  return (
    <section aria-labelledby="route-title" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 id="route-title" className="text-title3">{t('route.title')}</h2>
        <span className="text-footnote text-label-secondary tnum">
          {[route.duration && `≈ ${f.duration(route.duration.minutes)}`, route.distance && `≈ ${f.meters(route.distance.meters)}`].filter(Boolean).join(' · ')}
        </span>
      </div>
      {mapItems.length > 1 && (
        <div className="overflow-hidden rounded-lg">
          <Suspense fallback={<div className="flex h-48 items-center justify-center bg-fill-tertiary"><Spinner /></div>}>
            <MapView items={mapItems} route numbered height={200} />
          </Suspense>
        </div>
      )}
      <ol className="flex flex-col">
        {route.stops.map((s, i) => (
          <li key={s.sequence} className="relative flex gap-3 pb-4">
            {i < route.stops.length - 1 && <span aria-hidden className="absolute bottom-0 left-[15px] top-8 w-0.5 bg-separator" />}
            <span className="z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tint-fill text-footnote font-bold text-on-tint">{s.sequence}</span>
            <div className="min-w-0 flex-1 pt-1">
              {s.travelFromPrevious && i > 0 && <p className="mb-1 text-caption1 text-label-secondary">≈ {f.duration(s.travelFromPrevious.minutes)} {t('route.travel')}</p>}
              {s.location?.slug ? <Link to={`/places/${s.location.slug}`} className="text-headline text-tint-text">{s.name}</Link> : <p className="text-headline">{s.name}</p>}
              {s.activity && <p className="text-subhead text-label-secondary">{s.activity}</p>}
              {s.plannedDuration && <Pill className="mt-1">≈ {f.duration(s.plannedDuration.minutes)}</Pill>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
