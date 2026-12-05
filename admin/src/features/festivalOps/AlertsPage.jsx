import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, WarningOctagon, Warning, Info, X } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat, toLocalInput, fromLocalInput } from '../../lib/format';
import { cn } from '../../lib/cn';
import { ALERT_CATEGORIES, ALERT_SEVERITY } from '../../lib/festivalOps';
import { Alert, Button, ConfirmDialog, DataTable, Dialog, Input, Pill, Segmented, Select, useToast } from '../../ui';
import { PageHeader } from '../../components/Shell';
import { FestivalSelect, I18nText, i18nPayload, useAllLanguages } from './shared';

const TABS = ['scheduled', 'active', 'expired', 'cancelled'];
const SEV_TONE = { critical: 'danger', warning: 'warning', info: 'info' };
const SEV_ICON = { critical: WarningOctagon, warning: Warning, info: Info };
const SEV_BOX = { critical: 'bg-status-danger text-white', warning: 'bg-status-warning-bg text-status-warning', info: 'bg-status-info-bg text-status-info' };
const plus2h = () => new Date(Date.now() + 2 * 3600_000).toISOString();

/** How the guest sees it (same layout as the guest banner). */
function GuestPreview({ severity, title, body }) {
  const { t } = useTranslation();
  const Icon = SEV_ICON[severity] || Info;
  return (
    <div>
      <p className="field-label">{t('fops.alerts.preview')}</p>
      <div className="mx-auto max-w-[390px] rounded-lg bg-fill-tertiary p-3">
        <div className={cn('flex items-start gap-3 rounded-md p-3', SEV_BOX[severity])}>
          <Icon size={22} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-caption1 font-semibold uppercase tracking-wide opacity-80">{t(`fops.severity.${severity}`)}</p>
            <p className="text-headline">{title || t('fops.alerts.titlePh')}</p>
            {body && <p className="mt-0.5 whitespace-pre-line text-subhead">{body}</p>}
          </div>
          {severity !== 'critical' && <X size={18} weight="bold" className="shrink-0" aria-hidden />}
        </div>
      </div>
      <p className="mt-1 text-caption1 text-label-secondary">{t(severity === 'critical' ? 'fops.alerts.criticalNote' : 'fops.alerts.dismissNote')}</p>
    </div>
  );
}

/** Create / edit. An active alert may change only its end time and text (backend: 409 ALERT_ACTIVE otherwise). */
function AlertForm({ alert, defaults, texts, onClose }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const locked = alert?.status === 'active';
  const [v, setV] = useState(() => ({
    festivalId: alert?.festivalId || defaults.festivalId || '',
    zoneId: alert?.zoneId || '',
    category: alert?.category || 'general',
    severity: alert?.severity || 'warning',
    title: alert ? texts(alert.id, 'title') : {},
    body: alert ? texts(alert.id, 'body') : {},
    publishAt: toLocalInput(alert?.publishAt || new Date().toISOString()),
    expireAt: toLocalInput(alert?.expireAt || plus2h()),
  }));
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e?.target ? e.target.value : e, ...(k === 'festivalId' && { zoneId: '' }) }));
  const zones = useQuery({ queryKey: ['ops-zones', v.festivalId], queryFn: () => api.get(`/admin/festivals/${v.festivalId}/zones`), enabled: Boolean(v.festivalId) });
  const save = useMutation({
    mutationFn: () => {
      const text = { title: i18nPayload(v.title), body: i18nPayload(v.body) };
      if (locked) return api.patch(`/admin/alerts/${alert.id}`, { ...text, expireAt: fromLocalInput(v.expireAt) });
      const body = {
        ...text, festivalId: v.festivalId || null, zoneId: v.zoneId || null, category: v.category, severity: v.severity, publishAt: fromLocalInput(v.publishAt), expireAt: fromLocalInput(v.expireAt),
      };
      return alert ? api.patch(`/admin/alerts/${alert.id}`, body) : api.post('/admin/alerts', body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ops-alerts'] });
      qc.invalidateQueries({ queryKey: ['i18n-list'] });
      qc.invalidateQueries({ queryKey: ['control'] });
      toast.show({ type: 'success', text: t('fops.alerts.saved') });
      onClose();
    },
  });
  const ok = v.title.uz?.trim() && v.festivalId && v.expireAt && (!v.publishAt || v.expireAt > v.publishAt);
  return (
    <Dialog
      open
      onClose={onClose}
      size="l"
      title={alert ? t('fops.alerts.edit') : t('fops.alerts.add')}
      footer={(
        <>
          <Button variant="gray" onClick={onClose}>{t('common.cancel')}</Button>
          <Button loading={save.isPending} disabled={!ok} onClick={() => save.mutate()}>{alert ? t('common.save') : t('fops.alerts.publish')}</Button>
        </>
      )}
    >
      <div className="grid gap-5 lg:grid-cols-[1fr_minmax(0,360px)]">
        <div className="flex flex-col gap-4">
          {locked && <Alert tone="info">{t('fops.alerts.lockedNote')}</Alert>}
          <div className="grid grid-cols-2 gap-3">
            <Select label={t('fops.alerts.category')} disabled={locked} value={v.category} onChange={set('category')} options={ALERT_CATEGORIES.map((c) => ({ value: c, label: t(`fops.alertCat.${c}`) }))} />
            <div>
              <p className="field-label">{t('fops.alerts.severity')}</p>
              <Segmented label={t('fops.alerts.severity')} value={v.severity} onChange={locked ? () => {} : set('severity')} options={ALERT_SEVERITY.map((s) => ({ value: s, label: t(`fops.severity.${s}`) }))} />
            </div>
            <FestivalSelect label={t('fops.festival')} value={v.festivalId} onChange={locked ? () => {} : set('festivalId')} />
            <Select label={t('fops.alerts.scope')} disabled={locked || !v.festivalId} value={v.zoneId} onChange={set('zoneId')} placeholder={t('fops.alerts.wholeFestival')} options={(zones.data?.items || []).map((z) => ({ value: z.id, label: z.name }))} />
          </div>
          <I18nText label={t('fops.alerts.title')} value={v.title} onChange={set('title')} required maxLength={150} />
          <I18nText label={t('fops.alerts.body')} value={v.body} onChange={set('body')} multiline maxLength={1000} />
          <div className="grid grid-cols-2 gap-3">
            <Input type="datetime-local" label={t('fops.alerts.publishAt')} disabled={locked} value={v.publishAt} onChange={set('publishAt')} />
            <Input type="datetime-local" label={t('fops.alerts.expireAt')} required value={v.expireAt} onChange={set('expireAt')} />
          </div>
          {save.error && <Alert tone="danger">{save.error.code === 'ALERT_ACTIVE' ? t('fops.alerts.lockedNote') : errorText(save.error, t)}</Alert>}
        </div>
        <GuestPreview severity={v.severity} title={v.title.uz} body={v.body.uz} />
      </div>
    </Dialog>
  );
}

