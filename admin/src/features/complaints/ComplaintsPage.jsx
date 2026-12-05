import { useMemo, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { MagnifyingGlass, LockSimple, Eye } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { useDebounced } from '../../lib/useDebounced';
import {
  Button, Chip, ConfirmDialog, DataTable, Dialog, Pill, Select, Skeleton, StatusPill, Textarea, useToast,
} from '../../ui';
import { PageHeader } from '../../components/Shell';

export const FEEDBACK_STATUSES = ['new', 'reviewing', 'fixed', 'answered', 'closed', 'rejected'];
const TOPICS = ['hours', 'price', 'qr', 'location', 'service', 'suggestion', 'other'];
const TOPIC_TONE = { hours: 'warning', price: 'warning', qr: 'danger', location: 'warning', suggestion: 'tint' };

/** Contact stays hidden until asked; the reveal is audited server-side (feedback:contact = super admin). */
function Contact({ ticket }) {
  const { t } = useTranslation();
  const [ask, setAsk] = useState(false);
  const m = useMutation({ mutationFn: () => api.post(`/admin/feedback/${ticket.id}/reveal-contact`) });
  if (!ticket.hasContact) return <span className="text-label-secondary">—</span>;
  if (m.data) return <span className="text-footnote">{[m.data.name, m.data.email].filter(Boolean).join(' · ') || '—'}</span>;
  return (
    <span className="inline-flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
      <LockSimple size={14} className="text-label-secondary" aria-hidden />
      <span className="text-label-secondary">•••• {t('complaints.hidden')}</span>
      <button type="button" className="font-semibold text-tint-text hover:underline" onClick={() => setAsk(true)}>{t('complaints.show')}</button>
      <ConfirmDialog
        open={ask}
        onClose={() => setAsk(false)}
        onConfirm={() => m.mutate(undefined, { onSettled: () => setAsk(false) })}
        loading={m.isPending}
        destructive={false}
        title={t('complaints.revealTitle')}
        body={m.error ? errorText(m.error, t) : t('complaints.revealBody')}
        confirmLabel={t('complaints.show')}
      />
    </span>
  );
}

function TicketDialog({ id, onClose }) {
  const { t } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const toast = useToast();
  const { can } = useAuth();
  const canManage = can('feedback:manage');
  const q = useQuery({ queryKey: ['feedback', id], queryFn: () => api.get(`/admin/feedback/${id}`) });
  const [v, setV] = useState(null);
  const ticket = q.data;
  const form = v || (ticket && { status: ticket.status, topic: ticket.topic, moderatorNote: ticket.moderatorNote || '', replyText: ticket.replyText || '' });
  const set = (k) => (e) => setV({ ...form, [k]: e.target.value });
  const save = useMutation({
    mutationFn: () => {
      const body = {};
      if (form.status !== ticket.status) body.status = form.status;
      if (form.topic !== ticket.topic) body.topic = form.topic;
      if (form.moderatorNote !== (ticket.moderatorNote || '')) body.moderatorNote = form.moderatorNote || null;
      if (form.replyText !== (ticket.replyText || '')) body.replyText = form.replyText || null;
      return api.patch(`/admin/feedback/${id}`, body);
    },
    onSuccess: (data) => {
      qc.setQueryData(['feedback', id], data);
      qc.invalidateQueries({ queryKey: ['feedback', 'list'] });
      setV(null);
      toast.show({ type: 'success', text: t('staff.saved') });
    },
  });
  const statusOptions = ticket ? [ticket.status, ...(ticket.allowedStatuses || [])] : [];

  return (
    <Dialog
      open
      onClose={onClose}
      size="l"
      title={ticket ? `#${ticket.code} · ${ticket.entity?.title || t(`complaints.entity.${ticket.entity?.type}`, { defaultValue: '—' })}` : t('common.loading')}
      footer={canManage && ticket ? <><Button variant="outline" onClick={onClose}>{t('common.close')}</Button><Button loading={save.isPending} disabled={!v} onClick={() => save.mutate()}>{t('common.save')}</Button></> : <Button variant="outline" onClick={onClose}>{t('common.close')}</Button>}
    >
      {!ticket ? <Skeleton className="h-40" /> : (
        <div className="flex flex-col gap-4">
          {save.error && <p role="alert" className="rounded-sm bg-status-danger-bg px-3 py-2 text-subhead text-status-danger">{errorText(save.error, t)}</p>}
          <div className="flex flex-wrap items-center gap-2 text-footnote text-label-secondary">
            <StatusPill status={ticket.status} />
            <Pill tone={TOPIC_TONE[ticket.topic] || 'neutral'}>{t(`complaints.topics.${ticket.topic}`)}</Pill>
            <span>{t(`complaints.issue.${ticket.issueType}`, { defaultValue: ticket.issueType })}</span>
            <span>· {f.dateTime(ticket.createdAt)}</span>
          </div>
          <p className="rounded-sm bg-table-head px-3 py-2.5 text-subhead">{ticket.description || <span className="text-label-secondary">{t('complaints.noText')}</span>}</p>
          <p className="text-footnote"><span className="text-label-secondary">{t('complaints.contact')}: </span><Contact ticket={ticket} /></p>
          {canManage && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Select label={t('table.status')} value={form.status} onChange={set('status')} options={statusOptions.map((s) => ({ value: s, label: t(`status.${s}`) }))} />
                <Select label={t('complaints.topic')} value={form.topic} onChange={set('topic')} options={TOPICS.map((k) => ({ value: k, label: t(`complaints.topics.${k}`) }))} />
              </div>
              <Textarea label={t('complaints.note')} hint={t('complaints.noteHint')} rows={3} maxLength={2000} value={form.moderatorNote} onChange={set('moderatorNote')} />
              <Textarea label={t('complaints.reply')} hint={t('complaints.replyHint')} rows={3} maxLength={2000} value={form.replyText} onChange={set('replyText')} />
            </>
          )}
          {ticket.events?.length > 0 && (
            <section>
              <h3 className="mb-2 text-headline">{t('complaints.history')}</h3>
              <ol className="space-y-1.5 text-footnote">
                {ticket.events.map((e, i) => (
                  <li key={`${e.at}-${i}`} className="flex gap-2"><span className="tnum shrink-0 text-label-secondary">{f.dateTime(e.at)}</span><span>{e.fromStatus ? `${t(`status.${e.fromStatus}`)} → ` : ''}{t(`status.${e.toStatus}`)}{e.actor?.name ? ` · ${e.actor.name}` : ''}{e.comment ? ` — ${e.comment}` : ''}</span></li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}
    </Dialog>
  );
}

/** C-13 · Fikr va shikoyatlar — GET/PATCH /admin/feedback. Contacts never in the list. */
export default function ComplaintsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const term = useDebounced(q.trim(), 350);
  const list = useInfiniteQuery({
    queryKey: ['feedback', 'list', status, term],
    queryFn: ({ pageParam }) => api.get('/admin/feedback', { status: status || undefined, q: term || undefined, limit: 50, cursor: pageParam || undefined }),
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor,
  });
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) || [], [list.data]);
  const counts = list.data?.pages[0]?.counts?.byStatus;
  const all = counts ? Object.values(counts).reduce((s, n) => s + n, 0) : undefined;

  const columns = [
    { id: 'code', header: t('complaints.ticket'), accessorKey: 'code', meta: { width: 96 }, cell: ({ getValue }) => <span className="font-mono text-footnote font-semibold">#{getValue()}</span> },
    { id: 'topic', header: t('complaints.topic'), accessorKey: 'topic', cell: ({ getValue }) => <Pill tone={TOPIC_TONE[getValue()] || 'neutral'}>{t(`complaints.topics.${getValue()}`)}</Pill> },
    { id: 'entity', header: t('complaints.object'), accessorFn: (r) => r.entity?.title || '', cell: ({ row: { original: r } }) => r.entity?.title || t(`complaints.entity.${r.entity?.type}`, { defaultValue: '—' }) },
    { id: 'text', header: t('complaints.message'), enableSorting: false, cell: ({ row: { original: r } }) => <span className="line-clamp-2 max-w-[320px] text-label-secondary">{r.description || t(`complaints.issue.${r.issueType}`, { defaultValue: r.issueType })}</span> },
    { id: 'status', header: t('table.status'), accessorKey: 'status', cell: ({ getValue }) => <StatusPill status={getValue()} /> },
    { id: 'contact', header: t('complaints.contact'), enableSorting: false, cell: ({ row }) => <Contact ticket={row.original} /> },
    { id: 'time', header: t('complaints.time'), accessorKey: 'createdAt', cell: ({ getValue }) => <span className="tnum whitespace-nowrap">{f.relative(getValue())}</span> },
    { id: 'open', header: () => <span className="sr-only">{t('common.actions')}</span>, enableSorting: false, meta: { width: 48 }, cell: () => <Eye size={16} className="text-label-secondary" aria-hidden /> },
  ];

  return (
    <>
      <PageHeader title={t('pending.complaints.title')} subtitle={counts ? t('complaints.subtitle', { count: counts.new || 0 }) : undefined} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative w-64">
          <span className="sr-only">{t('common.search')}</span>
          <MagnifyingGlass size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-label-secondary" aria-hidden />
          <input type="search" className="search-input pl-9" placeholder={t('complaints.searchPh')} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <Chip selected={!status} onClick={() => setStatus('')} count={all}>{t('common.all')}</Chip>
        {FEEDBACK_STATUSES.map((s) => <Chip key={s} selected={status === s} onClick={() => setStatus(status === s ? '' : s)} count={counts ? counts[s] || 0 : undefined}>{t(`status.${s}`)}</Chip>)}
      </div>
      <DataTable
        columns={columns}
        data={items}
        loading={list.isLoading}
        error={list.error && errorText(list.error, t)}
        onRetry={() => list.refetch()}
        onRowClick={(r) => setOpen(r.id)}
        emptyTitle={t('complaints.empty')}
        hasMore={list.hasNextPage}
        loadingMore={list.isFetchingNextPage}
        onLoadMore={() => list.fetchNextPage()}
      />
      <p className="mt-4 flex items-center gap-2 text-footnote text-label-secondary"><LockSimple size={16} aria-hidden />{t('complaints.piiNote')}</p>
      {open && <TicketDialog id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
