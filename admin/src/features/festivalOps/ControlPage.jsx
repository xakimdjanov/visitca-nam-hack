import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Broadcast, Lifebuoy, Megaphone, Car, CalendarBlank, QrCode, MapTrifold, X, ClockCounterClockwise } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useAuth } from '../../lib/auth';
import { useFormat } from '../../lib/format';
import { cn } from '../../lib/cn';
import { CROWD_STATUSES, crowdColor, useFestivalStream } from '../../lib/festivalOps';
import { Alert, Button, Card, EmptyState, IconButton, Pill, Select, Skeleton, Textarea, useToast } from '../../ui';
import { PageHeader } from '../../components/Shell';
import FestivalMap from '../../components/FestivalMap';
import { CrowdChip, ParkingChip, Updated, useActor, useZoneRights } from './shared';

const BAD = ['red', 'closed'];

function StreamBadge({ state }) {
  const { t } = useTranslation();
  const live = state === 'live';
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption1 font-semibold', live ? 'bg-status-success-bg text-status-success' : 'bg-fill-tertiary text-label-secondary')}>
      <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', live ? 'animate-pulse-dot bg-status-success' : 'bg-label-tertiary')} />
      {t(live ? 'fops.stream.live' : 'fops.stream.polling')}
    </span>
  );
}

