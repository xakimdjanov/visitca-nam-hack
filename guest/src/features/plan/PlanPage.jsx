import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CalendarCheck, Sparkle, Trash, WarningCircle, DotsThree, ArrowsDownUp, Plus, MapTrifold } from '@phosphor-icons/react';
import { Button, EmptyState, IconButton, ListGroup, ListRow, Segmented, Sheet, Skeleton, Input, useToast } from '../../ui';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat, todayTashkent } from '../../lib/format';
import { useItinerary, qk } from '../../lib/queries';
import { LargeTitle, ErrorCard } from '../../components/layout';
import { CoverArt } from '../../components/cards';
import { TravelText } from '../../components/truth';
import { costText } from '../../lib/plan';
import { hrefOf } from '../../components/meta';

function StopRow({ stop, onMenu }) {
  const { t } = useTranslation();
  const f = useFormat();
  const item = stop.item;
  return (
    <li className="flex flex-col gap-1.5">
      {stop.travelFromPrevious && <p className="pl-[68px] text-caption1 text-label-secondary"><TravelText travel={stop.travelFromPrevious} /></p>}
      <div className="card flex items-center gap-3 p-3">
        {item ? <CoverArt item={item} className="h-14 w-14 shrink-0" rounded="rounded-md" iconSize={24} sizes="56px" /> : <span className="h-14 w-14 shrink-0 rounded-md bg-fill-tertiary" />}
        <Link to={item ? hrefOf(item) : '#'} className="min-w-0 flex-1">
          <p className="truncate text-headline">{item?.title || t('plan.unavailable')}</p>
          <p className="text-footnote text-label-secondary tnum">
            {stop.startAt ? `${f.time(stop.startAt)}${stop.endAt ? `–${f.time(stop.endAt)}` : ''} · ` : ''}
            {stop.duration ? f.duration(stop.duration.minutes, { estimate: stop.duration.isEstimate }) : ''}
          </p>
          {stop.note && <p className="truncate text-footnote">{stop.note}</p>}
        </Link>
        <IconButton icon={DotsThree} label={t('plan.stopActions')} variant="plain" onClick={() => onMenu(stop)} />
      </div>
    </li>
  );
}

