import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CaretLeft, NavigationArrow, Lifebuoy, ArrowRight, MapTrifold, WifiSlash, Users } from '@phosphor-icons/react';
import { Button, Chip, ChipRow, IconButton, Spinner } from '../../ui';
import { cn } from '../../lib/cn';
import { api } from '../../lib/api';
import { useGeolocation } from '../../lib/geo';
import { crowdColor, livePoll, useFestivalLive } from '../../lib/festivalLive';
import { useBack, PageError } from '../../components/layout';
import { AlertBanners, CrowdBadge, ParkingBadge, POI_FILTERS, poiMeta, UpdatedAgo } from '../../components/festival';
import { IncidentSheet } from './IncidentSheet';

const MapView = lazy(() => import('../../components/MapView'));
const PANEL_H = 240; // px kept clear at the bottom of the map
const BAD = ['red', 'closed'];

/** Ray casting: is { lat, lng } inside the zone's outer ring ([[lng, lat], ...])? */
function inside(ring, { lat, lng }) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
const ringOf = (z) => z.geometry?.coordinates?.[0] || [];

/** Selected zone: status, note, "Yangilandi", points inside it; red / closed -> alternative with "Yo‘l ko‘rsat". */
function ZonePanel({ zone, pois, onAlternative, onPoi }) {
  const { t } = useTranslation();
  const own = pois.filter((p) => p.zoneId === zone.id);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-1 h-4 w-4 shrink-0 rounded-full" style={{ background: crowdColor(zone.crowdStatus) }} />
        <div className="min-w-0 flex-1">
          <h2 className="text-title3">{zone.name}</h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1"><CrowdBadge status={zone.crowdStatus} /><UpdatedAgo at={zone.statusUpdatedAt} /></p>
        </div>
      </div>
      {zone.statusNote && <p className="text-subhead">{zone.statusNote}</p>}
      {zone.capacity != null && <p className="flex items-center gap-1.5 text-footnote text-label-secondary"><Users size={16} aria-hidden />{t('live.map.capacity', { count: zone.capacity })}</p>}
      {BAD.includes(zone.crowdStatus) && zone.alternative && (
        <div role="alert" className="flex items-center gap-3 rounded-md bg-status-warning-bg p-3">
          <div className="min-w-0 flex-1">
            <p className="text-footnote text-status-warning">{t(zone.crowdStatus === 'closed' ? 'live.map.zoneClosed' : 'live.map.zoneBusy')}</p>
            <p className="text-headline text-label-primary">{t('live.map.alternative', { name: zone.alternative.name })}</p>
          </div>
          <Button size="s" icon={ArrowRight} onClick={() => onAlternative(zone.alternative)}>{t('live.map.showWay')}</Button>
        </div>
      )}
      {own.length > 0 && (
        <div>
          <p className="mb-1 text-footnote font-semibold text-label-secondary">{t('live.map.zonePois')}</p>
          <ul className="flex flex-wrap gap-2">
            {own.map((p) => {
              const m = poiMeta(p.type);
              const Icon = m.icon;
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => onPoi(p)} className="pressable inline-flex h-9 items-center gap-1.5 rounded-full bg-fill-tertiary px-3 text-footnote font-medium">
                    <Icon size={16} weight="fill" style={{ color: m.color }} aria-hidden />{p.name}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function PoiPanel({ poi, zone }) {
  const { t } = useTranslation();
  const m = poiMeta(poi.type);
  const Icon = m.icon;
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white" style={{ background: m.color }}><Icon size={22} weight="fill" aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <h2 className="text-title3">{poi.name}</h2>
        <p className="text-footnote text-label-secondary">{[t(`live.poi.${poi.type}`, { defaultValue: '' }), zone?.name].filter(Boolean).join(' · ')}</p>
        {poi.note && <p className="mt-2 text-subhead">{poi.note}</p>}
      </div>
    </div>
  );
}

function ParkingPanel({ lot }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-title3">{lot.name}</h2>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><ParkingBadge status={lot.status} /><UpdatedAgo at={lot.updatedAt} /></p>
      {lot.capacity != null && <p className="text-footnote text-label-secondary">{t('live.parking.capacity', { count: lot.capacity })}</p>}
      {lot.note && <p className="mt-1 text-subhead">{lot.note}</p>}
    </div>
  );
}

/** Nothing selected: every zone with its status; busy ones point to their alternative. */
function Overview({ zones, onZone }) {
  const { t } = useTranslation();
  if (!zones.length) {
    return (
      <div className="flex items-start gap-3">
        <MapTrifold size={28} className="shrink-0 text-label-tertiary" aria-hidden />
        <div><p className="text-headline">{t('live.map.empty')}</p><p className="text-footnote text-label-secondary">{t('live.map.emptyHint')}</p></div>
      </div>
    );
  }
  return (
    <ul className="-my-1 [&>li+li]:border-t [&>li+li]:border-separator">
      {zones.map((z) => (
        <li key={z.id}>
          <button type="button" onClick={() => onZone(z)} className="flex min-h-11 w-full items-center gap-3 py-2 text-left">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body font-medium">{z.name}</span>
              {BAD.includes(z.crowdStatus) && z.alternative && <span className="block truncate text-footnote text-status-warning">{t('live.map.alternative', { name: z.alternative.name })}</span>}
            </span>
            <span className="flex shrink-0 flex-col items-end"><CrowdBadge status={z.crowdStatus} size="s" /><UpdatedAgo at={z.statusUpdatedAt} className="text-caption2" /></span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * A1 · Festival xaritasi — GET /festivals/:id/map in one request; zones as status-colored polygons, POIs by type,
 * parking; live over SSE (/festivals/:id/live) with a 30 s polling fallback. Statuses are manual (organizer).
 * ?zone= / ?parking= / ?poi= preselect an object (links from the festival page).
 */
export default function FestivalMapPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { t } = useTranslation();
  const back = useBack(`/festivals/${id}`);
  const geo = useGeolocation();
  const [fid, setFid] = useState(null);
  const connected = useFestivalLive(fid);
  const q = useQuery({
    queryKey: ['festival-map', id],
    queryFn: () => api.get(`/festivals/${id}/map`),
    refetchInterval: livePoll(connected),
  });
  const data = q.data;
  useEffect(() => { if (data?.festival?.id) setFid(data.festival.id); }, [data?.festival?.id]);

  const [filter, setFilter] = useState('all');
  const [sel, setSel] = useState(() => {
    for (const kind of ['zone', 'parking', 'poi']) if (params.get(kind)) return { kind, id: params.get(kind) };
    return null;
  });
  const [focus, setFocus] = useState(null);
  const [report, setReport] = useState(false);

  const zones = useMemo(() => data?.zones || [], [data]);
  const pois = useMemo(() => data?.pois || [], [data]);
  const parking = useMemo(() => data?.parking || [], [data]);
  const me = geo.status === 'granted' ? geo.coords : null;
  const myZone = useMemo(() => (me ? zones.find((z) => inside(ringOf(z), me)) : null), [zones, me]);

  const types = POI_FILTERS.find((x) => x.key === filter)?.types;
  const polygons = useMemo(() => zones.filter((z) => ringOf(z).length > 2).map((z) => ({
    id: z.id, ring: ringOf(z), color: crowdColor(z.crowdStatus), label: z.name, sub: t(`live.crowd.${z.crowdStatus || 'unknown'}`), center: z.center, selected: sel?.kind === 'zone' && sel.id === z.id,
  })), [zones, sel, t]);
  const items = useMemo(() => {
    const out = pois.filter((p) => p.coords && (!types || types.includes(p.type))).map((p) => {
      const m = poiMeta(p.type);
      return { id: `poi:${p.id}`, coords: p.coords, title: p.name, color: m.color, icon: m.icon, small: true };
    });
    if (!types || types.includes('parking')) {
      parking.filter((p) => p.coords).forEach((p) => {
        out.push({ id: `parking:${p.id}`, coords: p.coords, title: p.name, color: poiMeta('parking').color, icon: poiMeta('parking').icon, small: true });
      });
    }
    return out;
  }, [pois, parking, types]);

  const zone = sel?.kind === 'zone' ? zones.find((z) => z.id === sel.id) : null;
  const poi = sel?.kind === 'poi' ? pois.find((p) => p.id === sel.id) : null;
  const lot = sel?.kind === 'parking' ? parking.find((p) => p.id === sel.id) : null;

  // preselected object from the URL -> pan to it once data is there
  const preKey = sel && !focus && data ? sel.id : null;
  useEffect(() => {
    if (!preKey) return;
    const c = zone?.center || poi?.coords || lot?.coords;
    if (c) setFocus({ lat: c.lat, lng: c.lng, zoom: 17 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preKey]);

  const selectZone = (z) => {
    setSel({ kind: 'zone', id: z.id });
    if (z.center) setFocus({ lat: z.center.lat, lng: z.center.lng });
  };
  const selectPoi = (p) => {
    setSel({ kind: 'poi', id: p.id });
    setFocus({ lat: p.coords.lat, lng: p.coords.lng });
  };
  const onMarker = (item) => {
    const [kind, rawId] = item.id.split(':');
    setSel({ kind, id: rawId });
    setFocus({ lat: item.coords.lat, lng: item.coords.lng });
  };

  if (q.error) return <PageError error={q.error} onRetry={q.refetch} />;

  return (
    <div className="fixed inset-0 z-[45] mx-auto max-w-[430px] bg-bg-secondary" role="region" aria-label={t('live.map.title')}>
      <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
        {data && (
          <MapView
            items={items}
            polygons={polygons}
            onPolygonSelect={(p) => selectZone(zones.find((z) => z.id === p.id))}
            selectedId={sel && sel.kind !== 'zone' ? `${sel.kind}:${sel.id}` : null}
            onSelect={onMarker}
            user={me}
            focus={focus}
            padding={{ top: 128, bottom: PANEL_H }}
          />
        )}
      </Suspense>

      <div className="safe-top pointer-events-none absolute inset-x-0 top-0 z-[500] flex flex-col gap-2 pt-3">
        <div className="flex items-center gap-2 px-4">
          <button type="button" onClick={back} className="glass pressable pointer-events-auto inline-flex h-11 shrink-0 items-center gap-1 rounded-full pl-2.5 pr-4 text-callout font-semibold text-label-primary shadow-e2">
            <CaretLeft size={20} weight="bold" aria-hidden />{t('common.back')}
          </button>
          <h1 className="glass pointer-events-auto min-w-0 flex-1 truncate rounded-full px-3 py-2 text-center text-footnote font-semibold shadow-e2">{data?.festival?.title || t('live.map.title')}</h1>
          <IconButton
            icon={NavigationArrow}
            weight={me ? 'fill' : 'regular'}
            label={t('explore.myLocation')}
            className={cn('pointer-events-auto shrink-0 shadow-e2', me && 'text-tint-text')}
            onClick={() => (me ? setFocus({ lat: me.lat, lng: me.lng, zoom: 17 }) : geo.locate())}
          />
        </div>
        <ChipRow label={t('live.map.filters')} className="pointer-events-auto">
          {POI_FILTERS.map((x) => (
            <Chip key={x.key} selected={filter === x.key} onClick={() => setFilter(x.key)}>{t(`live.map.filter.${x.key}`)}</Chip>
          ))}
        </ChipRow>
        {fid && !connected && (
          <p className="glass pointer-events-auto mx-4 flex items-center gap-2 self-start rounded-full px-3 py-1.5 text-caption1 text-label-secondary shadow-e1">
            <WifiSlash size={14} aria-hidden />{t('live.map.polling')}
          </p>
        )}
        {data?.alerts?.length > 0 && <AlertBanners alerts={data.alerts} className="pointer-events-auto mx-4 max-h-[30dvh] overflow-y-auto" />}
      </div>

      {q.isLoading && <div className="absolute inset-0 z-[500] flex items-center justify-center"><Spinner /></div>}

      {data && (
        <section className="absolute inset-x-0 bottom-0 z-[500] px-2" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 8px)' }} aria-live="polite">
          <div className="glass flex max-h-[45dvh] flex-col gap-3 overflow-y-auto rounded-sheet p-4 shadow-e3">
            {zone ? <ZonePanel zone={zone} pois={pois} onAlternative={(alt) => selectZone(zones.find((z) => z.id === alt.id) || alt)} onPoi={selectPoi} />
              : poi ? <PoiPanel poi={poi} zone={zones.find((z) => z.id === poi.zoneId)} />
                : lot ? <ParkingPanel lot={lot} />
                  : <Overview zones={zones} onZone={selectZone} />}
            <div className="flex gap-2">
              {sel && <Button variant="gray" className="flex-1" onClick={() => setSel(null)}>{t('live.map.allZones')}</Button>}
              <Button variant="tinted" icon={Lifebuoy} className="flex-1" onClick={() => setReport(true)}>{t('live.incident.open')}</Button>
            </div>
            <p className="text-caption1 text-label-tertiary">{t('live.map.source')}</p>
          </div>
        </section>
      )}

      {fid && (
        <IncidentSheet
          open={report}
          onClose={() => setReport(false)}
          festivalId={fid}
          zones={zones}
          defaultZoneId={zone?.id || myZone?.id || null}
          coords={me}
        />
      )}
    </div>
  );
}
