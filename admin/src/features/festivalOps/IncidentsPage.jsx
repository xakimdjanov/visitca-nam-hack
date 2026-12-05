import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Kanban, Table, SpeakerHigh, SpeakerSlash, Eye, ArrowClockwise } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useAuth } from '../../lib/auth';
import { useFormat } from '../../lib/format';
import { cn } from '../../lib/cn';
import { INCIDENT_CATEGORIES, INCIDENT_STATUSES, beep, useFestivalStream } from '../../lib/festivalOps';
import { Alert, Button, Checkbox, DataTable, Dialog, EmptyState, Pill, Segmented, Select, Skeleton, Textarea, useToast } from '../../ui';
import { PageHeader } from '../../components/Shell';
import FestivalMap from '../../components/FestivalMap';
import { FestivalSelect, useActor } from './shared';

const COLUMNS = ['new', 'assigned', 'in_progress', 'resolved'];
const TONE = { new: 'info', assigned: 'tint', in_progress: 'warning', resolved: 'success', closed: 'neutral' };
const SOUND_KEY = 'fops_incident_sound';
const soundOn = () => { try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; } };

function PriorityPill({ priority }) {
  const { t } = useTranslation();
  return priority === 'high' ? <Pill tone="danger" dot>{t('fops.incidents.high')}</Pill> : null;
}

/** Card: text, point on the map, history, contact (audited), allowed transitions only; 409 -> "refresh". */
function IncidentDialog({ id, zones, onClose }) {
  const { t } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const toast = useToast();
  const { user, can } = useAuth();
  const actor = useActor();
  const handle = can('incidents:handle');
  const q = useQuery({ queryKey: ['ops-incident', id], queryFn: () => api.get(`/admin/incidents/${id}`) });
  const [note, setNote] = useState('');
  const [resolving, setResolving] = useState(false);
  const [contact, setContact] = useState(null);
  const d = q.data;
  const act = useMutation({
    mutationFn: (body) => api.patch(`/admin/incidents/${id}`, body),
    onSuccess: (res) => {
      qc.setQueryData(['ops-incident', id], res);
      qc.invalidateQueries({ queryKey: ['ops-incidents'] });
      qc.invalidateQueries({ queryKey: ['control'] });
      setResolving(false);
      setNote('');
      toast.show({ type: 'success', text: t('fops.incidents.updated') });
    },
  });
  const reveal = useMutation({ mutationFn: () => api.post(`/admin/incidents/${id}/reveal-contact`), onSuccess: (r) => setContact(r.contact || '—') });
  const conflict = act.error?.status === 409;
  const allowed = d?.allowedStatuses || [];
  const zone = zones.find((z) => z.id === d?.zoneId);

  const actions = [];
  if (handle && d) {
    if (allowed.includes('assigned')) actions.push({ key: 'takeMe', body: { status: 'assigned', assignedTo: user.id } });
    if (allowed.includes('in_progress') && d.status === 'assigned') actions.push({ key: 'start', body: { status: 'in_progress' } });
    if (allowed.includes('resolved')) actions.push({ key: 'resolve', resolve: true });
    if (allowed.includes('closed')) actions.push({ key: 'close', body: { status: 'closed' } });
    if (allowed.includes('in_progress') && d.status === 'resolved') actions.push({ key: 'reopen', body: { status: 'in_progress' } });
  }

  return (
    <Dialog open onClose={onClose} size="l" title={d ? t(`fops.incidentCat.${d.category}`) : t('common.loading')}>
      {q.isLoading ? <Skeleton className="h-40 w-full" /> : q.error ? <Alert tone="danger">{errorText(q.error, t)}</Alert> : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={TONE[d.status]}>{t(`fops.incidentStatus.${d.status}`)}</Pill>
            <PriorityPill priority={d.priority} />
            <span className="text-footnote text-label-secondary">{[zone?.name, f.dateTime(d.createdAt)].filter(Boolean).join(' · ')}</span>
            {d.assignedTo && <span className="text-footnote text-label-secondary">· {t('fops.incidents.assignedTo', { who: actor(d.assignedTo) })}</span>}
          </div>
          <p className="whitespace-pre-line rounded-md bg-fill-tertiary p-3 text-body">{d.text}</p>
          {d.resolutionNote && <p className="text-subhead"><span className="font-semibold">{t('fops.incidents.resolution')}:</span> {d.resolutionNote}</p>}
          {d.coords && <FestivalMap zones={zones} points={[{ id: d.id, ...d.coords }]} height={220} />}
          {d.hasContact && handle && (
            <div className="flex items-center gap-3">
              {contact ? <p className="text-subhead"><span className="font-semibold">{t('fops.incidents.contact')}:</span> {contact}</p>
                : <Button size="s" variant="gray" icon={Eye} loading={reveal.isPending} onClick={() => reveal.mutate()}>{t('fops.incidents.reveal')}</Button>}
              <span className="text-caption1 text-label-secondary">{t('fops.incidents.audited')}</span>
            </div>
          )}
          {reveal.error && <Alert tone="danger">{errorText(reveal.error, t)}</Alert>}

          <div>
            <p className="mb-2 text-subhead font-semibold">{t('fops.incidents.history')}</p>
            <ol className="flex flex-col gap-1.5">
              {(d.events || []).map((e, i) => (
                <li key={i} className="flex gap-3 text-footnote">
                  <span className="tnum w-32 shrink-0 text-label-secondary">{f.dateTime(e.at)}</span>
                  <span>{e.fromStatus ? `${t(`fops.incidentStatus.${e.fromStatus}`)} → ` : ''}{t(`fops.incidentStatus.${e.toStatus}`)} · {actor(e.actorId)}{e.note ? ` · ${e.note}` : ''}</span>
                </li>
              ))}
            </ol>
          </div>

          {conflict && (
            <Alert tone="warning">
              {t('fops.incidents.conflict')} <button type="button" className="font-semibold text-tint-text" onClick={() => { act.reset(); q.refetch(); }}><ArrowClockwise size={14} className="inline" aria-hidden /> {t('common.refresh')}</button>
            </Alert>
          )}
          {act.error && !conflict && <Alert tone="danger">{errorText(act.error, t)}</Alert>}
          {resolving ? (
            <div className="flex flex-col gap-2">
              <Textarea label={t('fops.incidents.resolutionNote')} required rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
              <div className="flex justify-end gap-2">
                <Button variant="gray" onClick={() => setResolving(false)}>{t('common.cancel')}</Button>
                <Button loading={act.isPending} disabled={!note.trim()} onClick={() => act.mutate({ status: 'resolved', note: note.trim() })}>{t('fops.incidents.action.resolve')}</Button>
              </div>
            </div>
          ) : actions.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-separator pt-4">
              {actions.map((a) => (
                <Button key={a.key} variant={a.key === 'close' ? 'gray' : a.key === 'reopen' ? 'destructive-tinted' : 'filled'} loading={act.isPending && act.variables?.status === a.body?.status} onClick={() => (a.resolve ? setResolving(true) : act.mutate(a.body))}>
                  {t(`fops.incidents.action.${a.key}`)}
                </Button>
              ))}
            </div>
          )}
          {!handle && <p className="text-caption1 text-label-secondary">{t('fops.incidents.readOnly')}</p>}
        </div>
      )}
    </Dialog>
  );
}

