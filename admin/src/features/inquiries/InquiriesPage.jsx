import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CalendarBlank, UsersThree, Info } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useFormat, todayTashkent, addDays } from '../../lib/format';
import {
  Alert, Button, Dialog, Select, Skeleton, Textarea, useToast,
} from '../../ui';
import { PageHeader } from '../../components/Shell';
import { cn } from '../../lib/cn';

export const INQUIRY_STATUSES = ['new', 'confirmed', 'rejected', 'cancelled', 'completed'];
const COL_TONE = {
  new: 'bg-status-info-bg text-status-info', confirmed: 'bg-status-success-bg text-status-success', rejected: 'bg-status-danger-bg text-status-danger',
  cancelled: 'bg-fill-secondary text-label-secondary', completed: 'bg-tint-bg text-tint-text',
};
const PERIODS = { week: 7, month: 30, all: null };

/** confirm (optional reply) · reject / cancel (reason required) · complete */
function ActDialog({ inquiry, action, onClose }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const [text, setText] = useState('');
  const needsReason = action === 'reject' || action === 'cancel';
  const m = useMutation({
    mutationFn: () => api.post(`/admin/inquiries/${inquiry.id}/${action}`, action === 'confirm' ? { reply: text.trim() || null } : needsReason ? { reason: text.trim() } : {}),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['inquiries'] }); toast.show({ type: 'success', text: t(`inquiries.done.${action}`) }); onClose(); },
  });
  const templates = action === 'confirm' ? ['confirm'] : action === 'reject' ? ['noSlot', 'season'] : [];
  return (
    <Dialog
      open
      onClose={onClose}
      title={`${t(`inquiries.action.${action}`)} · ${inquiry.target?.title || inquiry.code}`}
      footer={<><Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button><Button variant={needsReason ? 'destructive' : 'filled'} loading={m.isPending} disabled={needsReason && text.trim().length < 3} onClick={() => m.mutate()}>{t(`inquiries.action.${action}`)}</Button></>}
    >
      <div className="flex flex-col gap-4">
        {m.error && <p role="alert" className="rounded-sm bg-status-danger-bg px-3 py-2 text-subhead text-status-danger">{errorText(m.error, t)}</p>}
        <p className="text-subhead text-label-secondary">{t('inquiries.visibleToGuest')}</p>
        {action !== 'complete' && (
          <>
            {templates.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {templates.map((k) => <button key={k} type="button" onClick={() => setText(t(`inquiries.templates.${k}`))} className="rounded-full bg-fill-tertiary px-3 py-1 text-footnote hover:bg-fill-secondary">{t(`inquiries.templateNames.${k}`)}</button>)}
              </div>
            )}
            <Textarea label={needsReason ? t('inquiries.reason') : t('inquiries.reply')} required={needsReason} rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
          </>
        )}
      </div>
    </Dialog>
  );
}

function InquiryCard({ q, canManage, onAct }) {
  const { t } = useTranslation();
  const f = useFormat();
  return (
    <article className="rounded-md border border-stroke bg-bg-primary p-3">
      <h3 className="text-headline">{q.target?.title || '—'}</h3>
      <ul className="mt-1.5 space-y-1 text-footnote text-label-secondary">
        <li className="flex items-center gap-1.5"><CalendarBlank size={14} aria-hidden />{f.date(q.date)}{q.time ? ` · ${q.time}` : ''}</li>
        <li className="flex items-center gap-1.5"><UsersThree size={14} aria-hidden />{t('inquiries.people', { count: q.people })}</li>
      </ul>
      <p className="mt-1.5 text-footnote text-label-primary">{q.guestLabel}</p>
      {q.partner && <p className="text-footnote text-label-secondary">{q.partner.name}</p>}
      {canManage && q.status === 'new' && (
        <div className="mt-3 flex gap-2">
          <Button size="s" onClick={() => onAct(q, 'confirm')}>{t('inquiries.action.confirm')}</Button>
          <Button size="s" variant="gray" onClick={() => onAct(q, 'reject')}>{t('inquiries.action.reject')}</Button>
        </div>
      )}
      {canManage && q.status === 'confirmed' && (
        <div className="mt-3 flex gap-2">
          <Button size="s" variant="tinted" onClick={() => onAct(q, 'complete')}>{t('inquiries.action.complete')}</Button>
          <Button size="s" variant="gray" onClick={() => onAct(q, 'cancel')}>{t('inquiries.action.cancel')}</Button>
        </div>
      )}
    </article>
  );
}

