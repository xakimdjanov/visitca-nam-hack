import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CaretLeft, CaretRight, Confetti } from '@phosphor-icons/react';
import { Chip, ChipRow, EmptyState, IconButton, Segmented } from '../../ui';
import { cn } from '../../lib/cn';
import { api } from '../../lib/api';
import { useFormat, tashkentParts, todayTashkent } from '../../lib/format';
import { InlineBar, ErrorCard, ListSkeleton } from '../../components/layout';
import { CatalogRow } from '../../components/cards';
import { FESTIVAL_CATEGORIES } from '../../components/meta';
import { useSeo } from '../../lib/seo';

function shiftMonth(month, n) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

function CalendarView() {
  const { t } = useTranslation();
  const f = useFormat();
  const [month, setMonth] = useState(todayTashkent().slice(0, 7));
  const [day, setDay] = useState(null);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['calendar', month], queryFn: () => api.get('/calendar', { month }) });

  const [y, m] = month.split('-').map(Number);
  const firstWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday first
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const marked = new Map((data?.days || []).map((d) => [d.date, d.festivalIds]));
  const today = todayTashkent();
  const ids = day ? marked.get(day) || [] : null;
  const items = (data?.items || []).filter((i) => !ids || ids.includes(i.id));

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-3">
        <div className="mb-2 flex items-center justify-between">
          <IconButton icon={CaretLeft} variant="plain" label={t('festivals.prevMonth')} onClick={() => { setMonth(shiftMonth(month, -1)); setDay(null); }} />
          <h2 className="text-headline">{f.month(`${month}-01`)}</h2>
          <IconButton icon={CaretRight} variant="plain" label={t('festivals.nextMonth')} onClick={() => { setMonth(shiftMonth(month, 1)); setDay(null); }} />
        </div>
        <div className="grid grid-cols-7 text-center text-caption1 text-label-secondary" aria-hidden>
          {t('festivals.weekdaysShort', { returnObjects: true }).map((w) => <span key={w} className="py-1">{w}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-y-1" role="grid">
          {Array.from({ length: firstWeekday }, (_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const date = `${month}-${String(i + 1).padStart(2, '0')}`;
            const has = marked.has(date);
            return (
              <button
                key={date}
                type="button"
                disabled={!has}
                aria-pressed={day === date}
                aria-label={`${f.date(date)}${has ? ` · ${t('festivals.hasEvents')}` : ''}`}
                onClick={() => setDay(day === date ? null : date)}
                className={cn(
                  'relative mx-auto flex h-11 w-11 flex-col items-center justify-center rounded-full text-subhead tnum',
                  date === today && 'font-bold text-tint-text',
                  day === date && 'bg-tint-fill !text-on-tint',
                  !has && 'text-label-secondary',
                )}
              >
                {i + 1}
                {has && <span aria-hidden className={cn('absolute bottom-1.5 h-1.5 w-1.5 rounded-full', day === date ? 'bg-white' : 'bg-module-festival')} />}
              </button>
            );
          })}
        </div>
      </div>
      {isLoading ? <ListSkeleton rows={2} /> : isError ? <ErrorCard error={error} onRetry={refetch} /> : items.length ? (
        <div className="flex flex-col gap-3">{items.map((i) => <CatalogRow key={i.id} item={i} className={i.phase === 'finished' ? 'opacity-70 grayscale' : ''} />)}</div>
      ) : (
        <p className="card p-4 text-center text-subhead text-label-secondary">{t('festivals.noneThisMonth')}</p>
      )}
    </div>
  );
}

/** G-07 · Festival taqvimi — list grouped by month (sticky headers) + calendar; archive separately. */
export default function FestivalsPage() {
  const { t } = useTranslation();
  useSeo({ title: t('module.festivals') });
  const f = useFormat();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'calendar' ? 'calendar' : 'list';
  const [category, setCategory] = useState(null);
  const list = useQuery({ queryKey: ['festivals', 'list', category], queryFn: () => api.get('/festivals', { category, limit: 50 }) });
  const month = todayTashkent().slice(0, 7);
  const archive = useQuery({ queryKey: ['calendar', month], queryFn: () => api.get('/calendar', { month }), enabled: view === 'list' });

  const groups = useMemo(() => {
    const map = new Map();
    (list.data?.items || []).forEach((item) => {
      const key = item.startAt ? tashkentParts(item.startAt).date.slice(0, 7) : 'tba';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    });
    return [...map.entries()];
  }, [list.data]);
  const archived = (archive.data?.items || []).filter((i) => i.phase === 'finished' || i.phase === 'cancelled');

  return (
    <div>
      <InlineBar title={t('module.festivals')} />
      <div className="px-screen flex flex-col gap-4">
        <Segmented
          className="w-full"
          label={t('explore.view')}
          value={view}
          onChange={(v) => setParams(v === 'calendar' ? { view: 'calendar' } : {}, { replace: true })}
          options={[{ value: 'list', label: t('explore.list') }, { value: 'calendar', label: t('festivals.calendar') }]}
        />
        {view === 'calendar' ? <CalendarView /> : (
          <>
            <ChipRow label={t('explore.category')}>
              <Chip selected={!category} onClick={() => setCategory(null)}>{t('common.all')}</Chip>
              {FESTIVAL_CATEGORIES.map((c) => <Chip key={c} selected={category === c} onClick={() => setCategory(category === c ? null : c)}>{t(`cat.${c}`)}</Chip>)}
            </ChipRow>
            {list.isLoading ? <ListSkeleton /> : list.isError ? <ErrorCard error={list.error} onRetry={list.refetch} /> : groups.length === 0 ? (
              <EmptyState icon={Confetti} tone="festival" title={t('festivals.emptyTitle')} body={t('festivals.emptyBody')} />
            ) : groups.map(([key, items]) => (
              <section key={key} aria-label={key}>
                <h2 className="sticky top-[60px] z-10 -mx-4 bg-[color-mix(in_srgb,var(--bg-secondary)_95%,transparent)] px-4 py-2 text-headline backdrop-blur md:-mx-5 md:px-5">
                  {key === 'tba' ? t('event.dateTba') : f.month(`${key}-01`)}
                </h2>
                <div className="flex flex-col gap-3">{items.map((i) => <CatalogRow key={i.id} item={i} />)}</div>
              </section>
            ))}
            {archived.length > 0 && (
              <section aria-labelledby="archive-title" className="opacity-80">
                <h2 id="archive-title" className="py-2 text-headline text-label-secondary">{t('festivals.archive')}</h2>
                <div className="flex flex-col gap-3 grayscale">{archived.map((i) => <CatalogRow key={i.id} item={i} />)}</div>
              </section>
            )}
            <Link to="/festivals?view=calendar" className="py-2 text-center text-subhead font-semibold text-tint-text">{t('festivals.openCalendar')}</Link>
          </>
        )}
      </div>
    </div>
  );
}