function IncidentCard({ item, zones, onOpen }) {
  const { t } = useTranslation();
  const f = useFormat();
  const zone = zones.find((z) => z.id === item.zoneId);
  return (
    <button type="button" onClick={() => onOpen(item.id)} className={cn('card flex w-full flex-col gap-1.5 p-3 text-left hover:ring-2 hover:ring-tint-fill', item.priority === 'high' && 'border-l-4 border-status-danger')}>
      <span className="flex items-center justify-between gap-2">
        <span className="text-subhead font-semibold">{t(`fops.incidentCat.${item.category}`)}</span>
        <PriorityPill priority={item.priority} />
      </span>
      <span className="line-clamp-3 text-footnote">{item.text}</span>
      <span className="text-caption1 text-label-secondary">{[zone?.name, f.relative(item.createdAt)].filter(Boolean).join(' · ')}</span>
    </button>
  );
}

/** B4 · Murojaatlar — GET /admin/incidents; kanban / table; SSE incident.created toast (+ sound for high). */
export default function IncidentsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const toast = useToast();
  const { isGov } = useAuth();
  const [params, setParams] = useSearchParams();
  const festivalId = params.get('festivalId') || '';
  const [view, setView] = useState('kanban');
  const [zoneId, setZoneId] = useState('');
  const [category, setCategory] = useState('');
  const [mine, setMine] = useState(false);
  const [open, setOpen] = useState(null);
  const [sound, setSound] = useState(soundOn);
  const query = { festivalId: festivalId || undefined, zoneId: zoneId || undefined, category: category || undefined, assignedTo: mine ? 'me' : undefined, limit: 100 };
  const q = useQuery({ queryKey: ['ops-incidents', query], queryFn: () => api.get('/admin/incidents', query) });
  const zonesQ = useQuery({ queryKey: ['ops-zones', festivalId], queryFn: () => api.get(`/admin/festivals/${festivalId}/zones`), enabled: Boolean(festivalId) });
  const zones = zonesQ.data?.items || [];
  const stream = useFestivalStream((type, msg) => {
    if (!type.startsWith('incident.')) return;
    if (festivalId && msg.festivalId !== festivalId) return;
    qc.invalidateQueries({ queryKey: ['ops-incidents'] });
    if (type === 'incident.created') {
      toast.show({ type: msg.priority === 'high' ? 'error' : 'info', text: t('fops.incidents.newToast', { category: t(`fops.incidentCat.${msg.data?.category}`, { defaultValue: '' }) }) });
      if (msg.priority === 'high' && soundOn()) beep();
    }
  });
  const items = useMemo(() => q.data?.items || [], [q.data]);
  const counts = q.data?.counts;
  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    try { localStorage.setItem(SOUND_KEY, next ? 'on' : 'off'); } catch { /* ignore */ }
  };

  const columns = [
    { id: 'category', header: t('fops.incidents.category'), cell: ({ row }) => <span className="flex items-center gap-2">{t(`fops.incidentCat.${row.original.category}`)}<PriorityPill priority={row.original.priority} /></span> },
    { accessorKey: 'text', header: t('fops.incidents.text'), cell: ({ getValue }) => <span className="line-clamp-2 max-w-[360px]">{getValue()}</span> },
    { id: 'zone', header: t('fops.incidents.zone'), cell: ({ row }) => zones.find((z) => z.id === row.original.zoneId)?.name || '—' },
    { id: 'status', header: t('fops.incidents.status'), cell: ({ row }) => <Pill tone={TONE[row.original.status]}>{t(`fops.incidentStatus.${row.original.status}`)}</Pill> },
    { accessorKey: 'createdAt', header: t('fops.incidents.time'), cell: ({ getValue }) => <span className="tnum">{f.dateTime(getValue())}</span> },
  ];

  return (
    <>
      <PageHeader
        title={t('fops.incidents.title')}
        subtitle={t('fops.incidents.subtitle')}
        actions={(
          <>
            <span className="text-caption1 text-label-secondary">{t(stream === 'live' ? 'fops.stream.live' : 'fops.stream.polling')}</span>
            {!isGov && <Button variant="gray" icon={sound ? SpeakerHigh : SpeakerSlash} onClick={toggleSound}>{t(sound ? 'fops.incidents.soundOn' : 'fops.incidents.soundOff')}</Button>}
            {!isGov && <Segmented label={t('fops.incidents.view')} value={view} onChange={setView} options={[{ value: 'kanban', label: <span className="inline-flex items-center gap-1"><Kanban size={14} aria-hidden />{t('fops.incidents.kanban')}</span> }, { value: 'table', label: <span className="inline-flex items-center gap-1"><Table size={14} aria-hidden />{t('fops.incidents.table')}</span> }]} />}
          </>
        )}
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <FestivalSelect className="w-64" includeAll value={festivalId} onChange={(id) => { setZoneId(''); setParams(id ? { festivalId: id } : {}, { replace: true }); }} />
        <Select className="w-52" value={zoneId} onChange={(e) => setZoneId(e.target.value)} disabled={!festivalId} placeholder={t('fops.incidents.allZones')} options={zones.map((z) => ({ value: z.id, label: z.name }))} aria-label={t('fops.incidents.zone')} />
        <Select className="w-52" value={category} onChange={(e) => setCategory(e.target.value)} placeholder={t('fops.incidents.allCategories')} options={INCIDENT_CATEGORIES.map((c) => ({ value: c, label: t(`fops.incidentCat.${c}`) }))} aria-label={t('fops.incidents.category')} />
        {!isGov && <Checkbox className="h-10" label={t('fops.incidents.mine')} checked={mine} onChange={(e) => setMine(e.target.checked)} />}
      </div>
      {q.error && <Alert tone="danger" className="mb-4">{errorText(q.error, t)}</Alert>}

      {isGov ? (
        <div className="flex flex-col gap-4">
          <Alert tone="info">{t('fops.incidents.govNote')}</Alert>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            {INCIDENT_STATUSES.map((s) => (
              <div key={s} className="card p-4"><p className="text-footnote text-label-secondary">{t(`fops.incidentStatus.${s}`)}</p><p className="tnum text-numeric-xl">{f.number(counts?.byStatus?.[s] ?? 0)}</p></div>
            ))}
          </div>
          <div className="card p-4">
            <p className="mb-2 text-subhead font-semibold">{t('fops.incidents.byCategory')}</p>
            <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">{INCIDENT_CATEGORIES.map((c) => <li key={c} className="flex justify-between text-subhead"><span>{t(`fops.incidentCat.${c}`)}</span><span className="tnum font-semibold">{counts?.byCategory?.[c] ?? 0}</span></li>)}</ul>
          </div>
        </div>
      ) : view === 'kanban' ? (
        q.isLoading ? <Skeleton className="h-64 w-full" /> : !items.length ? <EmptyState title={t('fops.incidents.empty')} /> : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((s) => {
              const col = items.filter((i) => i.status === s).sort((a, b) => Number(b.priority === 'high') - Number(a.priority === 'high'));
              return (
                <section key={s} aria-label={t(`fops.incidentStatus.${s}`)} className="flex flex-col gap-2 rounded-lg bg-fill-tertiary p-3">
                  <h2 className="flex items-center justify-between text-subhead font-semibold">{t(`fops.incidentStatus.${s}`)}<span className="tnum text-label-secondary">{counts?.byStatus?.[s] ?? col.length}</span></h2>
                  {col.map((i) => <IncidentCard key={i.id} item={i} zones={zones} onOpen={setOpen} />)}
                </section>
              );
            })}
          </div>
        )
      ) : (
        <div className="card">
          <DataTable columns={columns} data={items} loading={q.isLoading} error={q.error} onRetry={q.refetch} emptyTitle={t('fops.incidents.empty')} onRowClick={(r) => setOpen(r.id)} />
        </div>
      )}
      {open && <IncidentDialog id={open} zones={zones} onClose={() => setOpen(null)} />}
    </>
  );
}