/** C-12 · So‘rovlar — kanban over GET /admin/inquiries; every action is shown to the guest as a status. */
export default function InquiriesPage() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const canManage = can('inquiries:manage');
  const [partner, setPartner] = useState('');
  const [period, setPeriod] = useState('week');
  const [acting, setActing] = useState(null);
  const range = useMemo(() => {
    const days = PERIODS[period];
    if (!days) return {};
    const today = todayTashkent();
    return { from: addDays(today, -days), to: addDays(today, days) }; // visit date around today
  }, [period]);
  const q = useQuery({
    queryKey: ['inquiries', partner, range],
    queryFn: () => api.get('/admin/inquiries', { partner: partner || undefined, ...range, limit: 100 }),
  });
  const partners = useQuery({ queryKey: ['partners', 'options'], queryFn: () => api.get('/admin/partners', { status: 'approved', limit: 100 }), enabled: can('applications:read') });
  const items = q.data?.items || [];
  const counts = q.data?.counts?.byStatus || {};

  return (
    <>
      <PageHeader
        title={t('pending.inquiries.title')}
        subtitle={q.data ? t('inquiries.subtitle', { count: counts.new || 0 }) : t('pending.inquiries.subtitle')}
        actions={(
          <>
            {partners.data && <Select aria-label={t('inquiries.partner')} className="w-56" value={partner} onChange={(e) => setPartner(e.target.value)} options={[{ value: '', label: t('inquiries.allPartners') }, ...partners.data.items.map((p) => ({ value: p.id, label: p.name }))]} />}
            <Select aria-label={t('inquiries.period')} className="w-40" value={period} onChange={(e) => setPeriod(e.target.value)} options={Object.keys(PERIODS).map((k) => ({ value: k, label: t(`inquiries.periods.${k}`) }))} />
          </>
        )}
      />
      {q.error && <Alert tone="danger" className="mb-4">{errorText(q.error, t)}</Alert>}
      <div className="grid grid-cols-5 gap-3">
        {INQUIRY_STATUSES.map((s) => {
          const col = items.filter((i) => i.status === s);
          return (
            <section key={s} aria-label={t(`status.${s}`)} className="flex min-h-[200px] flex-col gap-2 rounded-lg bg-bg-secondary p-2">
              <header className="flex items-center gap-2 px-1 py-1">
                <span className={cn('rounded-full px-2 py-0.5 text-caption1 font-semibold', COL_TONE[s])}>{t(`status.${s}`)}</span>
                <span className="tnum text-footnote text-label-secondary">{q.data ? counts[s] ?? col.length : ''}</span>
              </header>
              {q.isLoading ? <Skeleton className="h-32" /> : col.length ? col.map((i) => <InquiryCard key={i.id} q={i} canManage={canManage} onAct={(item, action) => setActing({ item, action })} />) : (
                <p className="px-1 py-4 text-center text-footnote text-label-secondary">{t('inquiries.emptyCol')}</p>
              )}
            </section>
          );
        })}
      </div>
      <p className="mt-4 flex items-center gap-2 text-footnote text-label-secondary"><Info size={16} aria-hidden />{t('inquiries.footNote')}</p>
      {acting && <ActDialog inquiry={acting.item} action={acting.action} onClose={() => setActing(null)} />}
    </>
  );
}