/** Zone status history — GET /admin/zones/:id/logs. */
function ZoneLogs({ zoneId }) {
  const { t } = useTranslation();
  const f = useFormat();
  const actor = useActor();
  const q = useQuery({ queryKey: ['zone-logs', zoneId], queryFn: () => api.get(`/admin/zones/${zoneId}/logs`, { limit: 20 }) });
  if (q.isLoading) return <Skeleton className="h-16 w-full" />;
  if (q.error) return <p className="text-footnote text-status-danger">{errorText(q.error, t)}</p>;
  const items = q.data?.items || [];
  if (!items.length) return <p className="text-footnote text-label-secondary">{t('fops.zone.noLogs')}</p>;
  return (
    <ol className="flex flex-col gap-2">
      {items.map((l) => (
        <li key={l.id} className="flex items-start gap-2 text-footnote">
          <span className="tnum w-28 shrink-0 text-label-secondary">{f.dateTime(l.createdAt)}</span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1"><CrowdChip status={l.fromStatus} className="text-footnote" /> → <CrowdChip status={l.toStatus} className="text-footnote" /></span>
            <span className="block text-label-secondary">{actor(l.changedBy)}{l.note ? ` · ${typeof l.note === 'object' ? l.note.uz || Object.values(l.note)[0] : l.note}` : ''}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Zone panel: 5 big status buttons, note, alternative (red / closed), optimistic save; read-only without rights. */
function ZonePanel({ fid, zone, zones, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const { canStatus } = useZoneRights();
  const editable = canStatus(zone.id);
  const [status, setStatus] = useState(zone.crowdStatus);
  const [note, setNote] = useState('');
  const [alt, setAlt] = useState(zone.alternativeZoneId || '');
  const [history, setHistory] = useState(false);
  useEffect(() => {
    setStatus(zone.crowdStatus);
    setAlt(zone.alternativeZoneId || '');
    setNote('');
  }, [zone.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const key = ['control', fid];
  const save = useMutation({
    mutationFn: () => api.patch(`/admin/zones/${zone.id}/status`, {
      status,
      note: note.trim() ? { uz: note.trim() } : null,
      ...(BAD.includes(status) && { alternativeZoneId: alt || null }),
    }),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData(key);
      qc.setQueryData(key, (old) => old && { ...old, zones: old.zones.map((z) => (z.id === zone.id ? { ...z, crowdStatus: status, statusNote: note.trim() || null, statusUpdatedAt: new Date().toISOString() } : z)) });
      return { prev };
    },
    onError: (err, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
      toast.show({ type: 'error', text: errorText(err, t) });
    },
    onSuccess: (dto) => {
      qc.setQueryData(key, (old) => old && { ...old, zones: old.zones.map((z) => (z.id === dto.id ? { ...z, ...dto } : z)) });
      qc.invalidateQueries({ queryKey: ['zone-logs', zone.id] });
      setNote('');
      toast.show({ type: 'success', text: t('fops.zone.saved') });
    },
  });

  const others = zones.filter((z) => z.id !== zone.id && z.isActive !== false);
  return (
    <Card
      title={zone.name}
      subtitle={<span className="flex flex-wrap items-center gap-x-3"><CrowdChip status={zone.crowdStatus} /><Updated at={zone.statusUpdatedAt} /></span>}
      actions={<IconButton icon={X} label={t('common.close')} onClick={onClose} />}
      bodyClassName="flex flex-col gap-4 px-5 pb-5"
    >
      {zone.statusNote && <p className="text-subhead">{zone.statusNote}</p>}
      {zone.alternative && BAD.includes(zone.crowdStatus) && <p className="text-footnote text-status-warning">{t('fops.zone.alternativeNow', { name: zone.alternative.name })}</p>}
      {editable ? (
        <>
          <div role="radiogroup" aria-label={t('fops.zone.status')} className="grid grid-cols-2 gap-2 sm:grid-cols-5 xl:grid-cols-3 2xl:grid-cols-5">
            {CROWD_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={status === s}
                onClick={() => setStatus(s)}
                className={cn('flex min-h-14 flex-col items-center justify-center gap-1 rounded-md border-2 px-2 py-2 text-subhead font-semibold transition', status === s ? 'border-current' : 'border-separator hover:bg-fill-tertiary')}
                style={status === s ? { color: crowdColor(s), background: `color-mix(in srgb, ${crowdColor(s)} 12%, transparent)` } : undefined}
              >
                <span aria-hidden className="h-3 w-3 rounded-full" style={{ background: crowdColor(s) }} />
                <span className={status === s ? '' : 'text-label-primary'}>{t(`fops.crowd.${s}`)}</span>
              </button>
            ))}
          </div>
          <Textarea label={t('fops.zone.note')} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('fops.zone.notePh')} />
          {BAD.includes(status) && (
            <Select
              label={t('fops.zone.alternative')}
              hint={t('fops.zone.alternativeHint')}
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
              placeholder={t('fops.zone.alternativeAuto')}
              options={others.map((z) => ({ value: z.id, label: `${z.name} · ${t(`fops.crowd.${z.crowdStatus || 'unknown'}`)}` }))}
            />
          )}
          <Button loading={save.isPending} disabled={status === zone.crowdStatus && !note.trim() && (alt || '') === (zone.alternativeZoneId || '')} onClick={() => save.mutate()}>{t('common.save')}</Button>
        </>
      ) : (
        <p className="rounded-sm bg-fill-tertiary px-3 py-2 text-footnote text-label-secondary">{t('fops.zone.readOnly')}</p>
      )}
      <div>
        <button type="button" onClick={() => setHistory((h) => !h)} className="inline-flex items-center gap-1.5 text-subhead font-semibold text-tint-text" aria-expanded={history}>
          <ClockCounterClockwise size={16} aria-hidden />{t('fops.zone.history')}
        </button>
        {history && <div className="mt-2"><ZoneLogs zoneId={zone.id} /></div>}
      </div>
    </Card>
  );
}

function SessionLine({ s }) {
  const f = useFormat();
  return (
    <li className="flex items-start gap-3 py-1.5 text-subhead">
      <span className="tnum w-24 shrink-0 text-label-secondary">{f.time(s.startAt)}–{f.time(s.endAt)}</span>
      <span className="min-w-0 flex-1"><span className="block truncate">{s.title}</span>{s.stage && <span className="block truncate text-caption1 text-label-secondary">{s.stage}</span>}</span>
    </li>
  );
}

/**
 * B1 · Boshqaruv markazi — GET /admin/festivals/:id/control + SSE /admin/events/stream (30 s polling while the
 * stream is down). Map 60 % / cards 40 % (one column below 1280 px). Gov viewer: read only, counts only.
 */
export default function ControlPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const { can } = useAuth();
  const key = ['control', id];
  const stream = useFestivalStream((type, msg) => {
    if (msg.festivalId !== id) return;
    if (type === 'zone.status') qc.setQueryData(key, (old) => old && { ...old, zones: old.zones.map((z) => (z.id === msg.data.id ? { ...z, ...msg.data } : z)) });
    else if (type === 'parking.status') qc.setQueryData(key, (old) => old && { ...old, parking: old.parking.map((p) => (p.id === msg.data.id ? { ...p, ...msg.data } : p)) });
    else qc.invalidateQueries({ queryKey: key }); // alerts, programme, incident counts: refetch the snapshot
  });
  const q = useQuery({ queryKey: key, queryFn: () => api.get(`/admin/festivals/${id}/control`), refetchInterval: stream === 'live' ? false : 30_000 });
  const [zoneId, setZoneId] = useState(null);
  const [focus, setFocus] = useState(null);
  const d = q.data;
  const zones = d?.zones || [];
  const zone = zones.find((z) => z.id === zoneId);
  const pickZone = (z) => {
    setZoneId(z.id);
    if (z.center?.lat != null) setFocus({ ...z.center });
  };
  const oi = d?.openIncidents || {};
  const openTotal = (oi.new || 0) + (oi.assigned || 0) + (oi.inProgress || 0);

  return (
    <>
      <PageHeader
        title={d?.festival?.title || t('fops.control.title')}
        subtitle={t('fops.control.subtitle')}
        actions={(
          <>
            <StreamBadge state={stream} />
            {can('zones:manage') && <Button variant="gray" icon={MapTrifold} to={`/festivals/${id}/zones`}>{t('fops.zones.title')}</Button>}
          </>
        )}
      />
      {q.error && <Alert tone="danger" className="mb-4">{errorText(q.error, t)}</Alert>}
      <div className="grid gap-5 xl:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-3">
          {q.isLoading ? <Skeleton className="h-[560px] w-full" /> : (
            <FestivalMap zones={zones.filter((z) => z.isActive !== false)} parking={d?.parking || []} selectedZoneId={zoneId} onZone={pickZone} focus={focus} height={560} label={(z) => `${z.name} · ${t(`fops.crowd.${z.crowdStatus || 'unknown'}`)}`} />
          )}
          {d && !zones.length && <Alert tone="info">{t('fops.control.noZones')}{can('zones:manage') && <> <Link className="font-semibold text-tint-text" to={`/festivals/${id}/zones`}>{t('fops.zones.add')}</Link></>}</Alert>}
          <p className="text-caption1 text-label-secondary">{t('fops.control.manualNote')}</p>
        </div>

        <div className="flex flex-col gap-4">
          {zone && <ZonePanel fid={id} zone={zone} zones={zones} onClose={() => setZoneId(null)} />}

          <Card title={t('fops.control.zones')} bodyClassName="px-3 pb-3">
            {q.isLoading ? <Skeleton className="h-24 w-full" /> : !zones.length ? <p className="px-2 pb-2 text-subhead text-label-secondary">{t('fops.control.noZones')}</p> : (
              <ul className="flex flex-col">
                {zones.map((z) => (
                  <li key={z.id}>
                    <button type="button" onClick={() => pickZone(z)} className={cn('flex w-full items-center gap-3 rounded-sm px-2 py-2 text-left hover:bg-fill-tertiary', z.id === zoneId && 'bg-tint-bg')}>
                      <span className="min-w-0 flex-1"><span className="block truncate text-subhead font-medium">{z.name}{z.isActive === false && <span className="text-label-tertiary"> · {t('fops.inactive')}</span>}</span><Updated at={z.statusUpdatedAt} /></span>
                      <CrowdChip status={z.crowdStatus} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="grid grid-cols-2 gap-4">
            <Card title={t('fops.control.incidents')} actions={<Lifebuoy size={18} className="text-label-secondary" aria-hidden />} bodyClassName="px-5 pb-4">
              <p className="tnum text-numeric-xl">{f.number(openTotal)}</p>
              <p className="text-caption1 text-label-secondary">{t('fops.control.incidentsBreakdown', { n: oi.new || 0, a: oi.assigned || 0, p: oi.inProgress || 0 })}</p>
              {oi.high > 0 && <Pill tone="danger" className="mt-2">{t('fops.control.high', { count: oi.high })}</Pill>}
              {can('incidents:read') && <Link to={`/incidents?festivalId=${id}`} className="mt-2 block text-subhead font-semibold text-tint-text">{t('fops.control.openIncidents')}</Link>}
            </Card>
            <Card title={t('fops.control.qrScans')} actions={<QrCode size={18} className="text-label-secondary" aria-hidden />} bodyClassName="px-5 pb-4">
              <p className="tnum text-numeric-xl">{f.number(d?.qrScans?.today ?? 0)}</p>
              <p className="text-caption1 text-label-secondary">{t('fops.control.qrNote')}</p>
            </Card>
          </div>

          <Card title={t('fops.control.alerts')} actions={<Megaphone size={18} className="text-label-secondary" aria-hidden />} bodyClassName="px-5 pb-4">
            {!d?.activeAlerts?.length ? <p className="text-subhead text-label-secondary">{t('fops.control.noAlerts')}</p> : (
              <ul className="flex flex-col gap-2">
                {d.activeAlerts.map((a) => (
                  <li key={a.id} className="flex items-start gap-2">
                    <Pill tone={a.severity === 'critical' ? 'danger' : a.severity === 'warning' ? 'warning' : 'info'}>{t(`fops.severity.${a.severity}`)}</Pill>
                    <span className="min-w-0 flex-1 text-subhead">{a.title}<span className="block text-caption1 text-label-secondary">{t('fops.alerts.until', { time: f.dateTime(a.expireAt) })}</span></span>
                  </li>
                ))}
              </ul>
            )}
            {can('alerts:manage') && <Link to={`/alerts?festivalId=${id}`} className="mt-2 block text-subhead font-semibold text-tint-text">{t('fops.alerts.manage')}</Link>}
          </Card>

          <Card title={t('fops.control.parking')} actions={<Car size={18} className="text-label-secondary" aria-hidden />} bodyClassName="px-5 pb-4">
            {!d?.parking?.length ? <p className="text-subhead text-label-secondary">{t('fops.control.noParking')}</p> : (
              <ul className="flex flex-col gap-2">
                {d.parking.map((p) => (
                  <li key={p.id} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1"><span className="block truncate text-subhead">{p.name}</span><Updated at={p.updatedAt} /></span>
                    <ParkingChip status={p.status} />
                  </li>
                ))}
              </ul>
            )}
            {can('parking:status') && <Link to={`/parking?festivalId=${id}`} className="mt-2 block text-subhead font-semibold text-tint-text">{t('fops.parking.manage')}</Link>}
          </Card>

          <Card title={t('fops.control.programme')} actions={<CalendarBlank size={18} className="text-label-secondary" aria-hidden />} bodyClassName="px-5 pb-4">
            <p className="flex items-center gap-1.5 text-footnote font-semibold text-status-success"><Broadcast size={14} aria-hidden />{t('fops.control.now')}</p>
            {d?.eventsNow?.length ? <ul>{d.eventsNow.map((s) => <SessionLine key={s.id} s={s} />)}</ul> : <p className="py-1 text-subhead text-label-secondary">{t('fops.control.nothingNow')}</p>}
            <p className="mt-2 text-footnote font-semibold text-label-secondary">{t('fops.control.next')}</p>
            {d?.eventsNext?.length ? <ul>{d.eventsNext.map((s) => <SessionLine key={s.id} s={s} />)}</ul> : <p className="py-1 text-subhead text-label-secondary">—</p>}
          </Card>
          {d?.generatedAt && <p className="text-caption1 text-label-tertiary">{t('fops.control.generated', { time: f.dateTime(d.generatedAt) })}</p>}
        </div>
      </div>
      {!q.isLoading && !d && !q.error && <EmptyState title={t('table.empty')} />}
    </>
  );
}
