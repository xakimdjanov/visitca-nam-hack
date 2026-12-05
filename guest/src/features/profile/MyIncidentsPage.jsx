import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Lifebuoy } from '@phosphor-icons/react';
import { EmptyState, Pill } from '../../ui';
import { api } from '../../lib/api';
import { useFormat } from '../../lib/format';
import { InlineBar, ErrorCard, ListSkeleton } from '../../components/layout';

const TONE = { new: 'tint', assigned: 'info', in_progress: 'warning', resolved: 'success', closed: 'neutral' };

/** A5 · Murojaatlarim — GET /me/incidents with status chips and the operator's resolution note. */
export default function MyIncidentsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const q = useQuery({ queryKey: ['my-incidents'], queryFn: () => api.get('/me/incidents'), refetchInterval: 60000 });
  const items = q.data?.items || [];
  return (
    <div>
      <InlineBar title={t('live.incident.mine')} fallback="/profile" />
      <div className="px-screen flex flex-col gap-3">
        {q.isLoading ? <ListSkeleton /> : q.isError ? <ErrorCard error={q.error} onRetry={q.refetch} /> : !items.length ? (
          <EmptyState icon={Lifebuoy} title={t('live.incident.empty')} body={t('live.incident.emptyBody')} />
        ) : items.map((i) => (
          <article key={i.id} className="card flex flex-col gap-2 p-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-headline">{t(`live.incident.cats.${i.category}`, { defaultValue: i.category })}</p>
                <p className="text-footnote text-label-secondary">{[i.festival?.title, f.date(i.createdAt, { short: true }), f.time(i.createdAt)].filter(Boolean).join(' · ')}</p>
              </div>
              <Pill tone={TONE[i.status] || 'neutral'}>{t(`live.incident.status.${i.status}`, { defaultValue: i.status })}</Pill>
            </div>
            <p className="whitespace-pre-line text-subhead">{i.text}</p>
            {i.resolutionNote && (
              <p className="rounded-md bg-fill-tertiary p-3 text-subhead"><span className="block text-footnote font-semibold text-label-secondary">{t('live.incident.reply')}</span>{i.resolutionNote}</p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
