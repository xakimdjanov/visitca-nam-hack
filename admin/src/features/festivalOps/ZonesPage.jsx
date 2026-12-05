import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Polygon, MapPin, ArrowCounterClockwise, Trash, Gauge, Check } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { tr } from '../../lib/format';
import { POI_TYPES, ringCenter } from '../../lib/festivalOps';
import { Alert, Button, Card, ConfirmDialog, DataTable, Input, Pill, Select, Toggle, useToast } from '../../ui';
import { PageHeader } from '../../components/Shell';
import FestivalMap from '../../components/FestivalMap';
import { CrowdChip, I18nText, i18nPayload, useAllLanguages } from './shared';

const POI_LETTER = { entry: 'K', exit: 'C', stage: 'S', cafe: 'O', wc: 'W', medical: '+', parking: 'P', info: 'i', qr_point: 'QR' };

const ringFromZone = (z) => {
  const ring = z?.geometry?.coordinates?.[0] || [];
  const pts = ring.map(([lng, lat]) => ({ lat, lng }));
  if (pts.length > 1 && pts[0].lat === pts[pts.length - 1].lat && pts[0].lng === pts[pts.length - 1].lng) pts.pop();
  return pts;
};

/** Zone form — polygon by map clicks, "Yopish" closes it; center is computed. */
function ZoneForm({ fid, zone, names, draft, setDraft, closed, setClosed, onDone }) {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState(() => (zone ? names(zone.id) : {}));
  const [capacity, setCapacity] = useState(zone?.capacity ?? '');
  const [sortOrder, setSortOrder] = useState(zone?.sortOrder ?? 0);
  const [isActive, setIsActive] = useState(zone?.isActive ?? true);
  const save = useMutation({
    mutationFn: () => {
      const ring = draft.map((p) => [p.lng, p.lat]);
      const body = {
        name: i18nPayload(name),
        geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] },
        center: (({ lat, lng }) => ({ lat, lng }))(ringCenter(ring)),
        capacity: capacity === '' ? null : Number(capacity),
        sortOrder: Number(sortOrder) || 0,
      };
      return zone ? api.patch(`/admin/zones/${zone.id}`, { ...body, isActive }) : api.post(`/admin/festivals/${fid}/zones`, body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ops-zones', fid] });
      qc.invalidateQueries({ queryKey: ['i18n-list'] });
      qc.invalidateQueries({ queryKey: ['control', fid] });
      toast.show({ type: 'success', text: t('fops.zones.saved') });
      onDone();
    },
  });
  const ok = name.uz?.trim() && closed && draft.length >= 3;
  return (
    <Card title={zone ? t('fops.zones.edit') : t('fops.zones.add')} bodyClassName="flex flex-col gap-4 px-5 pb-5">
      <I18nText label={t('fops.zones.name')} value={name} onChange={setName} required maxLength={120} />
      <div className="rounded-md bg-fill-tertiary p-3">
        <p className="flex items-center gap-2 text-subhead font-semibold"><Polygon size={18} aria-hidden />{t('fops.zones.polygon')}</p>
        <p className="mt-1 text-footnote text-label-secondary">{closed ? t('fops.zones.closedHint', { count: draft.length }) : t('fops.zones.drawHint', { count: draft.length })}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {!closed && <Button size="s" icon={Check} disabled={draft.length < 3} onClick={() => setClosed(true)}>{t('fops.zones.close')}</Button>}
          {!closed && draft.length > 0 && <Button size="s" variant="gray" icon={ArrowCounterClockwise} onClick={() => setDraft(draft.slice(0, -1))}>{t('fops.zones.undo')}</Button>}
          {(closed || draft.length > 0) && <Button size="s" variant="gray" onClick={() => { setDraft([]); setClosed(false); }}>{t('fops.zones.redraw')}</Button>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input label={t('fops.zones.capacity')} type="number" min={0} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
        <Input label={t('fops.sortOrder')} type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
      </div>
      {zone && <div className="flex items-center gap-3"><Toggle checked={isActive} onChange={setIsActive} label={t('fops.active')} /><span className="text-subhead">{t('fops.active')}</span></div>}
      {save.error && <Alert tone="danger">{errorText(save.error, t)}</Alert>}
      <div className="flex justify-end gap-2">
        <Button variant="gray" onClick={onDone}>{t('common.cancel')}</Button>
        <Button loading={save.isPending} disabled={!ok} onClick={() => save.mutate()}>{t('common.save')}</Button>
      </div>
    </Card>
  );
}

