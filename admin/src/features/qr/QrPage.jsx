import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Plus, Printer, ArrowsClockwise, Prohibit, Copy, X,
} from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { apiOrigin } from '../../config/env';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useFormat, useTr, toLocalInput, fromLocalInput } from '../../lib/format';
import {
  Button, Chip, DataTable, StatusPill, Pill, ConfirmDialog, Dialog, Select, Input, Checkbox, Segmented, IconButton, Alert,
} from '../../ui';
import { useToast } from '../../ui/Toast';
import { PageHeader } from '../../components/Shell';

const STATES = ['active', 'scheduled', 'expired', 'revoked'];

/** Labels for QR targets: checkpoints (via quests), festivals, locations — only what the role may read. */
function useTargets() {
  const { can } = useAuth();
  const tr = useTr();
  const quests = useQuery({ queryKey: ['content', 'quests', 'qrTargets'], queryFn: () => api.get('/admin/quests', { limit: 200 }).then((r) => r.items), enabled: can('quests:read') });
  const festivals = useQuery({ queryKey: ['content', 'festivals', 'qrTargets'], queryFn: () => api.get('/admin/festivals', { limit: 200 }).then((r) => r.items), enabled: can('festivals:read') });
  const locations = useQuery({ queryKey: ['content', 'locations', 'qrTargets'], queryFn: () => api.get('/admin/locations', { limit: 200 }).then((r) => r.items), enabled: can('locations:read') });
  return useMemo(() => {
    const labels = new Map();
    const checkpoints = [];
    (quests.data || []).forEach((q) => (q.checkpoints || []).forEach((cp) => {
      const label = `${tr(q.name)} · #${cp.sequence} ${tr(cp.location?.name)}`;
      labels.set(cp.id, label);
      checkpoints.push({ id: cp.id, label, questId: q.id });
    }));
    (festivals.data || []).forEach((f) => labels.set(f.id, tr(f.name)));
    (locations.data || []).forEach((l) => labels.set(l.id, tr(l.name)));
    return {
      labels,
      checkpoints,
      festivals: (festivals.data || []).map((f) => ({ id: f.id, label: tr(f.name) })),
      locations: (locations.data || []).map((l) => ({ id: l.id, label: tr(l.name) })),
    };
  }, [quests.data, festivals.data, locations.data, tr]);
}

/**
 * QR thumbnail. The API answers with Cross-Origin-Resource-Policy: same-origin, so a plain cross-origin <img>
 * is blocked; a CORS fetch is allowed -> blob URL (cached by React Query).
 */
function QrThumb({ row }) {
  const { t } = useTranslation();
  const img = useQuery({
    queryKey: ['qr', 'image', row.shortCode],
    queryFn: async () => {
      const res = await fetch(`${apiOrigin}${row.svgUrl}`);
      if (!res.ok) throw new Error(String(res.status));
      return URL.createObjectURL(await res.blob());
    },
    staleTime: Infinity,
    gcTime: 10 * 60_000,
  });
  if (!img.data) return <span aria-hidden className="block h-12 w-12 rounded bg-fill-tertiary" />;
  return <img src={img.data} alt={t('qr.imageAlt', { code: row.shortCode })} className={`h-12 w-12 rounded bg-white p-0.5 ${row.state !== 'active' ? 'opacity-40' : ''}`} />;
}

