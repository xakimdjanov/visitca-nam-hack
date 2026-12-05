import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CheckCircle, Eye, XCircle } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useFormat, useTr } from '../../lib/format';
import {
  Button, Chip, DataTable, Pill, ConfirmDialog, Dialog, Select, Textarea,
} from '../../ui';
import { useToast } from '../../ui/Toast';
import { PageHeader } from '../../components/Shell';
import { RESOURCES } from '../content/config';

const ALL = Object.keys(RESOURCES);

/** Review queue for the 5 resources the user can publish. */
export function useModerationQueue() {
  const { can } = useAuth();
  const resources = ALL.filter((r) => can(`${r}:publish`));
  const results = useQueries({
    queries: resources.map((r) => ({
      queryKey: ['moderation', r],
      queryFn: () => api.get(`/admin/${r}`, { status: 'review', limit: 200 }),
    })),
  });
  return {
    resources,
    loading: results.some((q) => q.isLoading),
    error: results.find((q) => q.error)?.error,
    refetch: () => results.forEach((q) => q.refetch()),
    total: results.reduce((s, q) => s + (q.data?.total || 0), 0),
    items: results.flatMap((q, i) => (q.data?.items || []).map((item) => ({ ...item, resource: resources[i] }))).sort((a, b) => a.updatedAt.localeCompare(b.updatedAt)),
    counts: Object.fromEntries(resources.map((r, i) => [r, results[i].data?.total ?? 0])),
  };
}

const TEMPLATES = ['missing_source', 'wrong_hours', 'wrong_price', 'duplicate', 'quality', 'other'];

/** Reject with a required reason (POST /admin/{resource}/:id/reject) — the author sees it in the editor. */
function RejectDialog({ item, onClose }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const [template, setTemplate] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const pick = (v) => {
    setTemplate(v);
    if (v && (!reason.trim() || TEMPLATES.some((k) => reason === t(`moderation.templates.${k}`)))) setReason(v === 'other' ? '' : t(`moderation.templates.${v}`));
  };
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api.post(`/admin/${item.resource}/${item.id}/reject`, { reason: reason.trim(), template: template || undefined });
      qc.invalidateQueries({ queryKey: ['moderation'] });
      qc.invalidateQueries({ queryKey: ['content', item.resource] });
      toast.show({ type: 'success', text: t('moderation.rejected') });
      onClose();
    } catch (e) {
      setErr(errorText(e, t));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('moderation.rejectTitle')}
      footer={<><Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button><Button variant="destructive" loading={busy} disabled={reason.trim().length < 3} onClick={submit}>{t('moderation.reject')}</Button></>}
    >
      <div className="flex flex-col gap-4">
        {err && <p role="alert" className="rounded-sm bg-status-danger-bg px-3 py-2 text-subhead text-status-danger">{err}</p>}
        <Select label={t('moderation.template')} placeholder={t('common.choose')} value={template} onChange={(e) => pick(e.target.value)} options={TEMPLATES.map((k) => ({ value: k, label: t(`moderation.templateNames.${k}`) }))} />
        <Textarea label={t('moderation.reason')} required rows={4} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} hint={t('moderation.reasonHint')} />
      </div>
    </Dialog>
  );
}

/** C-09 — one table across resources; publish or reject (reason required). */
export default function ModerationPage() {
  const { t } = useTranslation();
  const tr = useTr();
  const f = useFormat();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const queue = useModerationQueue();
  const [filter, setFilter] = useState('');
  const [publishing, setPublishing] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [busy, setBusy] = useState(false);
  const rows = useMemo(() => queue.items.filter((i) => !filter || i.resource === filter), [queue.items, filter]);

  const publish = async () => {
    setBusy(true);
    try {
      await api.post(`/admin/${publishing.resource}/${publishing.id}/publish`);
      qc.invalidateQueries({ queryKey: ['moderation'] });
      qc.invalidateQueries({ queryKey: ['content', publishing.resource] });
      toast.show({ type: 'success', text: t('editor.done.publish') });
    } catch (err) {
      toast.show({ type: 'error', text: errorText(err, t) });
    } finally {
      setBusy(false);
      setPublishing(null);
    }
  };

  if (!queue.resources.length) {
    return <PageHeader title={t('nav.moderation')} subtitle={t('moderation.noAccess')} />;
  }
  const columns = [
    { id: 'type', header: t('moderation.type'), accessorKey: 'resource', cell: ({ getValue }) => <Pill tone="tint">{t(`content.${getValue()}.one`)}</Pill> },
    { id: 'name', header: t('table.name'), accessorFn: (r) => tr(r.name), cell: ({ row }) => <div><p className="font-semibold">{tr(row.original.name)}</p><p className="font-mono text-caption1 text-label-secondary">{row.original.slug}</p></div> },
    { id: 'region', header: t('editor.region'), accessorFn: (r) => tr(r.region?.name), cell: ({ getValue }) => getValue() || '—' },
    { id: 'trust', header: t('table.trust'), accessorFn: (r) => r.verifiedAt || '', cell: ({ row }) => (row.original.verifiedAt ? <span className="text-footnote text-status-success">{f.date(row.original.verifiedAt)}</span> : <span className="text-footnote text-label-secondary">{t('trust.unverified')}</span>) },
    { id: 'waiting', header: t('moderation.waiting'), accessorKey: 'updatedAt', cell: ({ getValue }) => <span className="tnum text-footnote">{f.relative(getValue())}</span> },
    {
      id: 'actions', header: () => <span className="sr-only">{t('common.actions')}</span>, enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end gap-2">
          <Button size="s" variant="gray" icon={Eye} onClick={(e) => { e.stopPropagation(); navigate(`/${row.original.resource}/${row.original.id}`); }}>{t('moderation.open')}</Button>
          <Button size="s" variant="destructive-tinted" icon={XCircle} onClick={(e) => { e.stopPropagation(); setRejecting(row.original); }}>{t('moderation.reject')}</Button>
          <Button size="s" icon={CheckCircle} onClick={(e) => { e.stopPropagation(); setPublishing(row.original); }}>{t('editor.publish')}</Button>
        </div>
      ),
    },
  ];
  return (
    <>
      <PageHeader title={t('nav.moderation')} subtitle={t('moderation.subtitle', { count: queue.total })} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Chip selected={!filter} onClick={() => setFilter('')} count={queue.total}>{t('common.all')}</Chip>
        {queue.resources.map((r) => <Chip key={r} selected={filter === r} onClick={() => setFilter(r)} count={queue.counts[r]}>{t(`nav.${r}`)}</Chip>)}
      </div>
      <DataTable
        columns={columns}
        data={rows}
        loading={queue.loading}
        error={queue.error && errorText(queue.error, t)}
        onRetry={queue.refetch}
        onRowClick={(r) => navigate(`/${r.resource}/${r.id}`)}
        emptyTitle={t('moderation.empty')}
        emptyBody={t('moderation.emptyBody')}
      />
      {rejecting && <RejectDialog item={rejecting} onClose={() => setRejecting(null)} />}
      <ConfirmDialog open={Boolean(publishing)} onClose={() => setPublishing(null)} onConfirm={publish} loading={busy} destructive={false} title={t('moderation.publishTitle')} body={publishing ? t('moderation.publishBody', { name: tr(publishing.name) }) : ''} confirmLabel={t('editor.publish')} />
    </>
  );
}