/** G-27 · Reja — current itinerary by day, conflicts (hours / overlaps) from the backend. */
export default function PlanPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const toast = useToast();
  const qc = useQueryClient();
  const { data: plan, isLoading, isError, error, refetch } = useItinerary();
  const [day, setDay] = useState(1);
  const [menu, setMenu] = useState(null);
  const [settings, setSettings] = useState(false);

  const mutate = useMutation({
    mutationFn: ({ method, path, body }) => api[method](path, body),
    onSuccess: (res, vars) => {
      qc.setQueryData(qk.itinerary, vars.body?.status === 'archived' ? null : res?.itinerary ?? null);
      setMenu(null);
      setSettings(false);
    },
    onError: (err) => toast.show({ type: 'error', text: errorText(err, t) }),
  });

  if (isLoading && plan === undefined) {
    return <div><LargeTitle title={t('tabs.plan')} /><div className="px-screen flex flex-col gap-3"><Skeleton className="h-20 w-full" /><Skeleton className="h-20 w-full" /></div></div>;
  }
  if (isError && plan === undefined) return <div><LargeTitle title={t('tabs.plan')} /><div className="px-screen"><ErrorCard error={error} onRetry={refetch} /></div></div>;

  if (!plan) {
    return (
      <div>
        <LargeTitle title={t('tabs.plan')} />
        <EmptyState
          className="px-screen pt-8"
          icon={CalendarCheck}
          title={t('plan.emptyTitle')}
          body={t('plan.emptyBody')}
          action={(
            <>
              <Button size="l" icon={Sparkle} to="/plan/new">{t('plan.autoCreate')}</Button>
              <Button variant="plain" to="/explore">{t('plan.addManually')}</Button>
            </>
          )}
        />
      </div>
    );
  }

  const current = plan.dayPlans.find((d) => d.day === day) || plan.dayPlans[0];
  const conflicts = plan.conflicts.filter((c) => c.day === current.day);
  const path = `/itineraries/${plan.id}`;
  const end = plan.dayPlans[plan.dayPlans.length - 1]?.date;

  return (
    <div>
      <LargeTitle
        title={plan.title || t('tabs.plan')}
        subtitle={`${f.dateRange(plan.startDate, end)} · ${t('plan.daysCount', { count: plan.days })}${plan.generationMode === 'rule' ? ` · ${t('plan.auto')}` : ''}`}
        actions={<IconButton icon={DotsThree} label={t('plan.settings')} onClick={() => setSettings(true)} />}
      />
      <div className="px-screen flex flex-col gap-4">
        {plan.days > 1 && (
          <Segmented className="w-full" label={t('plan.days')} value={current.day} onChange={setDay} options={plan.dayPlans.map((d) => ({ value: d.day, label: t('plan.dayN', { n: d.day }) }))} />
        )}
        <div className="flex items-baseline justify-between">
          <h2 className="text-title3">{f.date(current.date, { weekday: true })}</h2>
          {current.theme && <span className="text-footnote text-label-secondary">{t(`plan.themes.${current.theme}`, { defaultValue: '' })}</span>}
        </div>

        {conflicts.length > 0 && (
          <ul className="flex flex-col gap-2" aria-label={t('plan.conflicts')}>
            {conflicts.map((c, i) => (
              <li key={`${c.code}-${c.stopId}-${i}`} className="flex gap-2 rounded-md bg-status-warning-bg p-3 text-footnote text-status-warning">
                <WarningCircle size={18} weight="fill" className="shrink-0" aria-hidden />{c.message}
              </li>
            ))}
          </ul>
        )}

        {current.stops.length ? (
          <ol className="flex flex-col gap-2">{current.stops.map((s) => <StopRow key={s.id} stop={s} onMenu={setMenu} />)}</ol>
        ) : (
          <p className="card p-4 text-center text-subhead text-label-secondary">{t('plan.dayEmpty')}</p>
        )}

        <div className="card grid grid-cols-3 divide-x divide-separator py-3 text-center">
          <div><p className="text-headline tnum">{current.summary.stopsCount}</p><p className="text-caption1 text-label-secondary">{t('plan.stops')}</p></div>
          <div><p className="text-headline tnum">≈ {f.duration(current.summary.duration.minutes)}</p><p className="text-caption1 text-label-secondary">{t('plan.time')}</p></div>
          <div><p className="text-headline tnum">{costText(current.summary.cost, f, t)}</p><p className="text-caption1 text-label-secondary">{t('plan.cost')}</p></div>
        </div>
        {current.summary.cost?.unknownPriceCount > 0 && <p className="text-footnote text-label-secondary">{t('plan.unknownPrices', { count: current.summary.cost.unknownPriceCount })}</p>}

        <div className="flex gap-2">
          <Button className="flex-1" variant="tinted" icon={Plus} to="/next">{t('plan.addPlace')}</Button>
          <Button variant="gray" icon={Sparkle} to="/plan/new">{t('plan.regenerate')}</Button>
        </div>
      </div>

      <Sheet open={Boolean(menu)} onClose={() => setMenu(null)} title={menu?.item?.title}>
        {menu && (
          <div className="flex flex-col gap-4">
            {plan.days > 1 && (
              <ListGroup header={t('plan.moveToDay')}>
                {plan.dayPlans.filter((d) => d.day !== menu.day).map((d) => (
                  <ListRow key={d.day} icon={ArrowsDownUp} title={`${t('plan.dayN', { n: d.day })} · ${f.date(d.date)}`} onClick={() => mutate.mutate({ method: 'patch', path, body: { stops: [{ id: menu.id, day: d.day, startAt: null }] } })} />
                ))}
              </ListGroup>
            )}
            {menu.item?.mapLinks?.yandexRoute && (
              <ListGroup><ListRow as="a" icon={MapTrifold} title={t('festival.directions')} href={menu.item.mapLinks.yandexRoute} target="_blank" rel="noreferrer noopener" /></ListGroup>
            )}
            <Button block variant="destructive" icon={Trash} loading={mutate.isPending} onClick={() => mutate.mutate({ method: 'del', path: `${path}/stops/${menu.id}` })}>{t('plan.removeStop')}</Button>
          </div>
        )}
      </Sheet>

      <PlanSettings key={`${plan.id}-${plan.days}-${plan.startDate}`} open={settings} onClose={() => setSettings(false)} plan={plan} busy={mutate.isPending} onSave={(body) => mutate.mutate({ method: 'patch', path, body })} />
    </div>
  );
}

function PlanSettings({ open, onClose, plan, onSave, busy }) {
  const { t } = useTranslation();
  const [startDate, setStartDate] = useState(plan.startDate);
  const [days, setDays] = useState(plan.days);
  const [title, setTitle] = useState(plan.title || '');
  const maxDay = Math.max(1, ...plan.dayPlans.filter((d) => d.stops.length).map((d) => d.day));
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('plan.settings')}
      detent="large"
      footer={<Button block size="l" loading={busy} onClick={() => onSave({ startDate, days, title: title.trim() || null })}>{t('common.save')}</Button>}
    >
      <div className="flex flex-col gap-4">
        <Input label={t('plan.titleLabel')} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder={t('tabs.plan')} />
        <Input type="date" label={t('plan.startDate')} value={startDate} min={todayTashkent()} onChange={(e) => setStartDate(e.target.value)} />
        <div>
          <p className="mb-2 text-subhead font-semibold">{t('plan.days')}</p>
          <Segmented className="w-full" label={t('plan.days')} value={days} onChange={setDays} options={[1, 2, 3, 4, 5, 6, 7].filter((n) => n >= maxDay).map((n) => ({ value: n, label: String(n) }))} />
        </div>
        <Button block variant="destructive" icon={Trash} onClick={() => onSave({ status: 'archived' })}>{t('plan.archive')}</Button>
      </div>
    </Sheet>
  );
}
