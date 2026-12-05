import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, Chip, ChipRow, EmptyState } from '../ui';
import { api } from '../lib/api';
import { InlineBar, ErrorCard, ListSkeleton } from './layout';
import { CatalogRow } from './cards';
import { CATEGORIES_BY_TYPE, moduleOf } from './meta';
import { useSeo } from '../lib/seo';

/** Shared list screen for experiences (G-13) and nature trips (G-15): category chips + cursor list. */
export function ModuleListPage({ type, path, title, intro, extraFilters, extraQuery = {} }) {
  useSeo({ title, description: intro });
  const { t } = useTranslation();
  const [category, setCategory] = useState(null);
  const query = { category, ...extraQuery };
  const list = useInfiniteQuery({
    queryKey: [path, query],
    queryFn: ({ pageParam }) => api.get(path, { ...query, limit: 20, cursor: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (last) => last.nextCursor || undefined,
  });
  const items = list.data?.pages.flatMap((p) => p.items) || [];
  const sponsored = list.data?.pages[0]?.sponsored || [];
  const Icon = moduleOf(type).icon;

  return (
    <div>
      <InlineBar title={title} />
      <div className="px-screen flex flex-col gap-4">
        {intro && <p className="text-subhead text-label-secondary">{intro}</p>}
        <ChipRow label={t('explore.category')}>
          <Chip selected={!category} onClick={() => setCategory(null)}>{t('common.all')}</Chip>
          {(CATEGORIES_BY_TYPE[type] || []).map((c) => <Chip key={c} selected={category === c} onClick={() => setCategory(category === c ? null : c)}>{t(`cat.${c}`)}</Chip>)}
        </ChipRow>
        {extraFilters}
        {list.isLoading ? <ListSkeleton /> : list.isError ? <ErrorCard error={list.error} onRetry={list.refetch} /> : items.length === 0 && sponsored.length === 0 ? (
          <EmptyState icon={Icon} tone={type} title={t('explore.noResults')} body={t('explore.noResultsBody')} />
        ) : (
          <div className="flex flex-col gap-3">
            {items.map((item) => <CatalogRow key={item.id} item={item} />)}
            {list.hasNextPage && <Button variant="gray" loading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>{t('common.loadMore')}</Button>}
            {sponsored.length > 0 && (
              <section aria-label={t('next.partnerOffers')} className="mt-2 flex flex-col gap-3">
                <h2 className="text-footnote font-semibold uppercase text-label-secondary">{t('next.partnerOffers')} · {t('trust.sponsored')}</h2>
                {sponsored.map((item) => <CatalogRow key={`s-${item.id}`} item={item} />)}
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
