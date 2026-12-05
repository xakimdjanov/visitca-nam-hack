import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, Translate, WarningCircle, PersonSimpleWalk, Car, Bus, Taxi } from '@phosphor-icons/react';
import { Pill, TrustBadge } from '../ui';
import { cn } from '../lib/cn';
import { useFormat, tashkentParts, todayTashkent, deviceInTashkent } from '../lib/format';
import { ReportSheet } from './sheets/ReportSheet';

/** Price with truth state: unknown -> "Narx noma’lum", estimate -> "≈". Never "0". */
export function PriceText({ price, className }) {
  const f = useFormat();
  const { text, status } = f.price(price);
  return <span className={cn('tnum', status === 'unknown' ? 'text-label-secondary' : price?.isFree ? 'font-semibold text-status-success' : '', className)}>{text}</span>;
}

/** Pill/Open — "Ochiq · 18:00 gacha" / "Yopiq · 09:00 da ochiladi" / "Ish vaqti noma’lum". */
export function OpenPill({ hours, className }) {
  const { t } = useTranslation();
  if (!hours || hours.status !== 'known' || hours.openNow === null) {
    return <Pill tone="neutral" className={className}>{t('trust.hoursUnknown')}</Pill>;
  }
  if (hours.openNow) {
    return <Pill tone="success" dot className={className}>{hours.closesAt ? t('open.until', { time: hours.closesAt }) : t('open.now')}</Pill>;
  }
  return <Pill tone="danger" dot className={className}>{hours.opensAt ? t('open.closedOpensAt', { time: hours.opensAt }) : t('open.closed')}</Pill>;
}

/** Pill/Event — live / today / in N days / finished / cancelled / date not announced. */
export function EventPill({ festival, light = false, className }) {
  const { t } = useTranslation();
  if (!festival) return null;
  const phase = festival.phase || (festival.status === 'cancelled' ? 'cancelled' : festival.isLive ? 'live' : new Date(festival.endAt) < new Date() ? 'finished' : 'upcoming');
  if (phase === 'cancelled') return <Pill tone="danger" icon={WarningCircle} className={className}>{t('event.cancelled')}</Pill>;
  if (phase === 'finished') return <Pill tone={light ? 'light' : 'neutral'} className={className}>{t('event.archived')}</Pill>;
  if (phase === 'live') return <Pill tone={light ? 'light' : 'festival'} dot pulse className={cn(light && '!text-module-festival', className)}>{t('event.live')}</Pill>;
  if (!festival.startAt) return <Pill tone="neutral" className={className}>{t('event.dateTba')}</Pill>;
  const start = tashkentParts(festival.startAt).date;
  const today = todayTashkent();
  const days = Math.round((Date.parse(start) - Date.parse(today)) / 86400000);
  return <Pill tone={light ? 'light' : 'festival'} className={className}>{days <= 0 ? t('event.today') : t('event.inDays', { count: days })}</Pill>;
}

const MODE_ICONS = { walk: PersonSimpleWalk, taxi: Taxi, car: Car, public: Bus };

/** "≈ 8 daq · 1,2 km" — travel is always an estimate (Trust/Estimate). */
export function TravelText({ travel, className }) {
  const f = useFormat();
  if (!travel) return null;
  const Icon = MODE_ICONS[travel.mode] || PersonSimpleWalk;
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <Icon size={14} aria-hidden />
      <span className="tnum">≈ {f.duration(travel.minutes)}{travel.distanceKm != null ? ` · ${f.km(travel.distanceKm)}` : ''}</span>
    </span>
  );
}

export function TashkentTimeHint() {
  const { t } = useTranslation();
  if (deviceInTashkent()) return null;
  return <span className="text-caption1 text-label-secondary">{t('common.tashkentTime')}</span>;
}

/** App Store style info strip: label -> value -> note. */
export function InfoStrip({ cells }) {
  const visible = cells.filter(Boolean);
  return (
    // Figma G-10: metrics in a white card; caps label · value · status note
    <div className="card no-scrollbar flex overflow-x-auto py-3">
      {visible.map((c, i) => (
        <div key={c.label} className={cn('flex min-w-[100px] flex-1 shrink-0 flex-col items-center gap-0.5 px-3 text-center', i > 0 && 'border-l border-separator')}>
          <span className="text-caption2 font-semibold uppercase tracking-wide text-label-secondary">{c.label}</span>
          <span className={cn('tnum text-headline', c.muted && 'font-normal text-label-secondary')}>{c.value}</span>
          {c.note && <span className="text-caption1 text-label-secondary">{c.note}</span>}
        </div>
      ))}
    </div>
  );
}

/** "Bu matn hali tarjima qilinmagan" when the API fell back to uz. */
export function FallbackNote({ show }) {
  const { t } = useTranslation();
  if (!show) return null;
  return (
    <p className="flex items-center gap-2 rounded-md bg-status-info-bg px-3 py-2 text-footnote text-status-info">
      <Translate size={16} aria-hidden /> {t('common.localeFallback')}
    </p>
  );
}

/** Source block at the bottom of every detail screen + "Xato haqida xabar berish" (G-33). */
export function SourceBlock({ trust, entityType, entityId }) {
  const { t } = useTranslation();
  const f = useFormat();
  const [open, setOpen] = useState(false);
  return (
    <section className="text-footnote text-label-secondary">
      <TrustBadge trust={trust} />
      <p className="mt-1">
        {t('source.label')}:{' '}
        {trust?.sourceName ? (
          trust.sourceUrl ? <a className="text-tint-text underline" href={trust.sourceUrl} target="_blank" rel="noreferrer noopener">{trust.sourceName}</a> : trust.sourceName
        ) : t('source.none')}
        {trust?.verifiedAt && ` · ${t('source.checked', { date: f.date(trust.verifiedAt, { year: true }) })}`}
      </p>
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 font-semibold text-tint-text">
        {t('report.cta')}
      </button>
      <ReportSheet open={open} onClose={() => setOpen(false)} entityType={entityType} entityId={entityId} />
    </section>
  );
}

export function DurationText({ duration }) {
  const { t } = useTranslation();
  const f = useFormat();
  if (!duration || duration.status === 'unknown' || duration.minFrom == null) return <span className="text-label-secondary">{t('trust.unknownShort')}</span>;
  const { minFrom, minTo } = duration;
  let text = f.duration(minFrom);
  if (minTo && minTo !== minFrom) text = minTo < 60 ? `${minFrom}–${f.duration(minTo)}` : `${f.duration(minFrom)} – ${f.duration(minTo)}`;
  return <span className="inline-flex items-center gap-1 tnum"><Clock size={14} aria-hidden />≈ {text}</span>;
}
