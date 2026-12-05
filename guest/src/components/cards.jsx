import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Sparkle, MapTrifold, Plus, Clock, Star, CheckCircle, MapPin, PersonSimpleWalk } from '@phosphor-icons/react';
import { Button, Pill, TrustBadge } from '../ui';
import { cn } from '../lib/cn';
import { useFormat } from '../lib/format';
import { moduleOf, iconFor, hrefOf } from './meta';
import { PriceText, OpenPill, EventPill, TravelText, DurationText } from './truth';
import { Img } from './Img';

/** Cover image, or a module-colored placeholder with the category glyph (no stock photos). */
export function CoverArt({ item, className, iconSize = 56, rounded = 'rounded-lg', overlay = false, children, eager = false, sizes }) {
  const mod = moduleOf(item?.type);
  const Icon = iconFor(item);
  return (
    <div className={cn('relative overflow-hidden', rounded, className)} style={{ background: `linear-gradient(160deg, ${mod.bg} 0%, ${mod.color} 140%)` }}>
      {item?.coverUrl ? (
        <Img src={item.coverUrl} sizes={sizes} eager={eager} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <Icon size={iconSize} weight="light" aria-hidden className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 opacity-40" style={{ color: mod.color }} />
      )}
      {overlay && <div aria-hidden className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-black/70 to-transparent" />}
      {children}
    </div>
  );
}

export function SectionHeader({ title, to, linkLabel, className, id }) {
  const { t } = useTranslation();
  return (
    <div className={cn('mb-3 flex items-baseline justify-between gap-3', className)}>
      <h2 id={id} className="text-title2 text-label-primary">{title}</h2>
      {to && <Link to={to} className="shrink-0 py-2 text-subhead text-tint-text">{linkLabel || t('common.all')}</Link>}
    </div>
  );
}

function metaLine(item, t, f) {
  const parts = [];
  if (item.category) parts.push(t(`cat.${item.category}`, { defaultValue: '' }));
  if (item.travel?.distanceKm != null) parts.push(f.km(item.travel.distanceKm));
  else if (item.distanceKm != null) parts.push(f.km(item.distanceKm));
  else if (item.region?.name) parts.push(item.region.name);
  return parts.filter(Boolean).join(' · ');
}

/** Card/Place — horizontal list row (thumbnail 76). */
export function CatalogRow({ item, className }) {
  const { t } = useTranslation();
  const f = useFormat();
  return (
    <Link to={hrefOf(item)} className={cn('card pressable flex gap-3 p-3 motion-safe:animate-rise', className)}>
      <CoverArt item={item} className="h-[76px] w-[76px] shrink-0" rounded="rounded-md" iconSize={30} sizes="76px" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-1.5">
          <h3 className="line-clamp-2 min-w-0 flex-1 text-headline text-label-primary">{item.title}</h3>
          {item.isSponsored && <Pill tone="outline" className="shrink-0">{t('trust.sponsored')}</Pill>}
          <TrustBadge trust={item.trust} micro className="mt-1" />
        </div>
        <p className="mt-0.5 truncate text-footnote text-label-secondary">{metaLine(item, t, f)}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-footnote text-label-secondary">
          {item.type === 'festival' ? <EventPill festival={item} /> : item.type === 'place' ? <OpenPill hours={item.hours} /> : null}
          {item.type === 'festival' && <span>{f.dateRange(item.startAt, item.endAt)}</span>}
          {item.type === 'festival' && item.datesAreEstimate && <Pill tone="warning">{t('festival.datesEstimate')}</Pill>}
          {item.type === 'nature' && item.season?.inSeasonNow === false && <Pill tone="warning">{t('nature.outOfSeason')}</Pill>}
          {(item.type === 'experience' || item.type === 'nature') && <DurationText duration={item.duration} />}
          <PriceText price={item.price} />
        </div>
      </div>
    </Link>
  );
}

/** Card/Place V — carousel tile (160w). */
export function CatalogTile({ item, className }) {
  const { t } = useTranslation();
  const f = useFormat();
  return (
    <Link to={hrefOf(item)} className={cn('pressable flex w-[168px] shrink-0 flex-col motion-safe:animate-rise', className)}>
      <CoverArt item={item} className="aspect-[3/2] w-full" rounded="rounded-md" iconSize={36} sizes="168px" />
      <h3 className="mt-2 line-clamp-2 text-subhead font-semibold text-label-primary">{item.title}</h3>
      <p className="truncate text-footnote text-label-secondary">{metaLine(item, t, f)}</p>
      <p className="text-footnote"><PriceText price={item.price} /></p>
    </Link>
  );
}

/** Card/Hero — 4:5 festival/quest card with gradient and status pill. */
export function HeroCard({ item, className }) {
  const { t } = useTranslation();
  const f = useFormat();
  const Icon = iconFor(item);
  return (
    <Link to={hrefOf(item)} className={cn('pressable block w-[78%] max-w-[300px] shrink-0 snap-start motion-safe:animate-rise', className)}>
      <CoverArt item={item} className="aspect-[4/5] w-full" rounded="rounded-xl" iconSize={84} overlay sizes="300px">
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Pill tone="light" icon={Icon}>{t(`module.${item.type}`)}</Pill>
          {item.type === 'festival' && <EventPill festival={item} light />}
        </div>
        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
          <h3 className="line-clamp-2 text-title2">{item.title}</h3>
          <p className="mt-1 truncate text-subhead text-white/85">
            {item.type === 'festival' ? [f.dateRange(item.startAt, item.endAt), item.datesAreEstimate ? t('festival.datesEstimate') : null, item.venue?.title].filter(Boolean).join(' · ') : item.summary}
          </p>
        </div>
      </CoverArt>
    </Link>
  );
}

/**
 * Card/NextDestination — reason line (✦), image 96, metrics, [Xaritada] + [Rejaga +].
 * Sponsored cards always carry the "Homiylik" pill and are rendered in their own section.
 */
export function NextDestinationCard({ item, onAddToPlan, adding = false, className }) {
  const { t } = useTranslation();
  const f = useFormat();
  return (
    <article className={cn('card p-4', className)}>
      <div className="mb-3 flex items-center gap-2">
        {item.reason && (
          <p className="flex min-w-0 flex-1 items-center gap-1.5 text-footnote font-medium text-tint-text">
            <Sparkle size={14} weight="fill" aria-hidden className="shrink-0" />
            <span className="truncate">{item.reason}</span>
          </p>
        )}
        {item.isSponsored && <Pill tone="outline" className="ml-auto shrink-0">{t('trust.sponsored')}</Pill>}
      </div>
      <Link to={hrefOf(item)} className="flex gap-3">
        <CoverArt item={item} className="h-24 w-24 shrink-0" rounded="rounded-md" iconSize={36} sizes="96px" />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-headline text-label-primary">{item.title}</h3>
          <p className="truncate text-footnote text-label-secondary">{metaLine(item, t, f)}</p>
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-footnote text-label-secondary">
            <TravelText travel={item.travel} />
            {item.duration && item.duration.minFrom != null && <DurationText duration={item.duration} />}
            <PriceText price={item.price} />
          </div>
          {item.warnings?.includes('HOURS_UNKNOWN') && <p className="mt-1 text-caption1 text-label-secondary">{t('trust.hoursUnknown')}</p>}
        </div>
      </Link>
      <div className="mt-3 flex gap-2">
        {item.mapLinks?.yandexMap && (
          <Button variant="gray" size="s" href={item.mapLinks.yandexMap} target="_blank" rel="noreferrer noopener" icon={MapTrifold}>{t('next.onMap')}</Button>
        )}
        {onAddToPlan && item.type !== 'quest' && (
          <Button variant="tinted" size="s" icon={Plus} loading={adding} onClick={() => onAddToPlan(item)}>{t('next.toPlan')}</Button>
        )}
      </div>
    </article>
  );
}

/** Card/Quest — metrics + progress. */
export function QuestCard({ quest, className }) {
  const { t } = useTranslation();
  const f = useFormat();
  const p = quest.progress;
  const going = p?.status === 'active' || p?.status === 'paused';
  const pseudoBtn = 'mt-4 flex min-h-11 w-full items-center justify-center rounded-full text-subhead font-semibold';
  return (
    <Link to={`/quests/${quest.id}`} className={cn('card pressable block overflow-hidden motion-safe:animate-rise', className)}>
      <CoverArt item={quest} className="aspect-[12/5] w-full" rounded="rounded-none" iconSize={64} />
      <div className="p-4">
        <h3 className="text-headline text-label-primary">{quest.title}</h3>
        {quest.summary && <p className="mt-1 line-clamp-2 text-footnote text-label-secondary">{quest.summary}</p>}
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-caption1 text-label-secondary">
          {quest.durationMin && <span className="inline-flex items-center gap-1"><Clock size={14} aria-hidden />{f.duration(quest.durationMin.value, { estimate: quest.durationMin.isEstimate })}</span>}
          <span className="inline-flex items-center gap-1"><MapPin size={14} aria-hidden />{t('quest.points', { count: quest.checkpointsCount })}</span>
          {quest.distanceM && <span className="inline-flex items-center gap-1"><PersonSimpleWalk size={14} aria-hidden />≈ {f.meters(quest.distanceM.value)}</span>}
          <span className="inline-flex items-center gap-1"><Star size={14} aria-hidden />{t('points.n', { count: quest.totalPoints })}</span>
        </div>
        {going && (
          <>
            <p className="mt-3 text-caption1 font-medium text-module-quest">{t('quest.progressFound', { done: p.done, total: p.total })}</p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-fill-tertiary" role="progressbar" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.done}>
              <div className="h-full rounded-full bg-module-quest" style={{ width: `${p.total ? Math.round((p.done / p.total) * 100) : 0}%` }} />
            </div>
            <span className={cn(pseudoBtn, 'bg-tint-bg text-tint-text')}>{t('quest.continue')}</span>
          </>
        )}
        {p?.status === 'completed' && <p className="mt-3 inline-flex items-center gap-1.5 text-subhead font-semibold text-status-success"><CheckCircle size={18} aria-hidden />{t('quest.completed')}</p>}
        {(!p || p.status === 'not_started') && <span className={cn(pseudoBtn, 'bg-tint-fill text-on-tint')}>{t('quest.start')}</span>}
      </div>
    </Link>
  );
}
