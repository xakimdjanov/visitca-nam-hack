import { Suspense, lazy, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Clock, Path, Star, CheckCircle, QrCode, Flag, ShieldWarning, ListChecks, MapTrifold, Lightbulb, Trophy } from '@phosphor-icons/react';
import { Button, Pill, ProgressRing, Segmented, Spinner, useToast } from '../../ui';
import { cn } from '../../lib/cn';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { useQuest, useRefreshVisitor, qk } from '../../lib/queries';
import { FavoriteButton } from '../../components/FavoriteButton';
import { HeroBar, PageError, DetailSkeleton } from '../../components/layout';
import { CoverArt } from '../../components/cards';
import { SourceBlock, InfoStrip } from '../../components/truth';
import { Description } from '../../components/detail';
import { useSeo } from '../../lib/seo';

const MapView = lazy(() => import('../../components/MapView'));

function CheckpointList({ quest }) {
  const { t } = useTranslation();
  const f = useFormat();
  const nextId = quest.nextCheckpoint?.id;
  return (
    <ol className="flex flex-col">
      {quest.checkpoints.map((c, i) => {
        const isNext = c.id === nextId && quest.progress?.status !== 'not_started';
        return (
          <li key={c.id} className="relative flex gap-3 pb-4">
            {i < quest.checkpoints.length - 1 && <span aria-hidden className={cn('absolute bottom-0 left-[17px] top-9 w-0.5', c.done ? 'bg-module-quest' : 'bg-separator')} />}
            <span className={cn(
              'z-[1] flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-footnote font-bold',
              c.done ? 'bg-module-quest text-white' : isNext ? 'bg-module-quest-bg text-module-quest ring-2 ring-module-quest' : 'bg-fill-tertiary text-label-secondary',
            )}
            >
              {c.done ? <CheckCircle size={20} weight="fill" aria-label={t('quest.done')} /> : c.sequence}
            </span>
            <div className={cn('min-w-0 flex-1 rounded-md pt-1', isNext && 'card -mt-1 p-3')}>
              <div className="flex items-start gap-2">
                <p className="min-w-0 flex-1 text-headline">
                  {c.location?.slug ? <Link to={`/places/${c.location.slug}`} className={c.done ? 'text-label-secondary' : ''}>{c.location.title}</Link> : c.location?.title}
                </p>
                <span className="shrink-0 text-footnote font-semibold text-module-passport tnum">+{c.points}</span>
              </div>
              {c.location?.address && <p className="text-footnote text-label-secondary">{c.location.address}</p>}
              {c.done && c.doneAt && <p className="text-footnote text-module-quest">{t('quest.doneAt', { time: f.time(c.doneAt) })}</p>}
              {isNext && (
                <>
                  <Pill tone="quest" className="mt-2">{t('quest.next')}</Pill>
                  {c.hint && <p className="mt-2 flex gap-1.5 text-subhead"><Lightbulb size={18} className="mt-0.5 shrink-0 text-module-passport" aria-hidden />{c.hint}</p>}
                </>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** G-18 (before start) / G-19 (in progress) · Quest — checkpoints, progress, scan. */
export default function QuestDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const f = useFormat();
  const toast = useToast();
  const qc = useQueryClient();
  const refresh = useRefreshVisitor();
  const [view, setView] = useState('list');
  const { data: quest, isLoading, error, refetch } = useQuest(id);

  const start = useMutation({
    mutationFn: () => api.post(`/quests/${id}/start`),
    onSuccess: (res) => {
      qc.setQueryData(qk.quest(id), res.quest);
      refresh();
      toast.show({ type: 'success', text: t('quest.startedToast') });
    },
    onError: (err) => toast.show({ type: 'error', text: errorText(err, t) }),
  });

  useSeo({ title: quest?.title, description: quest?.summary || quest?.description, image: quest?.coverUrl });
  if (isLoading) return <DetailSkeleton />;
  if (error) return <PageError error={error} onRetry={refetch} />;

  const p = quest.progress || { status: 'not_started', done: 0, total: quest.checkpointsCount };
  const started = p.status === 'active' || p.status === 'paused';
  const completed = p.status === 'completed';
  const mapItems = quest.checkpoints.filter((c) => c.location?.coords).map((c) => ({ id: c.id, type: 'quest', title: c.location.title, coords: c.location.coords, done: c.done }));

  return (
    <article className="pb-8">
      <div className="relative">
        <CoverArt item={quest} className="aspect-[16/10] w-full" rounded="rounded-none" iconSize={96} eager />
        <HeroBar title={quest.title} fallback="/quests" extra={<FavoriteButton type="quest" item={quest} queryKey={qk.quest(id)} />} />
      </div>
      <div className="px-screen flex flex-col gap-6 pt-5">
        <header className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            {quest.festival && <Link to={`/festivals/${quest.festival.id}`} className="text-footnote font-semibold text-module-festival">{quest.festival.title}</Link>}
            <h1 className="text-title1">{quest.title}</h1>
            {quest.summary && <p className="mt-1 text-subhead text-label-secondary">{quest.summary}</p>}
          </div>
          {(started || completed) && <ProgressRing value={p.done} total={p.total} size={64} label={t('quest.progressLabel', { done: p.done, total: p.total })} />}
        </header>

        <InfoStrip cells={[
          { label: t('quest.duration'), value: quest.durationMin ? f.duration(quest.durationMin.value, { estimate: true }) : '—', muted: !quest.durationMin },
          { label: t('quest.distance'), value: quest.distanceM ? `≈ ${f.meters(quest.distanceM.value)}` : '—', muted: !quest.distanceM },
          { label: t('quest.checkpoints'), value: quest.checkpointsCount },
          { label: t('quest.reward'), value: <span className="inline-flex items-center gap-1 text-module-passport"><Star size={14} weight="fill" aria-hidden />{quest.totalPoints}</span>, note: quest.completionBonus ? t('quest.bonus', { count: quest.completionBonus }) : null },
        ]} />

        {!quest.isPlayable ? (
          <p className="rounded-md bg-status-warning-bg p-4 text-subhead text-status-warning">{t('quest.notPlayable')}</p>
        ) : completed ? (
          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-2 rounded-md bg-status-success-bg p-4 text-headline text-status-success"><Trophy size={22} weight="fill" aria-hidden />{t('quest.completedOn', { date: f.date(p.completedAt) })}</p>
            <Button block variant="tinted" to="/passport">{t('checkin.toPassport')}</Button>
          </div>
        ) : started ? (
          <Button block size="l" icon={QrCode} to="/scan">{t('quest.scanNext')}</Button>
        ) : (
          <div className="flex flex-col gap-2">
            <Button block size="l" icon={Flag} loading={start.isPending} onClick={() => start.mutate()}>{t('quest.start')}</Button>
            <p className="text-center text-footnote text-label-secondary">{t('quest.startHint')}</p>
          </div>
        )}

        <section aria-labelledby="cp-title" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="cp-title" className="text-title3">{t('quest.checkpoints')}</h2>
            {mapItems.length > 0 && (
              <Segmented size="s" label={t('explore.view')} value={view} onChange={setView} options={[{ value: 'list', label: t('explore.list') }, { value: 'map', label: t('explore.map') }]} />
            )}
          </div>
          {view === 'map' ? (
            <div className="overflow-hidden rounded-lg">
              <Suspense fallback={<div className="flex h-72 items-center justify-center"><Spinner /></div>}>
                <MapView items={mapItems} route numbered height={320} selectedId={quest.nextCheckpoint?.id} />
              </Suspense>
            </div>
          ) : <CheckpointList quest={quest} />}
          {quest.nextCheckpoint?.location?.coords && started && (
            <Button variant="gray" icon={MapTrifold} href={`https://yandex.uz/maps/?rtext=~${quest.nextCheckpoint.location.coords.lat},${quest.nextCheckpoint.location.coords.lng}&rtt=pd`} target="_blank" rel="noreferrer noopener">
              {t('quest.routeToNext')}
            </Button>
          )}
        </section>

        <Description text={quest.description} />

        {quest.rules && (
          <section className="rounded-md bg-bg-tertiary p-4">
            <h2 className="mb-1 flex items-center gap-2 text-headline"><ListChecks size={20} aria-hidden />{t('quest.rules')}</h2>
            <p className="whitespace-pre-line text-subhead text-label-secondary">{quest.rules}</p>
          </section>
        )}
        {quest.safetyNote && (
          <section className="rounded-md bg-status-warning-bg p-4 text-status-warning">
            <h2 className="mb-1 flex items-center gap-2 text-headline"><ShieldWarning size={20} aria-hidden />{t('nature.safety')}</h2>
            <p className="whitespace-pre-line text-subhead">{quest.safetyNote}</p>
          </section>
        )}
        {quest.validTo && <p className="flex items-center gap-2 text-footnote text-label-secondary"><Clock size={16} aria-hidden />{t('quest.validUntil', { date: f.date(quest.validTo, { year: true }) })}</p>}
        {quest.distanceM && <p className="flex items-center gap-2 text-footnote text-label-secondary"><Path size={16} aria-hidden />{t('quest.estimateNote')}</p>}
        <SourceBlock trust={null} entityType="quest" entityId={quest.id} />
      </div>
    </article>
  );
}
