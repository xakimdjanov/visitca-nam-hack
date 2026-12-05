import { useTranslation } from 'react-i18next';
import { useWatch } from 'react-hook-form';
import { Clock, CurrencyCircleDollar, SealCheck, Warning, ArrowSquareOut, Eye } from '@phosphor-icons/react';
import { env } from '../../config/env';
import { useFormat } from '../../lib/format';
import { Pill } from '../../ui';
import { RESOURCES } from './config';

/** Truth layer copy exactly as the guest app shows it (never 0 / "Bepul" for unknown). */
export function usePriceText() {
  const { t } = useTranslation();
  const f = useFormat();
  return (status, min, max) => {
    const lo = min === '' || min == null ? null : Number(min);
    const hi = max === '' || max == null ? lo : Number(max);
    if (status === 'unknown' || lo == null) return t('trust.priceUnknown');
    if (status === 'verified' && lo === 0 && (hi ?? 0) === 0) return t('trust.free');
    const text = hi != null && hi !== lo ? `${f.number(lo)}–${f.number(hi)}` : f.number(lo);
    return `${status === 'estimate' ? '≈ ' : ''}${t('trust.money', { value: text })}`;
  };
}

/** Right column: how a guest will see it (C-05 "telefon oynasi"). */
export function PhonePreview({ resource, lang, entity }) {
  const { t } = useTranslation();
  const f = useFormat();
  const priceText = usePriceText();
  const v = useWatch();
  const Icon = RESOURCES[resource].icon;
  const name = v.name?.[lang] || v.name?.uz;
  const summary = v.summary?.[lang] || v.summary?.uz;
  const category = v.category || v.theme;
  const showPrice = resource !== 'quests';
  return (
    <div className="sticky top-20">
      <p className="mb-3 flex items-center justify-center gap-1.5 text-caption1 text-label-secondary"><Eye size={14} aria-hidden />{t('preview.title')}</p>
      <div className="mx-auto w-[300px] rounded-[40px] border-[10px] border-[#1d1d1f] bg-bg-secondary shadow-e3" aria-label={t('preview.title')}>
        <div className="h-[560px] overflow-y-auto rounded-[30px]" lang={lang}>
          <div className="relative h-40 bg-gradient-to-br from-tint-fill to-module-quest">
            {v.coverUrl ? <img src={v.coverUrl} alt="" className="h-full w-full object-cover" /> : <Icon size={48} weight="duotone" className="absolute inset-0 m-auto text-white/80" aria-hidden />}
            {v.isSponsored && <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2 py-0.5 text-caption2 font-semibold text-white">{t('preview.sponsored')}</span>}
          </div>
          <div className="flex flex-col gap-3 p-4">
            {category && <Pill tone="tint" className="self-start">{t(`${{ festivals: 'festivalCategory', quests: 'questTheme', experiences: 'experienceCategory', nature: 'natureCategory' }[resource] || 'category'}.${category}`, { defaultValue: category })}</Pill>}
            <p className={name ? 'text-title3' : 'text-title3 text-label-tertiary'}>{name || t('preview.noName')}</p>
            {summary && <p className="text-footnote text-label-secondary">{summary}</p>}
            {resource === 'festivals' && v.startAt && <p className="text-footnote font-semibold">{f.dateTime(v.startAt)}{v.endAt ? ` — ${f.dateTime(v.endAt)}` : ''}</p>}
            <ul className="flex flex-col divide-y divide-separator rounded-lg bg-bg-tertiary text-footnote">
              {showPrice && (
                <li className="flex items-center gap-2 px-3 py-2">
                  <CurrencyCircleDollar size={16} className="text-label-secondary" aria-hidden />
                  <span className={v.priceStatus === 'unknown' ? 'text-label-secondary' : ''}>{priceText(v.priceStatus, v.priceMin, v.priceMax)}</span>
                </li>
              )}
              {resource === 'locations' && (
                <li className="flex items-center gap-2 px-3 py-2">
                  <Clock size={16} className="text-label-secondary" aria-hidden />
                  <span className={v.hoursStatus !== 'known' ? 'text-label-secondary' : ''}>{v.hoursStatus === 'known' ? t('preview.hoursKnown') : t('trust.hoursUnknown')}</span>
                </li>
              )}
              <li className="flex items-center gap-2 px-3 py-2">
                {v.verifiedAt ? <SealCheck size={16} weight="fill" className="text-status-success" aria-hidden /> : <Warning size={16} className="text-status-warning" aria-hidden />}
                <span>{v.verifiedAt ? t('trust.verifiedOn', { date: f.date(v.verifiedAt) }) : t('trust.unverified')}</span>
              </li>
            </ul>
            {resource === 'nature' && !(v.safety?.seasonalRestriction?.uz || v.safety?.roadCondition?.uz) && (
              <p className="rounded-md bg-status-warning-bg px-3 py-2 text-caption1 text-status-warning">{t('preview.safetyMissing')}</p>
            )}
            {v.sourceName && <p className="text-caption1 text-label-secondary">{t('trust.source', { name: v.sourceName })}</p>}
          </div>
        </div>
      </div>
      {entity?.status === 'published' && (
        <a href={`${env.publicWebUrl}${RESOURCES[resource].guestPath(entity)}`} target="_blank" rel="noreferrer" className="mx-auto mt-3 flex w-fit items-center gap-1.5 text-footnote font-semibold text-tint-text hover:underline">
          {t('preview.openGuest')}<ArrowSquareOut size={14} aria-hidden />
        </a>
      )}
    </div>
  );
}
