import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Heart } from '@phosphor-icons/react';
import { IconButton, useToast } from '../ui';
import { api } from '../lib/api';
import { errorText } from '../lib/errors';

/**
 * Heart in the detail HeroBar — POST/DELETE /me/favorites (anonymous session is enough).
 * Optimistic: the detail cache flips at once and rolls back on error.
 */
export function FavoriteButton({ type, item, queryKey }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const on = Boolean(item?.isFavorite);
  const m = useMutation({
    mutationFn: (next) => (next
      ? api.post('/me/favorites', { entityType: type, entityId: item.id })
      : api.del(`/me/favorites/${type}/${item.id}`)),
    onMutate: (next) => {
      const prev = qc.getQueryData(queryKey);
      qc.setQueryData(queryKey, (d) => (d ? { ...d, isFavorite: next } : d));
      return { prev };
    },
    onError: (e, _next, ctx) => {
      qc.setQueryData(queryKey, ctx?.prev);
      toast.show({ type: 'error', text: errorText(e, t) });
    },
    onSuccess: (_r, next) => toast.show({ type: 'success', text: t(next ? 'favorites.added' : 'favorites.removed') }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['favorites'] }),
  });
  if (!item?.id) return null;
  return (
    <IconButton
      icon={Heart}
      weight={on ? 'fill' : 'regular'}
      className={on ? 'text-status-danger' : undefined}
      label={t(on ? 'favorites.remove' : 'favorites.add')}
      aria-pressed={on}
      variant="clear"
      disabled={m.isPending}
      onClick={() => m.mutate(!on)}
    />
  );
}
