import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Minus, ArrowCounterClockwise, Receipt, Gift } from '@phosphor-icons/react';
import { Button, Chip, EmptyState } from '../../ui';
import { cn } from '../../lib/cn';
import { api } from '../../lib/api';
import { useFormat, tashkentParts, todayTashkent, addDays } from '../../lib/format';
import { qk } from '../../lib/queries';
import { InlineBar, ErrorCard, ListSkeleton } from '../../components/layout';
import { features } from '../../config/features';

const ICON = { refund: ArrowCounterClockwise, redemption: Minus };

export function useLedger() {
  return useInfiniteQuery({
    queryKey: qk.ledger,
    queryFn: ({ pageParam }) => api.get('/passport', { cursor: pageParam, limit: 30 }),
    initialPageParam: undefined,
    getNextPageParam: (last) => last.ledger?.nextCursor || undefined,
  });
}

/** G-25 list: filter chips, entries grouped by Tashkent day ("BUGUN · 4-DEKABR"). */
export function Ledger() {
  const { t } = useTranslation();
  const f = useFormat();
  const q = useLedger();
  const [filter, setFilter] = useState('all');
  const items = (q.data?.pages.flatMap((p) => p.ledger?.items || []) || []).filter((e) => filter === 'all' || (filter === 'earned' ? e.amount > 0 : e.amount < 0));
  const today = todayTashkent();
  const dayLabel = (date) => {
    const d = f.date(date).toUpperCase();
    if (date === today) return `${t('passport.today')} · ${d}`;
    if (date === addDays(today, -1)) return `${t('passport.yesterday')} · ${d}`;
    return d;
  };
  const groups = [];
  items.forEach((e) => {
    const day = tashkentParts(e.createdAt).date;
    if (!groups.length || groups[groups.length - 1].day !== day) groups.push({ day, items: [] });
    groups[groups.length - 1].items.push(e);
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2" role="group" aria-label={t('passport.history')}>
        {['all', 'earned', 'spent'].map((k) => <Chip key={k} selected={filter === k} onClick={() => setFilter(k)}>{t(`passport.ledgerFilter.${k}`)}</Chip>)}
      </div>
      {q.isLoading ? <ListSkeleton /> : q.isError ? <ErrorCard error={q.error} onRetry={q.refetch} /> : !groups.length ? (
        <EmptyState icon={Receipt} tone="passport" title={t('passport.noPoints')} body={t('passport.emptyBody')} />
      ) : groups.map((g) => (
        <section key={g.day} aria-label={dayLabel(g.day)}>
          <h3 className="mb-1.5 px-1 text-caption1 font-semibold text-label-secondary">{dayLabel(g.day)}</h3>
          <ul className="card divide-y divide-separator">
            {g.items.map((e) => {
              const Icon = ICON[e.sourceType] || (e.amount >= 0 ? Plus : Minus);
              const positive = e.amount >= 0;
              return (
                <li key={e.id} className="flex items-center gap-3 px-4 py-3">
                  <span aria-hidden className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', e.sourceType === 'refund' ? 'bg-fill-tertiary text-label-secondary' : positive ? 'bg-status-success-bg text-status-success' : 'bg-status-danger-bg text-status-danger')}>
                    <Icon size={16} weight="bold" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body">{t(`passport.source.${e.sourceType}`, { defaultValue: e.sourceType })}{e.label ? ` · ${e.label}` : ''}</p>
                    <p className="tnum text-footnote text-label-secondary">{f.time(e.createdAt)}</p>
                  </div>
                  <span className={cn('tnum text-headline', positive ? (e.sourceType === 'refund' ? 'text-label-primary' : 'text-status-success') : 'text-status-danger')}>{positive ? '+' : '−'}{Math.abs(e.amount)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {q.hasNextPage && <Button variant="gray" loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>{t('common.loadMore')}</Button>}
    </div>
  );
}

/** G-25 · Ball tarixi — balance card + ledger. */
export default function PointsPage() {
  const { t } = useTranslation();
  const q = useLedger();
  const balance = q.data?.pages[0]?.balance;
  return (
    <div>
      <InlineBar title={t('passport.history')} fallback="/passport" />
      <div className="px-screen flex flex-col gap-4">
        <div className="flex items-center gap-3 rounded-lg bg-module-passport-bg p-4">
          <div className="min-w-0 flex-1">
            <p className="text-caption1 font-semibold text-module-passport">{t('passport.balance')}</p>
            <p className="tnum text-large-title">{balance ?? '—'} <span className="text-title3">{t('passport.points')}</span></p>
          </div>
          {features.rewards && <Button size="s" icon={Gift} to="/passport?tab=rewards">{t('passport.tabs.rewards')}</Button>}
        </div>
        <Ledger />
      </div>
    </div>
  );
}