/** B3 · Alertlar (SA, ORG) — GET /admin/alerts?status&festivalId; create / edit / cancel. */
export default function AlertsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const festivalId = params.get('festivalId') || '';
  const [tab, setTab] = useState('active');
  const [form, setForm] = useState(null); // { alert? }
  const [cancelling, setCancelling] = useState(null);
  const query = { status: tab, festivalId: festivalId || undefined, limit: 100 };
  const q = useQuery({ queryKey: ['ops-alerts', query], queryFn: () => api.get('/admin/alerts', query) });
  const texts = useAllLanguages('/admin/alerts', Boolean(form?.alert), query);
  const cancel = useMutation({
    mutationFn: (id) => api.post(`/admin/alerts/${id}/cancel`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ops-alerts'] });
      qc.invalidateQueries({ queryKey: ['control'] });
      setCancelling(null);
      toast.show({ type: 'success', text: t('fops.alerts.cancelled') });
    },
    onError: (err) => toast.show({ type: 'error', text: errorText(err, t) }),
  });
  const waiting = form?.alert && !texts(form.alert.id, 'title').uz;
  const editable = (a) => ['scheduled', 'active'].includes(a.status);

  const columns = [
    { id: 'severity', header: t('fops.alerts.severity'), cell: ({ row }) => <Pill tone={SEV_TONE[row.original.severity]}>{t(`fops.severity.${row.original.severity}`)}</Pill> },
    { accessorKey: 'title', header: t('fops.alerts.title'), cell: ({ row }) => <span className="block max-w-[340px] truncate font-medium">{row.original.title}</span> },
    { id: 'category', header: t('fops.alerts.category'), cell: ({ row }) => t(`fops.alertCat.${row.original.category}`) },
    { id: 'scope', header: t('fops.alerts.scope'), cell: ({ row }) => (row.original.zoneId ? t('fops.alerts.zoneScope') : row.original.festivalId ? t('fops.alerts.wholeFestival') : t('fops.alerts.regionScope')) },
    { id: 'time', header: t('fops.alerts.window'), cell: ({ row }) => <span className="tnum text-footnote">{f.dateTime(row.original.publishAt)} → {f.dateTime(row.original.expireAt)}</span> },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => editable(row.original) && (
        <div className="flex justify-end gap-2">
          <Button size="s" variant="gray" onClick={(e) => { e.stopPropagation(); setForm({ alert: row.original }); }}>{t('common.edit')}</Button>
          <Button size="s" variant="destructive-tinted" onClick={(e) => { e.stopPropagation(); setCancelling(row.original); }}>{t('fops.alerts.cancel')}</Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title={t('fops.alerts.title2')} subtitle={t('fops.alerts.subtitle')} actions={<Button icon={Plus} onClick={() => setForm({})}>{t('fops.alerts.add')}</Button>} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Segmented label={t('fops.alerts.tabs')} value={tab} onChange={setTab} options={TABS.map((s) => ({ value: s, label: t(`fops.alertStatus.${s}`) }))} />
        <FestivalSelect className="w-72" includeAll value={festivalId} onChange={(id) => setParams(id ? { festivalId: id } : {}, { replace: true })} />
      </div>
      <div className="card">
        <DataTable columns={columns} data={q.data?.items} loading={q.isLoading} error={q.error} onRetry={q.refetch} emptyTitle={t('fops.alerts.empty')} />
      </div>
      {form && !waiting && <AlertForm alert={form.alert} defaults={{ festivalId }} texts={texts} onClose={() => setForm(null)} />}
      <ConfirmDialog
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        onConfirm={() => cancel.mutate(cancelling.id)}
        loading={cancel.isPending}
        title={t('fops.alerts.cancelTitle')}
        body={cancelling?.title}
        confirmLabel={t('fops.alerts.cancel')}
      />
    </>
  );
}
