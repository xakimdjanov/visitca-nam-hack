import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { MapTrifold, Plus, MapPin, Translate, UsersThree, PaperPlaneTilt } from '@phosphor-icons/react';
import { Button, TrustBadge } from '../../ui';
import { api } from '../../lib/api';
import { useAddToPlan } from '../../lib/plan';
import { FavoriteButton } from '../../components/FavoriteButton';
import { HeroBar, PageError, DetailSkeleton } from '../../components/layout';
import { CoverArt } from '../../components/cards';
import { PriceText, SourceBlock, FallbackNote, InfoStrip, DurationText } from '../../components/truth';
import { Description, RouteStops, Accessibility } from '../../components/detail';
import { DirectionsSheet } from '../../components/sheets/DirectionsSheet';
import { InquirySheet } from '../../components/sheets/InquirySheet';
import { features } from '../../config/features';
import { LOCALE_NAMES } from '../../i18n';
import { useSeo } from '../../lib/seo';

/** G-14 · Tajriba kartochkasi — what's included, meeting point, route stops. */
export default function ExperienceDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const [directions, setDirections] = useState(false);
  const [inquiry, setInquiry] = useState(false);
  const { add, pendingId } = useAddToPlan();
  const { data: exp, isLoading, error, refetch } = useQuery({ queryKey: ['experience', id], queryFn: () => api.get(`/experiences/${id}`) });

  useSeo({ title: exp?.title, description: exp?.summary || exp?.description, image: exp?.coverUrl });
  if (isLoading) return <DetailSkeleton />;
  if (error) return <PageError error={error} onRetry={refetch} />;

  const group = exp.groupSize?.min || exp.groupSize?.max ? [exp.groupSize.min, exp.groupSize.max].filter(Boolean).join('–') : null;
  return (
    <article>
      <div className="relative">
        <CoverArt item={exp} className="aspect-[4/3] w-full" rounded="rounded-none" iconSize={96} eager />
        <HeroBar title={exp.title} fallback="/experiences" extra={<FavoriteButton type="experience" item={exp} queryKey={['experience', id]} />} />
      </div>
      <div className="px-screen flex flex-col gap-6 pt-5">
        <FallbackNote show={exp.localeFallback} />
        <header className="flex flex-col gap-2">
          <p className="text-footnote font-semibold uppercase text-module-experience">{t(`cat.${exp.category}`, { defaultValue: t('module.experience') })}</p>
          <h1 className="text-title1">{exp.title}</h1>
          {exp.summary && <p className="text-subhead text-label-secondary">{exp.summary}</p>}
          <TrustBadge trust={exp.trust} />
        </header>
        <InfoStrip cells={[
          { label: t('place.duration'), value: <DurationText duration={exp.duration} /> },
          { label: t('place.price'), value: <PriceText price={exp.price} />, muted: !exp.price || exp.price.status === 'unknown' },
          exp.route?.stops?.length > 0 && { label: t('route.stops'), value: exp.route.stops.length },
          group && { label: t('experience.group'), value: group },
        ]} />
        <div className="flex gap-2">
          <Button className="flex-1" size="l" icon={Plus} loading={pendingId === exp.id} onClick={() => add(exp)}>{t('next.toPlan')}</Button>
          {exp.coords && <Button size="l" variant="tinted" icon={MapTrifold} onClick={() => setDirections(true)}>{t('festival.directions')}</Button>}
        </div>
        {features.inquiries && <Button block size="l" variant="gray" icon={PaperPlaneTilt} onClick={() => setInquiry(true)}>{t('inquiry.cta')}</Button>}
        <Description text={exp.description} />
        <div className="flex flex-col gap-2 text-subhead">
          {(exp.meetingPoint || exp.location) && (
            <p className="flex items-start gap-2"><MapPin size={18} className="mt-0.5 shrink-0 text-label-secondary" aria-hidden />
              <span>{t('experience.meetingPoint')}: {exp.location ? <Link className="text-tint-text" to={`/places/${exp.location.slug}`}>{exp.location.title}</Link> : null}{exp.meetingPoint ? `${exp.location ? ' · ' : ''}${exp.meetingPoint}` : ''}</span>
            </p>
          )}
          {exp.languages?.length > 0 && (
            <p className="flex items-start gap-2"><Translate size={18} className="mt-0.5 shrink-0 text-label-secondary" aria-hidden />{exp.languages.map((l) => LOCALE_NAMES[l] || l).join(', ')}</p>
          )}
          {group && <p className="flex items-start gap-2"><UsersThree size={18} className="mt-0.5 shrink-0 text-label-secondary" aria-hidden />{t('experience.groupSize', { size: group })}</p>}
          <Accessibility value={exp.accessibility} />
        </div>
        <RouteStops route={exp.route} />
        <SourceBlock trust={exp.trust} entityType="experience" entityId={exp.id} />
      </div>
      <DirectionsSheet item={exp} open={directions} onClose={() => setDirections(false)} />
      {features.inquiries && <InquirySheet open={inquiry} onClose={() => setInquiry(false)} target={{ type: 'experience', id: exp.id, title: exp.title }} />}
    </article>
  );
}