function CreateDialog({ onClose, targets, preset }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const [v, setV] = useState({
    kind: preset?.kind || 'checkpoint',
    targetType: preset?.targetType || (preset?.kind === 'entry' ? 'festival' : 'checkpoint'),
    targetId: preset?.targetId || '',
    validFrom: null,
    validTo: null,
    revokePrevious: Boolean(preset?.rotate),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const options = v.kind === 'checkpoint' ? targets.checkpoints : v.targetType === 'festival' ? targets.festivals : targets.locations;
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = { kind: v.kind, targetType: v.kind === 'checkpoint' ? 'checkpoint' : v.targetType, targetId: v.targetId, revokePrevious: v.revokePrevious };
      if (v.validFrom) body.validFrom = v.validFrom;
      if (v.validTo) body.validTo = v.validTo;
      await api.post('/admin/qr-tokens', body);
      qc.invalidateQueries({ queryKey: ['qr'] });
      toast.show({ type: 'success', text: v.revokePrevious ? t('qr.rotated') : t('qr.created') });
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={preset?.rotate ? t('qr.rotate') : t('qr.create')}
      footer={<><Button variant="gray" onClick={onClose}>{t('common.cancel')}</Button><Button loading={busy} disabled={!v.targetId} onClick={submit}>{preset?.rotate ? t('qr.rotate') : t('qr.create')}</Button></>}
    >
      <div className="flex flex-col gap-4">
        {error && <Alert tone="danger">{errorText(error, t)}</Alert>}
        {!preset?.rotate && (
          <>
            <Segmented label={t('qr.kind')} value={v.kind} onChange={(kind) => setV((x) => ({ ...x, kind, targetType: kind === 'entry' ? 'festival' : 'checkpoint', targetId: '' }))} options={[{ value: 'checkpoint', label: t('qrKind.checkpoint') }, { value: 'entry', label: t('qrKind.entry') }]} />
            <p className="-mt-2 text-caption1 text-label-secondary">{t(`qr.kindHint.${v.kind}`)}</p>
            {v.kind === 'entry' && (
              <Select label={t('qr.targetType')} value={v.targetType} onChange={(e) => setV((x) => ({ ...x, targetType: e.target.value, targetId: '' }))} options={[{ value: 'festival', label: t('qrTarget.festival') }, ...(targets.locations.length ? [{ value: 'location', label: t('qrTarget.location') }] : [])]} />
            )}
            <Select label={t('qr.target')} required placeholder={t('common.choose')} value={v.targetId} onChange={(e) => setV((x) => ({ ...x, targetId: e.target.value }))} options={options.map((o) => ({ value: o.id, label: o.label }))} />
          </>
        )}
        {preset?.rotate && <p className="text-subhead text-label-secondary">{t('qr.rotateBody', { target: targets.labels.get(v.targetId) || '—' })}</p>}
        <div className="grid grid-cols-2 gap-4">
          <Input type="datetime-local" label={t('qr.validFrom')} hint={t('qr.validFromHint')} value={toLocalInput(v.validFrom)} onChange={(e) => setV((x) => ({ ...x, validFrom: fromLocalInput(e.target.value) }))} />
          <Input type="datetime-local" label={t('qr.validTo')} hint={t('qr.validToHint')} value={toLocalInput(v.validTo)} onChange={(e) => setV((x) => ({ ...x, validTo: fromLocalInput(e.target.value) }))} />
        </div>
        {!preset?.rotate && <Checkbox label={t('qr.revokePrevious')} checked={v.revokePrevious} onChange={(e) => setV((x) => ({ ...x, revokePrevious: e.target.checked }))} />}
      </div>
    </Dialog>
  );
}

/** C10 print templates: A6 / A5 sticker from print?format=json, printed with @media print. */
function PrintDialog({ row, label, onClose }) {
  const { t } = useTranslation();
  const [size, setSize] = useState('A6');
  const data = useQuery({ queryKey: ['qr', 'print', row.id], queryFn: () => api.get(`/admin/qr-tokens/${row.id}/print`, { format: 'json' }), staleTime: Infinity });
  const dims = size === 'A6' ? { w: 105, h: 148 } : { w: 148, h: 210 };
  const pretty = `${row.shortCode.slice(0, 3)} ${row.shortCode.slice(3)}`;
  return (
    <Dialog
      open
      size="l"
      onClose={onClose}
      title={t('qr.print')}
      footer={(
        <>
          <Button variant="gray" onClick={onClose}>{t('common.close')}</Button>
          <Button icon={Printer} disabled={!data.data} onClick={() => window.print()}>{t('qr.printNow')}</Button>
        </>
      )}
    >
      <style>{`@media print { @page { size: ${size}; margin: 0; } }`}</style>
      <div className="mb-4 flex items-center justify-between">
        <Segmented label={t('qr.paper')} value={size} onChange={setSize} options={[{ value: 'A6', label: 'A6' }, { value: 'A5', label: 'A5' }]} />
        <p className="text-caption1 text-label-secondary">{t('qr.printHint')}</p>
      </div>
      {data.error && <Alert tone="danger">{errorText(data.error, t)}</Alert>}
      {data.data && (
        <div className="flex justify-center rounded-lg bg-fill-tertiary p-6">
          <div className="print-area flex items-center justify-center">
            <div
              className="flex flex-col items-center justify-between bg-white p-[8mm] text-center text-black shadow-e2 print:shadow-none"
              style={{ width: `${dims.w}mm`, height: `${dims.h}mm`, borderTop: `6mm solid ${row.kind === 'checkpoint' ? '#1F4E9C' : '#0F8B8D'}` }}
            >
              <div>
                <p style={{ fontSize: size === 'A6' ? '11pt' : '14pt' }} className="font-bold">Namangan 365</p>
                <p style={{ fontSize: size === 'A6' ? '9pt' : '12pt' }} className="mt-1">{t(`qr.sticker.${row.kind}`)}</p>
              </div>
              <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(data.data.svg)}`} alt={t('qr.imageAlt', { code: row.shortCode })} style={{ width: `${dims.w - 24}mm`, height: 'auto' }} />
              <div>
                <p style={{ fontSize: size === 'A6' ? '10pt' : '13pt' }} className="font-semibold">{label}</p>
                <p style={{ fontSize: size === 'A6' ? '8pt' : '10pt' }} className="mt-1">{t('qr.sticker.manual')}</p>
                <p style={{ fontSize: size === 'A6' ? '20pt' : '28pt', letterSpacing: '0.15em' }} className="font-mono font-bold">{pretty}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}

/** C-08 QR nuqtalar — create / rotate / revoke (with confirm) / print. */
export default function QrPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const targetId = params.get('targetId') || '';
  const kind = params.get('kind') || '';
  const [state, setState] = useState('');
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const targets = useTargets();
  const list = useQuery({ queryKey: ['qr', 'list', targetId, kind], queryFn: () => api.get('/admin/qr-tokens', { targetId: targetId || undefined, kind: kind || undefined }).then((r) => r.items) });
  const rows = useMemo(() => (list.data || []).filter((r) => !state || r.state === state), [list.data, state]);
  const setParam = (k, val) => {
    const next = new URLSearchParams(params);
    if (val) next.set(k, val); else next.delete(k);
    setParams(next, { replace: true });
  };

  const revoke = async () => {
    setBusy(true);
    try {
      await api.post(`/admin/qr-tokens/${dialog.row.id}/revoke`);
      qc.invalidateQueries({ queryKey: ['qr'] });
      toast.show({ type: 'success', text: t('qr.revoked') });
      setDialog(null);
    } catch (err) {
      toast.show({ type: 'error', text: errorText(err, t) });
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      id: 'image', header: 'QR', enableSorting: false, meta: { width: 72 },
      cell: ({ row }) => <QrThumb row={row.original} />,
    },
    { id: 'code', header: t('qr.code'), accessorKey: 'shortCode', cell: ({ row }) => <div><p className="font-mono font-semibold tracking-wider">{row.original.shortCode}</p><p className="font-mono text-caption2 text-label-tertiary">{row.original.tokenMasked}</p></div> },
    { id: 'kind', header: t('qr.kind'), accessorKey: 'kind', cell: ({ getValue }) => <Pill tone={getValue() === 'checkpoint' ? 'quest' : 'tint'}>{t(`qrKind.${getValue()}`)}</Pill> },
    { id: 'target', header: t('qr.target'), accessorFn: (r) => targets.labels.get(r.targetId) || '', cell: ({ row }) => <span className="line-clamp-2">{targets.labels.get(row.original.targetId) || t(`qrTarget.${row.original.targetType}`)}</span> },
    { id: 'state', header: t('table.status'), accessorKey: 'state', cell: ({ getValue }) => <StatusPill status={getValue()} /> },
    { id: 'valid', header: t('qr.validity'), accessorKey: 'validFrom', cell: ({ row }) => <span className="whitespace-nowrap text-footnote">{f.date(row.original.validFrom)} — {row.original.validTo ? f.date(row.original.validTo) : t('qr.noEnd')}</span> },
    { id: 'scans', header: t('qr.scans'), accessorKey: 'scanCount', cell: ({ getValue }) => <span className="tnum">{f.number(getValue())}</span> },
    {
      id: 'actions', header: () => <span className="sr-only">{t('common.actions')}</span>, enableSorting: false,
      cell: ({ row }) => {
        const r = row.original;
        const live = r.state === 'active' || r.state === 'scheduled';
        return (
          <div className="flex justify-end">
            <IconButton icon={Copy} label={t('qr.copyLink')} onClick={(e) => { e.stopPropagation(); navigator.clipboard?.writeText(r.url).then(() => toast.show({ type: 'success', text: t('qr.copied') })); }} />
            {live && <IconButton icon={Printer} label={t('qr.print')} onClick={() => setDialog({ kind: 'print', row: r })} />}
            {live && <IconButton icon={ArrowsClockwise} label={t('qr.rotate')} onClick={() => setDialog({ kind: 'rotate', row: r })} />}
            {live && <IconButton icon={Prohibit} label={t('qr.revoke')} className="hover:text-status-danger" onClick={() => setDialog({ kind: 'revoke', row: r })} />}
          </div>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader title={t('nav.qr')} subtitle={t('qr.subtitle')} actions={<Button icon={Plus} onClick={() => setDialog({ kind: 'create' })}>{t('qr.create')}</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented label={t('qr.kind')} value={kind} onChange={(k) => setParam('kind', k)} options={[{ value: '', label: t('common.all') }, { value: 'checkpoint', label: t('qrKind.checkpoint') }, { value: 'entry', label: t('qrKind.entry') }]} />
        <div className="flex flex-wrap gap-2">
          <Chip selected={!state} onClick={() => setState('')}>{t('common.all')}</Chip>
          {STATES.map((s) => <Chip key={s} selected={state === s} onClick={() => setState(s)} count={(list.data || []).filter((r) => r.state === s).length}>{t(`status.${s}`)}</Chip>)}
        </div>
        {targetId && (
          <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-tint-bg py-1 pl-3 pr-1 text-footnote font-semibold text-tint-text">
            {targets.labels.get(targetId) || t('qr.filteredTarget')}
            <IconButton icon={X} size={14} label={t('common.clearFilter')} className="h-6 w-6" onClick={() => setParam('targetId', '')} />
          </span>
        )}
      </div>
      <DataTable
        columns={columns}
        data={rows}
        loading={list.isLoading}
        error={list.error && errorText(list.error, t)}
        onRetry={() => list.refetch()}
        emptyTitle={t('qr.empty')}
        emptyAction={<Button icon={Plus} onClick={() => setDialog({ kind: 'create', preset: targetId ? { kind: kind || 'checkpoint', targetId } : null })}>{t('qr.create')}</Button>}
      />
      {dialog?.kind === 'create' && <CreateDialog targets={targets} preset={dialog.preset || (targetId ? { kind: kind || 'checkpoint', targetId } : null)} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'rotate' && <CreateDialog targets={targets} preset={{ kind: dialog.row.kind, targetId: dialog.row.targetId, rotate: true, targetType: dialog.row.targetType }} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'print' && <PrintDialog row={dialog.row} label={targets.labels.get(dialog.row.targetId) || ''} onClose={() => setDialog(null)} />}
      <ConfirmDialog open={dialog?.kind === 'revoke'} onClose={() => setDialog(null)} onConfirm={revoke} loading={busy} title={t('qr.revokeTitle', { code: dialog?.row?.shortCode })} body={t('qr.revokeBody')} confirmLabel={t('qr.revoke')} />
    </>
  );
}
