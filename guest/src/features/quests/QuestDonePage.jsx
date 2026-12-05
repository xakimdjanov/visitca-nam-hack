import { useLocation, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Trophy, Star, IdentificationCard, ShareNetwork } from '@phosphor-icons/react';
import { Button } from '../../ui';
import { api } from '../../lib/api';
import { prefsPayload } from '../../lib/prefs';
import { useQuest } from '../../lib/queries';
import { useAddToPlan } from '../../lib/plan';
import { NextDestinationCard } from '../../components/cards';

/** G-23 · Quest yakunlandi — reward, passport link, and immediately "where next?". */
export default function QuestDonePage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const { state } = useLocation();
  const { data: quest } = useQuest(id);
  const { add, pendingId } = useAddToPlan();
  const checkIn = state?.checkIn;
  const title = checkIn?.quest?.title || quest?.title || '';
  const coords = checkIn?.checkpoint?.location?.coords;
  const next = useQuery({
    queryKey: ['next', 'done', id],
    queryFn: () => api.post('/recommendations/next', { ...prefsPayload(), ...(coords || {}), limit: 2 }),
  });

  const share = async () => {
    const text = t('done.shareText', { title });
    try {
      if (navigator.share) await navigator.share({ title, text, url: `${window.location.origin}/quests/${id}` });
      else await navigator.clipboard?.writeText(`${text} ${window.location.origin}/quests/${id}`);
    } catch {
      /* cancelled */
    }
  };

  return (
    <div className="relative min-h-dvh overflow-hidden px-6 pb-10 pt-16">
      <div aria-hidden className="absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-module-passport-bg to-transparent" />
      <div className="relative mx-auto flex max-w-sm flex-col items-center gap-4 text-center">
        <span className="flex h-28 w-28 animate-stamp items-center justify-center rounded-full bg-module-passport text-white shadow-e3"><Trophy size={60} weight="fill" aria-hidden /></span>
        <h1 className="text-large-title" role="status">{t('done.title')}</h1>
        <p className="text-body text-label-secondary">{t('done.body', { title })}</p>
        {checkIn && (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-module-passport-bg px-4 py-2 text-headline text-module-passport tnum">
            <Star size={20} weight="fill" aria-hidden />+{checkIn.pointsAwarded || 0} · {t('points.balance', { count: checkIn.balance })}
          </p>
        )}
        <div className="flex w-full flex-col gap-2">
          <Button block size="l" icon={IdentificationCard} to="/passport" replace>{t('checkin.toPassport')}</Button>
          <Button block variant="gray" icon={ShareNetwork} onClick={share}>{t('common.share')}</Button>
        </div>
      </div>
      {next.data?.items?.length > 0 && (
        <section aria-labelledby="dn-title" className="relative mx-auto mt-10 flex max-w-[430px] flex-col gap-3">
          <h2 id="dn-title" className="text-title2">{t('done.whereNext')}</h2>
          {next.data.items.map((item) => <NextDestinationCard key={item.id} item={item} onAddToPlan={add} adding={pendingId === item.id} />)}
        </section>
      )}
      <div className="relative mt-6 text-center"><Button variant="plain" to="/" replace>{t('errors.home')}</Button></div>
    </div>
  );
}