/** POI form — type, name, point (map click), zone, checkpoint for qr_point. */
function PoiForm({ fid, poi, names, notes, zones, pick, onDone }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const [type, setType] = useState(poi?.type || 'stage');
  const [name, setName] = useState(() => (poi ? names(poi.id) : {}));
  const [note, setNote] = useState(() => (poi ? notes(poi.id, 'note') : {}));
  const [zoneId, setZoneId] = useState(poi?.zoneId || '');
  const [checkpointId, setCheckpointId] = useState(poi?.checkpointId || '');
  const [isActive, setIsActive] = useState(poi?.isActive ?? true);
  const quests = useQuery({ queryKey: ['ops-quests'], queryFn: () => api.get('/admin/quests', { limit: 100 }), enabled: type === 'qr_point' });
  const checkpoints = useMemo(() => {
    const items = quests.data?.items || [];
    const sorted = [...items].sort((a, b) => Number(b.festivalId === fid) - Number(a.festivalId === fid));
    return sorted.flatMap((q) => (q.checkpoints || []).map((c) => ({ value: c.id, label: `${tr(q.name, i18n.language)} · #${c.sequence} ${tr(c.location?.name, i18n.language)}` })));
  }, [quests.data, fid, i18n.language]);
  const point = pick || poi?.coords;
  const del = useMutation({ mutationFn: () => api.del(`/admin/pois/${poi.id}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ['ops-pois', fid] }); onDone(); } });
  const [confirm, setConfirm] = useState(false);
  const save = useMutation({
    mutationFn: () => {
      const body = {
        type, name: i18nPayload(name), note: i18nPayload(note), lat: point.lat, lng: point.lng, zoneId: zoneId || null, checkpointId: type === 'qr_point' ? checkpointId || null : null,
      };
      return poi ? api.patch(`/admin/pois/${poi.id}`, { ...body, isActive }) : api.post(`/admin/festivals/${fid}/pois`, body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ops-pois', fid] });
      qc.invalidateQueries({ queryKey: ['i18n-list'] });
      toast.show({ type: 'success', text: t('fops.pois.saved') });
      onDone();
    },
  });
  const ok = name.uz?.trim() && point;
  return (
    <Card title={poi ? t('fops.pois.edit') : t('fops.pois.add')} bodyClassName="flex flex-col gap-4 px-5 pb-5">
      <Select label={t('fops.pois.type')} value={type} onChange={(e) => setType(e.target.value)} options={POI_TYPES.map((p) => ({ value: p, label: t(`fops.poi.${p}`) }))} />
      <I18nText label={t('fops.pois.name')} value={name} onChange={setName} required maxLength={120} />
      <p className="flex items-center gap-2 rounded-md bg-fill-tertiary p-3 text-footnote">
        <MapPin size={18} aria-hidden className="shrink-0" />
        {point ? t('fops.pois.point', { lat: point.lat.toFixed(5), lng: point.lng.toFixed(5) }) : t('fops.pois.pickHint')}
      </p>
      <Select label={t('fops.pois.zone')} value={zoneId} onChange={(e) => setZoneId(e.target.value)} placeholder={t('fops.pois.noZone')} options={zones.map((z) => ({ value: z.id, label: z.name }))} />
      {type === 'qr_point' && (
        <Select label={t('fops.pois.checkpoint')} value={checkpointId} onChange={(e) => setCheckpointId(e.target.value)} placeholder={quests.isLoading ? t('common.loading') : t('fops.pois.noCheckpoint')} options={checkpoints} />
      )}
      <I18nText label={t('fops.pois.note')} value={note} onChange={setNote} maxLength={300} />
      {poi && <div className="flex items-center gap-3"><Toggle checked={isActive} onChange={setIsActive} label={t('fops.active')} /><span className="text-subhead">{t('fops.active')}</span></div>}
      {(save.error || del.error) && <Alert tone="danger">{errorText(save.error || del.error, t)}</Alert>}
      <div className="flex justify-between gap-2">
        {poi ? <Button variant="destructive-tinted" icon={Trash} onClick={() => setConfirm(true)}>{t('common.delete')}</Button> : <span />}
        <div className="flex gap-2">
          <Button variant="gray" onClick={onDone}>{t('common.cancel')}</Button>
          <Button loading={save.isPending} disabled={!ok} onClick={() => save.mutate()}>{t('common.save')}</Button>
        </div>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => del.mutate()} loading={del.isPending} title={t('fops.pois.deleteTitle')} body={poi?.name} />
    </Card>
  );
}

/** B2 · Zonalar va POI muharriri (SA, ORG) — /admin/festivals/:id/zones, /pois. */
export default function ZonesPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const zonesQ = useQuery({ queryKey: ['ops-zones', id], queryFn: () => api.get(`/admin/festivals/${id}/zones`) });
  const poisQ = useQuery({ queryKey: ['ops-pois', id], queryFn: () => api.get(`/admin/festivals/${id}/pois`) });
  const control = useQuery({ queryKey: ['control', id], queryFn: () => api.get(`/admin/festivals/${id}/control`) });
  const [mode, setMode] = useState(null); // { kind: 'zone' | 'poi', item? }
  const [draft, setDraft] = useState([]);
  const [closed, setClosed] = useState(false);
  const [pick, setPick] = useState(null);
  const zoneNames = useAllLanguages(`/admin/festivals/${id}/zones`, mode?.kind === 'zone' && Boolean(mode.item));
  const poiNames = useAllLanguages(`/admin/festivals/${id}/pois`, mode?.kind === 'poi' && Boolean(mode.item));
  const zones = zonesQ.data?.items || [];
  const pois = poisQ.data?.items || [];

  const startZone = (item = null) => {
    setMode({ kind: 'zone', item });
    setDraft(item ? ringFromZone(item) : []);
    setClosed(Boolean(item));
    setPick(null);
  };
  const startPoi = (item = null) => {
    setMode({ kind: 'poi', item });
    setPick(null);
    setDraft([]);
  };
  const done = () => { setMode(null); setDraft([]); setClosed(false); setPick(null); };
  const onMapClick = (p) => {
    if (mode?.kind === 'zone' && !closed) setDraft((d) => [...d, p]);
    if (mode?.kind === 'poi') setPick(p);
  };
  const waiting = mode?.item && (mode.kind === 'zone' ? Object.keys(zoneNames(mode.item.id)).length === 0 : Object.keys(poiNames(mode.item.id)).length === 0);

  const zoneCols = [
    { accessorKey: 'name', header: t('fops.zones.name') },
    { id: 'status', header: t('fops.zone.status'), cell: ({ row }) => <CrowdChip status={row.original.crowdStatus} /> },
    { accessorKey: 'capacity', header: t('fops.zones.capacity'), cell: ({ getValue }) => getValue() ?? '—' },
    { accessorKey: 'sortOrder', header: t('fops.sortOrder') },
    { id: 'active', header: t('fops.active'), cell: ({ row }) => (row.original.isActive ? <Pill tone="success">{t('fops.active')}</Pill> : <Pill>{t('fops.inactive')}</Pill>) },
  ];
  const poiCols = [
    { accessorKey: 'name', header: t('fops.pois.name') },
    { id: 'type', header: t('fops.pois.type'), cell: ({ row }) => t(`fops.poi.${row.original.type}`) },
    { id: 'zone', header: t('fops.pois.zone'), cell: ({ row }) => zones.find((z) => z.id === row.original.zoneId)?.name || '—' },
    { id: 'active', header: t('fops.active'), cell: ({ row }) => (row.original.isActive ? <Pill tone="success">{t('fops.active')}</Pill> : <Pill>{t('fops.inactive')}</Pill>) },
  ];

  return (
    <>
      <PageHeader
        title={t('fops.zones.title')}
        subtitle={control.data?.festival?.title}
        actions={(
          <>
            <Button variant="gray" icon={Gauge} to={`/festivals/${id}/control`}>{t('fops.control.title')}</Button>
            <Button variant="tinted" icon={MapPin} onClick={() => startPoi()}>{t('fops.pois.add')}</Button>
            <Button icon={Plus} onClick={() => startZone()}>{t('fops.zones.add')}</Button>
          </>
        )}
      />
      <div className="grid gap-5 xl:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-2">
          <FestivalMap
            zones={mode?.kind === 'zone' && mode.item ? zones.filter((z) => z.id !== mode.item.id) : zones}
            pois={pois}
            onZone={mode ? undefined : (z) => startZone(z)}
            onPoi={mode ? undefined : (p) => startPoi(p)}
            onMapClick={mode ? onMapClick : undefined}
            draft={mode?.kind === 'zone' ? (closed && draft.length ? [...draft, draft[0]] : draft) : undefined}
            pick={mode?.kind === 'poi' ? pick || mode.item?.coords : null}
            poiLetter={(p) => POI_LETTER[p.type] || 'P'}
            height={600}
          />
          <p className="text-caption1 text-label-secondary">{mode?.kind === 'zone' ? t('fops.zones.mapHintDraw') : mode?.kind === 'poi' ? t('fops.pois.pickHint') : t('fops.zones.mapHint')}</p>
        </div>
        <div className="flex flex-col gap-4">
          {mode?.kind === 'zone' && !waiting && <ZoneForm key={mode.item?.id || 'new'} fid={id} zone={mode.item} names={zoneNames} draft={draft} setDraft={setDraft} closed={closed} setClosed={setClosed} onDone={done} />}
          {mode?.kind === 'poi' && !waiting && <PoiForm key={mode.item?.id || 'new'} fid={id} poi={mode.item} names={poiNames} notes={poiNames} zones={zones} pick={pick} onDone={done} />}
          {waiting && <Card><p className="text-subhead text-label-secondary">{t('common.loading')}</p></Card>}
          <Card title={t('fops.zones.list')} bodyClassName="">
            <DataTable columns={zoneCols} data={zones} loading={zonesQ.isLoading} error={zonesQ.error} onRetry={zonesQ.refetch} emptyTitle={t('fops.zones.empty')} onRowClick={(z) => startZone(z)} activeRowId={mode?.kind === 'zone' ? mode.item?.id : undefined} />
          </Card>
          <Card title={t('fops.pois.list')} bodyClassName="">
            <DataTable columns={poiCols} data={pois} loading={poisQ.isLoading} error={poisQ.error} onRetry={poisQ.refetch} emptyTitle={t('fops.pois.empty')} onRowClick={(p) => startPoi(p)} activeRowId={mode?.kind === 'poi' ? mode.item?.id : undefined} />
          </Card>
        </div>
      </div>
    </>
  );
}
