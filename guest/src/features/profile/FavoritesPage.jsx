import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Heart, Trash } from '@phosphor-icons/react';
import { ChipRow, Chip, EmptyState, IconButton, useToast } from '../../ui';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { CatalogRow } from '../../components/cards';
import { InlineBar, ErrorCard, ListSkeleton } from '../../components/layout';

const TYPES = ['place', 'festival', 'experience', 'nature', 'quest'];

/** G-08 / G-10 · Saqlanganlar — GET /me/favorites; content no longer public comes back with card: null. */
export default function FavoritesPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const [type, setType] = useState('');
  const q = useQuery({ queryKey: ['favorites'], queryFn: () => api.get('/me/favorites') });
  const remove = useMutation({
    mutationFn: ({ entityType, entityId }) => api.del(`/me/favorites/${entityType}/${entityId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['favorites'] }),
    onError: (e) => toast.show({ type: 'error', text: errorText(e, t) }),
  });
  const all = q.data?.items || [];
  const present = TYPES.filter((k) => all.some((i) => i.entityType === k));
  const items = all.filter((i) => !type || i.entityType === type);

  return (
    <div>
      <InlineBar title={t('favorites.title')} fallback="/profile" />
      <div className="px-screen flex flex-col gap-3">
        {present.length > 1 && (
          <ChipRow>
            <Chip selected={!type} onClick={() => setType('')}>{t('common.all')}</Chip>
            {present.map((k) => <Chip key={k} selected={type === k} onClick={() => setType(k)}>{t(`module.${k}`)}</Chip>)}
          </ChipRow>
        )}
        {q.isLoading ? <ListSkeleton /> : q.isError ? <ErrorCard error={q.error} onRetry={q.refetch} /> : !items.length ? (
          <EmptyState icon={Heart} title={t('favorites.emptyTitle')} body={t('favorites.emptyBody')} />
        ) : items.map((i) => (i.card ? (
          <CatalogRow key={`${i.entityType}:${i.entityId}`} item={{ ...i.card, type: i.card.type || i.entityType }} />
        ) : (
          <div key={`${i.entityType}:${i.entityId}`} className="card flex items-center gap-3 p-3">
            <p className="flex-1 text-subhead text-label-secondary">{t('favorites.unavailable')}</p>
            <IconButton icon={Trash} variant="gray" label={t('favorites.remove')} onClick={() => remove.mutate(i)} />
          </div>
        )))}
      </div>
    </div>
  );
}
