import { useState } from 'react';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, ShieldWarning, CloudSun, Backpack, RoadHorizon, Snowflake, UserFocus, Baby, Car, PaperPlaneTilt } from '@phosphor-icons/react';
import { Button, Pill, TrustBadge } from '../../ui';
import { api } from '../../lib/api';
import { useFormat, todayTashkent, addDays } from '../../lib/format';
import { useAddToPlan } from '../../lib/plan';
import { FavoriteButton } from '../../components/FavoriteButton';
import { HeroBar, PageError, DetailSkeleton } from '../../components/layout';
import { CoverArt } from '../../components/cards';
import { PriceText, SourceBlock, FallbackNote, InfoStrip, DurationText } from '../../components/truth';
import { Description, RouteStops } from '../../components/detail';
import { InquirySheet } from '../../components/sheets/InquirySheet';
import { features } from '../../config/features';
import { useSeo } from '../../lib/seo';

function SafetyRow({ icon: Icon, label, value }) {
  return (
    <li className="flex gap-3 px-4 py-3">
      <Icon size={20} className="mt-0.5 shrink-0 text-module-nature" aria-hidden />
      <div className="min-w-0">
        <p className="text-footnote text-label-secondary">{label}</p>
        <p className="text-subhead">{value}</p>
      </div>
    </li>
  );
}

/** G-16 · Tabiat sayohati — season, difficulty, safety block (unknown values stay "noma’lum"). */
export default function NatureDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const f = useFormat();
  const { add, pendingId } = useAddToPlan();
  const [inquiry, setInquiry] = useState(false);
  const { data: trip, isLoading, error, refetch } = useQuery({ queryKey: ['nature', id], queryFn: () => api.get(`/nature/${id}`) });

  useSeo({ title: trip?.title, description: trip?.summary || trip?.description, image: trip?.coverUrl });
  if (isLoading) return <DetailSkeleton />;
  if (error) return <PageError error={error} onRetry={refetch} />;

  const s = trip.safety || {};
  const unknown = t('trust.unknownShort');
  const yesNo = (v) => (v === true ? t('common.yes') : v === false ? t('common.no') : unknown);
  const seasonText = trip.season?.status === 'known' && trip.season.from
    ? `${f.monthName(trip.season.from)} – ${f.monthName(trip.season.to)}`
    : unknown;

  return (
    <article>
      <div className="relative">
        <CoverArt item={trip} className="aspect-[4/3] w-full" rounded="rounded-none" iconSize={96} eager />
        <HeroBar title={trip.title} fallback="/nature" extra={<FavoriteButton type="nature" item={trip} queryKey={['nature', id]} />} />
      </div>
      <div className="px-screen flex flex-col gap-6 pt-5">
        <FallbackNote show={trip.localeFallback} />
        <header className="flex flex-col gap-2">
          <p className="text-footnote font-semibold uppercase text-module-nature">{t(`cat.${trip.category}`, { defaultValue: t('module.nature') })}{trip.region ? ` · ${trip.region.name}` : ''}</p>
          <h1 className="text-title1">{trip.title}</h1>
          {trip.summary && <p className="text-subhead text-label-secondary">{trip.summary}</p>}
          <div className="flex flex-wrap gap-2">
            {trip.season?.inSeasonNow === false && <Pill tone="warning" icon={Snowflake}>{t('nature.outOfSeason')}</Pill>}
            {trip.season?.inSeasonNow === true && <Pill tone="nature">{t('nature.inSeason')}</Pill>}
            <TrustBadge trust={trip.trust} />
          </div>
        </header>
        <InfoStrip cells={[
          { label: t('nature.difficulty'), value: trip.difficulty ? t(`nature.difficultyLevels.${trip.difficulty}`, { defaultValue: trip.difficulty }) : '—', muted: !trip.difficulty },
          { label: t('place.duration'), value: <DurationText duration={trip.duration} /> },
          { label: t('place.price'), value: <PriceText price={trip.price} />, muted: !trip.price || trip.price.status === 'unknown' },
          { label: t('nature.season'), value: seasonText, muted: seasonText === unknown },
        ]} />
        <div className="flex flex-col gap-2">
          <Button block size="l" icon={Plus} loading={pendingId === trip.id} onClick={() => add(trip, { date: addDays(todayTashkent(), 1) })}>{t('nature.addTomorrow')}</Button>
          <Button block variant="plain" onClick={() => add(trip)}>{t('nature.addToday')}</Button>
          {features.inquiries && <Button block size="l" variant="gray" icon={PaperPlaneTilt} onClick={() => setInquiry(true)}>{t('inquiry.cta')}</Button>}
        </div>
        <Description text={trip.description} />

        <section aria-labelledby="safety-title">
          <h2 id="safety-title" className="mb-2 flex items-center gap-2 text-title3"><ShieldWarning size={22} className="text-status-warning" aria-hidden />{t('nature.safety')}</h2>
          <ul className="card divide-y divide-separator">
            <SafetyRow icon={Snowflake} label={t('nature.seasonalRestriction')} value={s.seasonalRestriction || unknown} />
            <SafetyRow icon={RoadHorizon} label={t('nature.roadCondition')} value={s.roadCondition || unknown} />
            <SafetyRow
              icon={CloudSun}
              label={t('nature.weather')}
              value={s.weather?.note ? `${s.weather.note}${s.weather.updatedAt ? ` · ${t('nature.updated', { date: f.date(s.weather.updatedAt) })}` : ''}${s.weather.source ? ` · ${s.weather.source}` : ''}` : unknown}
            />
            <SafetyRow icon={Backpack} label={t('nature.equipment')} value={s.equipment || unknown} />
            <SafetyRow icon={UserFocus} label={t('nature.guideRequired')} value={yesNo(s.guideRequired)} />
            <SafetyRow icon={Baby} label={t('nature.kidsFriendly')} value={yesNo(s.kidsFriendly)} />
            {[].concat(trip.transport || []).length > 0 && <SafetyRow icon={Car} label={t('nature.transport')} value={[].concat(trip.transport).map((m) => t(`nature.transportModes.${m}`, { defaultValue: m })).join(', ')} />}
          </ul>
          <p className="mt-2 text-footnote text-label-secondary">{t('nature.safetyNote')}</p>
        </section>

        <RouteStops route={trip.route} />
        <SourceBlock trust={trip.trust} entityType="nature" entityId={trip.id} />
      </div>
      {features.inquiries && <InquirySheet open={inquiry} onClose={() => setInquiry(false)} target={{ type: 'nature', id: trip.id, title: trip.title }} />}
    </article>
  );
}
