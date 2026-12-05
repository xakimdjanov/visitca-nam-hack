import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Polygon, Polyline, CircleMarker, Marker, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { crowdColor, PARKING_COLOR } from '../lib/festivalOps';

const NAMANGAN = [40.9983, 71.6726];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ringOf = (z) => z.geometry?.coordinates?.[0] || [];
const latLngs = (ring) => ring.map(([lng, lat]) => [lat, lng]);

function Fit({ points, fitKey }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 17);
    else map.fitBounds(points, { padding: [32, 32] });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitKey]);
  return null;
}
function Focus({ focus }) {
  const map = useMap();
  useEffect(() => { if (focus) map.flyTo([focus.lat, focus.lng], Math.max(map.getZoom(), 17), { duration: 0.4 }); }, [map, focus]);
  return null;
}
function Clicks({ onClick }) {
  useMapEvents({ click: (e) => onClick?.({ lat: Number(e.latlng.lat.toFixed(7)), lng: Number(e.latlng.lng.toFixed(7)) }) });
  return null;
}

const labelIcon = (text, color, selected) => L.divIcon({
  className: '',
  iconSize: [0, 0],
  html: `<div style="position:absolute;transform:translate(-50%,-50%);display:flex;align-items:center;gap:6px;white-space:nowrap;padding:3px 9px 3px 7px;border-radius:999px;background:#fff;font:600 12px/1.2 Inter,system-ui,sans-serif;color:#1d1d1f;box-shadow:${selected ? `0 0 0 3px ${color},` : ''}0 1px 4px rgba(0,0,0,.25);cursor:pointer"><span style="width:10px;height:10px;border-radius:50%;background:${color}"></span>${esc(text)}</div>`,
});
const pinIcon = (letter, color) => L.divIcon({
  className: '',
  iconSize: [26, 26],
  iconAnchor: [13, 13],
  html: `<div style="width:26px;height:26px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;font:700 11px/1 Inter,system-ui,sans-serif;color:#fff">${esc(letter)}</div>`,
});

/**
 * Console festival map (Leaflet + OSM, already a dependency): zones colored by crowd status (fill 25 %, stroke 100 %)
 * with a name chip, POIs, parking, incident points; optional drawing (draft ring + map clicks) for the zone editor.
 * zones / pois / parking use the backend DTOs. labels(z) -> chip text.
 */
export default function FestivalMap({
  zones = [], pois = [], parking = [], points = [], selectedZoneId, onZone, onPoi, onParking, onMapClick, draft, pick, focus, label, poiLetter, className, height = 480,
}) {
  const all = useMemo(() => [
    ...zones.flatMap((z) => latLngs(ringOf(z))),
    ...pois.map((p) => [p.coords.lat, p.coords.lng]),
    ...parking.map((p) => [p.coords.lat, p.coords.lng]),
    ...points.map((p) => [p.lat, p.lng]),
  ], [zones, pois, parking, points]);
  const fitKey = `${zones.map((z) => z.id).join()}|${pois.length}|${parking.length}|${points.length}`;
  return (
    <div className={['isolate overflow-hidden rounded-md border border-separator', className].filter(Boolean).join(' ')} style={{ height }}>
      <MapContainer center={all[0] || NAMANGAN} zoom={15} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' maxZoom={19} />
        <Fit points={all} fitKey={fitKey} />
        <Focus focus={focus} />
        {onMapClick && <Clicks onClick={onMapClick} />}
        {zones.filter((z) => ringOf(z).length > 2).map((z) => {
          const color = crowdColor(z.crowdStatus);
          const selected = z.id === selectedZoneId;
          return (
            <Polygon
              key={z.id}
              positions={latLngs(ringOf(z))}
              pathOptions={{ color, weight: selected ? 4 : 2, fillColor: color, fillOpacity: z.isActive === false ? 0.08 : 0.25, dashArray: z.isActive === false ? '6 6' : undefined }}
              eventHandlers={onZone ? { click: () => onZone(z) } : undefined}
            />
          );
        })}
        {zones.filter((z) => z.center?.lat != null).map((z) => (
          <Marker key={`l-${z.id}`} position={[z.center.lat, z.center.lng]} icon={labelIcon(label ? label(z) : z.name, crowdColor(z.crowdStatus), z.id === selectedZoneId)} eventHandlers={onZone ? { click: () => onZone(z) } : undefined} />
        ))}
        {pois.map((p) => (
          <Marker key={`p-${p.id}`} position={[p.coords.lat, p.coords.lng]} icon={pinIcon(poiLetter ? poiLetter(p) : 'P', '#0F766E')} eventHandlers={onPoi ? { click: () => onPoi(p) } : undefined}>
            <Tooltip direction="top" offset={[0, -12]}>{p.name}</Tooltip>
          </Marker>
        ))}
        {parking.map((p) => (
          <Marker key={`k-${p.id}`} position={[p.coords.lat, p.coords.lng]} icon={pinIcon('P', PARKING_COLOR[p.status] || PARKING_COLOR.unknown)} eventHandlers={onParking ? { click: () => onParking(p) } : undefined}>
            <Tooltip direction="top" offset={[0, -12]}>{p.name}</Tooltip>
          </Marker>
        ))}
        {points.map((p) => <CircleMarker key={`i-${p.id}`} center={[p.lat, p.lng]} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: p.color || '#DC2626', fillOpacity: 1 }} />)}
        {draft?.length > 0 && (
          <>
            <Polyline positions={draft.map((p) => [p.lat, p.lng])} pathOptions={{ color: '#0066CC', weight: 2, dashArray: '4 6' }} />
            {draft.map((p, i) => <CircleMarker key={`d${i}`} center={[p.lat, p.lng]} radius={5} pathOptions={{ color: '#fff', weight: 2, fillColor: '#0066CC', fillOpacity: 1 }} />)}
          </>
        )}
        {pick && <CircleMarker center={[pick.lat, pick.lng]} radius={8} pathOptions={{ color: '#fff', weight: 3, fillColor: '#0066CC', fillOpacity: 1 }} />}
      </MapContainer>
    </div>
  );
}
