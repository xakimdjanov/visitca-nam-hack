import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CalendarBlank, UsersThree, ChatCircleText, PaperPlaneTilt } from '@phosphor-icons/react';
import { Button, EmptyState, Pill, Sheet } from '../../ui';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { hrefOf } from '../../components/meta';
import { InlineBar, ErrorCard, ListSkeleton } from '../../components/layout';

const TONE = { new: 'tint', confirmed: 'success', rejected: 'danger', cancelled: 'neutral', completed: 'neutral' };

/** G-14 · Mening so‘rovlarim — GET /me/inquiries; the partner's answer shows up as a status (push is P2). */
export default function MyInquiriesPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['my-inquiries'], queryFn: () => api.get('/me/inquiries') });
  const [cancelling, setCancelling] = useState(null);
  const cancel = useMutation({
    mutationFn: (id) => api.post(`/me/inquiries/${id}/cancel`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-inquiries'] }); setCancelling(null); },
  });
  const items = q.data?.items || [];

  return (
    <div>
      <InlineBar title={t('inquiry.mine')} fallback="/profile" />
      <div className="px-screen flex flex-col gap-3">
        {q.isLoading ? <ListSkeleton /> : q.isError ? <ErrorCard error={q.error} onRetry={q.refetch} /> : !items.length ? (
          <EmptyState icon={PaperPlaneTilt} title={t('inquiry.emptyTitle')} body={t('inquiry.emptyBody')} action={<Button variant="tinted" to="/experiences">{t('inquiry.browse')}</Button>} />
        ) : items.map((i) => (
          <article key={i.id} className="card flex flex-col gap-2 p-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                {i.target?.title
                  ? <Link to={hrefOf({ type: i.target.type, id: i.target.id })} className="text-headline text-label-primary">{i.target.title}</Link>
                  : <p className="text-headline text-label-secondary">{t('inquiry.unavailable')}</p>}
                <p className="tnum font-mono text-caption1 text-label-secondary">{i.code}</p>
              </div>
              <Pill tone={TONE[i.status] || 'neutral'}>{t(`inquiry.status.${i.status}`)}</Pill>
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-footnote text-label-secondary">
              <li className="inline-flex items-center gap-1.5"><CalendarBlank size={14} aria-hidden />{f.date(i.date, { weekday: true })}{i.time ? ` · ${i.time}` : ''}</li>
              <li className="inline-flex items-center gap-1.5"><UsersThree size={14} aria-hidden />{t('inquiry.peopleCount', { count: i.people })}</li>
            </ul>
            {(i.partnerReply || i.rejectionReason) && (
              <p className={`flex gap-2 rounded-md px-3 py-2 text-subhead ${i.rejectionReason ? 'bg-status-danger-bg' : 'bg-fill-tertiary'}`}>
                <ChatCircleText size={18} className="mt-0.5 shrink-0 text-label-secondary" aria-hidden />
                <span>{i.rejectionReason || i.partnerReply}</span>
              </p>
            )}
            {i.status === 'cancelled' && i.cancelledBy && i.cancelledBy !== 'guest' && <p className="text-footnote text-label-secondary">{t('inquiry.cancelledByPartner')}</p>}
            {i.canCancel && <Button variant="plain" className="self-start px-0 text-status-danger" onClick={() => setCancelling(i)}>{t('inquiry.cancel')}</Button>}
          </article>
        ))}
      </div>
      <Sheet
        open={Boolean(cancelling)}
        onClose={() => { cancel.reset(); setCancelling(null); }}
        alert
        title={t('inquiry.cancelTitle')}
        footer={(
          <>
            <Button block variant="destructive" loading={cancel.isPending} onClick={() => cancel.mutate(cancelling.id)}>{t('inquiry.cancel')}</Button>
            <Button block variant="plain" onClick={() => { cancel.reset(); setCancelling(null); }}>{t('common.back')}</Button>
          </>
        )}
      >
        <p className="text-center text-subhead text-label-secondary">{cancelling?.target?.title}</p>
        {cancel.error && <p role="alert" className="mt-3 rounded-md bg-status-danger-bg px-3 py-2 text-subhead text-status-danger">{errorText(cancel.error, t)}</p>}
      </Sheet>
    </div>
  );
}
