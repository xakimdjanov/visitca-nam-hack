import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useAuth } from '../../lib/auth';
import { cn } from '../../lib/cn';
import { PARKING_STATUSES, PARKING_COLOR, useFestivalStream } from '../../lib/festivalOps';
import { Alert, Button, DataTable, Dialog, Input, Pill, Toggle, useToast } from '../../ui';
import { PageHeader } from '../../components/Shell';
import FestivalMap from '../../components/FestivalMap';
import { FestivalSelect, I18nText, i18nPayload, ParkingChip, Updated, useAllLanguages } from './shared';

/** Quick status chips (SA, ORG, ZONE_OPERATOR). */
function StatusChips({ lot, disabled }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const m = useMutation({
    mutationFn: (status) => api.patch(`/admin/parking/${lot.id}/status`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['ops-parking'] }); qc.invalidateQueries({ queryKey: ['control'] }); },
    onError: (err) => toast.show({ type: 'error', text: errorText(err, t) }),
  });
  if (disabled) return <ParkingChip status={lot.status} />;
  return (
    <div role="radiogroup" aria-label={t('fops.parking.status')} className="flex flex-wrap gap-1" onClick={(e) => e.stopPropagation()}>
      {PARKING_STATUSES.map((s) => {
        const on = (m.isPending ? m.variables : lot.status) === s;
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={m.isPending}
            onClick={() => s !== lot.status && m.mutate(s)}
            className={cn('inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-caption1 font-semibold transition', on ? 'border-transparent text-white' : 'border-separator text-label-primary hover:bg-fill-tertiary')}
            style={on ? { background: PARKING_COLOR[s] } : undefined}
          >
            {!on && <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: PARKING_COLOR[s] }} />}
            {t(`fops.parkingStatus.${s}`)}
          </button>
        );
      })}
    </div>
  );
}

function ParkingForm({ lot, festivalId, texts, onClose }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const [v, setV] = useState(() => ({
    festivalId: lot?.festivalId || festivalId || '',
    name: lot ? texts(lot.id) : {},
    note: lot ? texts(lot.id, 'note') : {},
    capacity: lot?.capacity ?? '',
    point: lot?.coords || null,
    isActive: lot?.isActive ?? true,
  }));
  const set = (k) => (val) => setV((s) => ({ ...s, [k]: val }));
  const zones = useQuery({ queryKey: ['ops-zones', v.festivalId], queryFn: () => api.get(`/admin/festivals/${v.festivalId}/zones`), enabled: Boolean(v.festivalId) });
  const save = useMutation({
    mutationFn: () => {
      const body = { name: i18nPayload(v.name), note: i18nPayload(v.note), capacity: v.capacity === '' ? null : Number(v.capacity), lat: v.point.lat, lng: v.point.lng };
      return lot ? api.patch(`/admin/parking/${lot.id}`, { ...body, isActive: v.isActive }) : api.post('/admin/parking', { ...body, festivalId: v.festivalId });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ops-parking'] });
      qc.invalidateQueries({ queryKey: ['i18n-list'] });
      qc.invalidateQueries({ queryKey: ['control'] });
      toast.show({ type: 'success', text: t('fops.parking.saved') });
      onClose();
    },
  });
  const ok = v.name.uz?.trim() && v.point && (lot || v.festivalId);
  return (
    <Dialog
      open
      onClose={onClose}
      size="l"
      title={lot ? t('fops.parking.edit') : t('fops.parking.add')}
      footer={(
        <>
          <Button variant="gray" onClick={onClose}>{t('common.cancel')}</Button>
          <Button loading={save.isPending} disabled={!ok} onClick={() => save.mutate()}>{t('common.save')}</Button>
        </>
      )}
    >
      <div className="flex flex-col gap-4">
        {!lot && <FestivalSelect label={t('fops.festival')} value={v.festivalId} onChange={set('festivalId')} />}
        <I18nText label={t('fops.parking.name')} value={v.name} onChange={set('name')} required maxLength={120} />
        <div>
          <p className="field-label">{t('fops.parking.point')}<span className="text-status-danger"> *</span></p>
          <FestivalMap zones={zones.data?.items || []} pick={v.point} onMapClick={set('point')} height={260} />
          <p className="mt-1 text-caption1 text-label-secondary">{v.point ? `${v.point.lat.toFixed(5)}, ${v.point.lng.toFixed(5)}` : t('fops.pois.pickHint')}</p>
        </div>
        <Input label={t('fops.parking.capacity')} type="number" min={0} value={v.capacity} onChange={(e) => set('capacity')(e.target.value)} />
        <I18nText label={t('fops.parking.note')} value={v.note} onChange={set('note')} maxLength={300} />
        {lot && <div className="flex items-center gap-3"><Toggle checked={v.isActive} onChange={set('isActive')} label={t('fops.active')} /><span className="text-subhead">{t('fops.active')}</span></div>}
        {save.error && <Alert tone="danger">{errorText(save.error, t)}</Alert>}
      </div>
    </Dialog>
  );
}

/** B5 · Parking — CRUD (SA, ORG), quick status chips (SA, ORG, ZONE_OPERATOR). */
export default function ParkingPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const festivalId = params.get('festivalId') || '';
  const [form, setForm] = useState(null);
  const query = { festivalId: festivalId || undefined, limit: 100 };
  const q = useQuery({ queryKey: ['ops-parking', query], queryFn: () => api.get('/admin/parking', query) });
  const texts = useAllLanguages('/admin/parking', Boolean(form?.lot), query);
  useFestivalStream((type) => { if (type === 'parking.status') qc.invalidateQueries({ queryKey: ['ops-parking'] }); });
  const manage = can('parking:manage');
  const waiting = form?.lot && !texts(form.lot.id).uz;

  const columns = [
    { accessorKey: 'name', header: t('fops.parking.name'), cell: ({ row }) => <span className="font-medium">{row.original.name}{row.original.isActive === false && <Pill className="ml-2">{t('fops.inactive')}</Pill>}</span> },
    { id: 'status', header: t('fops.parking.status'), cell: ({ row }) => <StatusChips lot={row.original} disabled={!can('parking:status')} /> },
    { accessorKey: 'capacity', header: t('fops.parking.capacity'), cell: ({ getValue }) => getValue() ?? '—' },
    { id: 'updated', header: t('fops.parking.updated'), cell: ({ row }) => <Updated at={row.original.updatedAt} /> },
  ];

  return (
    <>
      <PageHeader title={t('fops.parking.title')} subtitle={t('fops.parking.subtitle')} actions={manage && <Button icon={Plus} onClick={() => setForm({})}>{t('fops.parking.add')}</Button>} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <FestivalSelect className="w-72" includeAll value={festivalId} onChange={(id) => setParams(id ? { festivalId: id } : {}, { replace: true })} />
      </div>
      <div className="card">
        <DataTable columns={columns} data={q.data?.items} loading={q.isLoading} error={q.error} onRetry={q.refetch} emptyTitle={t('fops.parking.empty')} onRowClick={manage ? (lot) => setForm({ lot }) : undefined} />
      </div>
      {form && !waiting && <ParkingForm lot={form.lot} festivalId={festivalId} texts={texts} onClose={() => setForm(null)} />}
    </>
  );
}
