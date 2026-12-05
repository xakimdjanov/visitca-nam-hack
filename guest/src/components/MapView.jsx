import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Polygon, CircleMarker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { moduleOf, iconFor } from './meta';
import { useMapConfig, loadYmaps3 } from '../lib/yandexMaps';
import { imgUrl } from '../lib/img';

const NAMANGAN = { lat: 40.9983, lng: 71.6726 };
const NO_PADDING = { top: 0, bottom: 0 };
const NONE = [];

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cssVar = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

/**
 * Category glyphs for marker HTML: rendered once by React into a hidden node and read back as SVG markup
 * (avoids shipping react-dom/server). Until ready, markers show a white dot.
 */
function useGlyphs(items) {
  const icons = useMemo(() => [...new Set(items.map((i) => i.icon || iconFor(i)))], [items]);
  const ref = useRef(null);
  const [markup, setMarkup] = useState(() => new Map());
  useLayoutEffect(() => {
    const next = new Map();
    ref.current?.querySelectorAll('[data-glyph]').forEach((el) => next.set(icons[Number(el.dataset.glyph)], el.innerHTML));
    setMarkup(next);
  }, [icons]);
  const sprite = (
    <div ref={ref} hidden aria-hidden>
      {icons.map((Icon, i) => <span key={i} data-glyph={i}><Icon size={24} weight="fill" color="#fff" /></span>)}
    </div>
  );
  return [markup, sprite];
}

/**
 * Marker markup (Figma G-04): round, white ring + shadow. Cover photo if the item has one, otherwise the
 * category icon on the module color. Selected = larger + title label; numbered (routes) = sequence number.
 */
function pinHtml(item, { label = null, selected = false, glyphs }) {
  const color = item.color || (item.done ? 'var(--status-success)' : moduleOf(item.type).color);
  const size = selected ? 48 : item.small ? 30 : 36;
  let inner;
  if (label != null) inner = `<span style="font:700 14px/1 Inter,sans-serif;color:#fff">${esc(label)}</span>`;
  else if (item.coverUrl) inner = `<img src="${esc(imgUrl(item.coverUrl, 128))}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block" onerror="this.style.display='none'">`;
  else {
    const svg = glyphs.get(item.icon || iconFor(item));
    const px = selected ? 24 : item.small ? 16 : 18;
    inner = svg ? svg.replace(/width="24"/, `width="${px}"`).replace(/height="24"/, `height="${px}"`) : '<span style="width:10px;height:10px;border-radius:50%;background:#fff;display:block"></span>';
  }
  const caption = selected && item.title
    ? `<span style="position:absolute;top:${size + 4}px;left:50%;transform:translateX(-50%);white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis;font:600 13px/1.2 Inter,sans-serif;color:#1d1d1f;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff">${esc(item.title)}</span>`
    : '';
  const html = `<div style="position:relative;width:${size}px;height:${size}px;cursor:pointer"><div style="width:100%;height:100%;border-radius:50%;overflow:hidden;background:${color};border:${selected ? 3 : 2}px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;box-sizing:border-box">${inner}</div>${caption}</div>`;
  return { html, size };
}
/** Zone name chip at the polygon center: status dot + name (color never alone). */
function zoneLabelHtml(p) {
  const ring = p.selected ? `box-shadow:0 0 0 3px ${p.color},0 2px 8px rgba(0,0,0,.3)` : 'box-shadow:0 2px 6px rgba(0,0,0,.25)';
  return `<div style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);display:flex;align-items:center;gap:6px;white-space:nowrap;max-width:200px;padding:4px 10px 4px 8px;border-radius:999px;background:#fff;${ring};font:600 12px/1.2 Inter,sans-serif;color:#1d1d1f;cursor:pointer"><span style="width:10px;height:10px;border-radius:50%;background:${p.color};flex-shrink:0"></span><span style="overflow:hidden;text-overflow:ellipsis">${esc(p.label)}${p.sub ? ` · ${esc(p.sub)}` : ''}</span></div>`;
}
const USER_DOT = '<div style="width:18px;height:18px;border-radius:50%;background:#0066CC;border:3px solid #fff;box-shadow:0 0 0 6px rgba(0,102,204,.18),0 1px 4px rgba(0,0,0,.3);box-sizing:border-box"></div>';

const withCoords = (items) => items.filter((i) => i.coords);
const pointsKey = (items, polygons = NONE) => `${withCoords(items).map((i) => i.id).join(',')}|${polygons.map((p) => p.id).join(',')}`;
/** All [lat, lng] the camera should show: markers + polygon rings. */
const fitPoints = (items, polygons = NONE) => [
  ...withCoords(items).map((i) => [i.coords.lat, i.coords.lng]),
  ...polygons.flatMap((p) => p.ring.map(([lng, lat]) => [lat, lng])),
];

/* ------------------------------------------------------------------ Yandex Maps JS API v3 */

function YandexMap({ cfg, items, polygons, onPolygonSelect, selectedId, onSelect, user, route, numbered, padding, focus, fit, onFail, glyphs }) {
  const box = useRef(null);
  const mapRef = useRef(null);
  const ymRef = useRef(null);
  const [ready, setReady] = useState(false);
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;
  const polySelectRef = useRef(onPolygonSelect);
  polySelectRef.current = onPolygonSelect;

  useEffect(() => {
    let cancelled = false;
    let map = null;
    loadYmaps3(cfg).then((ym) => {
      if (cancelled || !box.current) return;
      const { YMap, YMapDefaultSchemeLayer, YMapDefaultFeaturesLayer } = ym;
      const c = cfg.center || NAMANGAN;
      map = new YMap(box.current, { location: { center: [c.lng, c.lat], zoom: cfg.zoom || 13 }, margin: [padding.top, 24, padding.bottom, 24] });
      map.addChild(new YMapDefaultSchemeLayer({}));
      map.addChild(new YMapDefaultFeaturesLayer({}));
      ymRef.current = ym;
      mapRef.current = map;
      setReady(true);
    }).catch(() => { if (!cancelled) onFail(); });
    return () => {
      cancelled = true;
      map?.destroy();
      mapRef.current = null;
      setReady(false);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.apiKey, cfg.lang]);

  useEffect(() => {
    mapRef.current?.update({ margin: [padding.top, 24, padding.bottom, 24] });
  }, [ready, padding.top, padding.bottom]);

  // markers, route line, user dot
  useEffect(() => {
    const map = mapRef.current;
    const ym = ymRef.current;
    if (!ready || !map) return undefined;
    const added = [];
    const pts = withCoords(items);
    polygons.forEach((p) => {
      const pickZone = () => polySelectRef.current?.(p);
      const feature = new ym.YMapFeature({
        geometry: { type: 'Polygon', coordinates: [p.ring] },
        style: { stroke: [{ color: p.color, width: p.selected ? 4 : 2 }], fill: p.color, fillOpacity: 0.25 },
        onClick: pickZone,
      });
      map.addChild(feature);
      added.push(feature);
      if (!p.center) return;
      const el = document.createElement('div');
      el.style.cssText = 'position:absolute';
      el.innerHTML = zoneLabelHtml(p);
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', [p.label, p.sub].filter(Boolean).join(' · '));
      el.tabIndex = 0;
      el.addEventListener('click', (e) => { e.stopPropagation(); pickZone(); });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter') pickZone(); });
      const label = new ym.YMapMarker({ coordinates: [p.center.lng, p.center.lat], zIndex: p.selected ? 800 : 500 }, el);
      map.addChild(label);
      added.push(label);
    });
    if (route && pts.length > 1) {
      const line = new ym.YMapFeature({
        geometry: { type: 'LineString', coordinates: pts.map((i) => [i.coords.lng, i.coords.lat]) },
        style: { stroke: [{ color: cssVar('--module-quest', '#7a4fd6'), width: 3, dash: [2, 8] }] },
      });
      map.addChild(line);
      added.push(line);
    }
    pts.forEach((item, idx) => {
      const selected = item.id === selectedId;
      const { html, size } = pinHtml(item, { label: numbered ? idx + 1 : null, selected, glyphs });
      const el = document.createElement('div');
      el.style.cssText = `position:absolute;width:${size}px;height:${size}px;transform:translate(-50%,-50%)`;
      el.innerHTML = html;
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', item.title || '');
      el.tabIndex = 0;
      const pick = (e) => { e.stopPropagation(); selectRef.current?.(item); };
      el.addEventListener('click', pick);
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter') pick(e); });
      const marker = new ym.YMapMarker({ coordinates: [item.coords.lng, item.coords.lat], zIndex: selected ? 1000 : 1 }, el);
      map.addChild(marker);
      added.push(marker);
    });
    if (user) {
      const el = document.createElement('div');
      el.style.cssText = 'position:absolute;transform:translate(-50%,-50%)';
      el.innerHTML = USER_DOT;
      const me = new ym.YMapMarker({ coordinates: [user.lng, user.lat], zIndex: 900 }, el);
      map.addChild(me);
      added.push(me);
    }
    return () => added.forEach((c) => map.removeChild(c));
  }, [ready, items, polygons, selectedId, glyphs, user, route, numbered]);

  // fit to the result set when it changes
  const key = pointsKey(items, polygons);
  useEffect(() => {
    const map = mapRef.current;
    const pts = fitPoints(items, polygons);
    if (!ready || !map || !pts.length || !fit) return;
    if (pts.length === 1) {
      map.update({ location: { center: [pts[0][1], pts[0][0]], zoom: 15, duration: 300 } });
      return;
    }
    const lngs = pts.map((p) => p[1]);
    const lats = pts.map((p) => p[0]);
    map.update({ location: { bounds: [[Math.min(...lngs), Math.max(...lats)], [Math.max(...lngs), Math.min(...lats)]], duration: 300 } });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key, fit]);

  // pan to a focus point (selected card / my location)
  useEffect(() => {
    if (!ready || !focus) return;
    mapRef.current?.update({ location: { center: [focus.lng, focus.lat], ...(focus.zoom && { zoom: focus.zoom }), duration: 400 } });
  }, [ready, focus]);

  return <div ref={box} className="h-full w-full" />;
}

/* ------------------------------------------------------------------ Leaflet + OpenStreetMap (fallback) */

/** Re-fits only when the set of ids changes (live status updates must not move the camera). */
function FitBounds({ points, fitKey, padding }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 15);
    else map.fitBounds(points, { paddingTopLeft: [40, 40 + padding.top], paddingBottomRight: [40, 40 + padding.bottom] });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitKey]);
  return null;
}
function FocusOn({ focus }) {
  const map = useMap();
  useEffect(() => {
    if (focus) map.flyTo([focus.lat, focus.lng], focus.zoom || map.getZoom(), { duration: 0.4 });
  }, [map, focus]);
  return null;
}

function LeafletMap({ items, polygons, onPolygonSelect, selectedId, onSelect, user, route, numbered, padding, focus, fit, center, glyphs }) {
  const points = useMemo(() => withCoords(items).map((i) => [i.coords.lat, i.coords.lng]), [items]);
  const all = useMemo(() => fitPoints(items, polygons), [items, polygons]);
  const c = center || NAMANGAN;
  return (
    <MapContainer center={points[0] || [c.lat, c.lng]} zoom={13} style={{ height: '100%', width: '100%' }} zoomControl={false} attributionControl>
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        maxZoom={19}
      />
      {fit && <FitBounds points={all} fitKey={pointsKey(items, polygons)} padding={padding} />}
      {polygons.map((p) => (
        <Polygon
          key={`zone-${p.id}`}
          positions={p.ring.map(([lng, lat]) => [lat, lng])}
          pathOptions={{ color: p.color, weight: p.selected ? 4 : 2, opacity: 1, fillColor: p.color, fillOpacity: 0.25 }}
          eventHandlers={onPolygonSelect ? { click: () => onPolygonSelect(p) } : undefined}
        />
      ))}
      {polygons.filter((p) => p.center).map((p) => (
        <Marker
          key={`zone-label-${p.id}`}
          position={[p.center.lat, p.center.lng]}
          icon={L.divIcon({ className: '', iconSize: [0, 0], html: zoneLabelHtml(p) })}
          zIndexOffset={p.selected ? 800 : 500}
          title={[p.label, p.sub].filter(Boolean).join(' · ')}
          keyboard
          eventHandlers={onPolygonSelect ? { click: () => onPolygonSelect(p) } : undefined}
        />
      ))}
      <FocusOn focus={focus} />
      {route && points.length > 1 && <Polyline positions={points} pathOptions={{ color: 'var(--module-quest)', weight: 3, dashArray: '2 8', lineCap: 'round' }} />}
      {withCoords(items).map((item, idx) => {
        const selected = item.id === selectedId;
        const { html, size } = pinHtml(item, { label: numbered ? idx + 1 : null, selected, glyphs });
        return (
          <Marker
            key={item.id}
            position={[item.coords.lat, item.coords.lng]}
            icon={L.divIcon({ className: '', iconSize: [size, size], iconAnchor: [size / 2, size / 2], html })}
            zIndexOffset={selected ? 1000 : 0}
            title={item.title}
            alt={item.title}
            keyboard
            eventHandlers={onSelect ? { click: () => onSelect(item) } : undefined}
          />
        );
      })}
      {user && <CircleMarker center={[user.lat, user.lng]} radius={8} pathOptions={{ color: '#fff', weight: 3, fillColor: '#0066CC', fillOpacity: 1 }} />}
    </MapContainer>
  );
}

/**
 * Map for lists, routes and the full-screen explorer. Provider comes from GET /config (admin setting
 * maps.provider): Yandex Maps JS API v3 when a key is configured, otherwise — or if Yandex fails to load —
 * Leaflet + OpenStreetMap (attribution always visible). Loaded lazily.
 * focus: { lat, lng, zoom? } — pans when the object changes; padding: { top, bottom } px kept clear of overlays;
 * fit: zoom to all items whenever the result set changes.
 * polygons: [{ id, ring: [[lng, lat], ...], color, label, sub?, center?: { lat, lng }, selected? }] — zones
 * (fill 25 %, stroke 100 %) with a name chip; onPolygonSelect(p) on tap. Items may carry `color` / `icon` / `small`.
 */
export default function MapView({
  items = NONE, polygons = NONE, onPolygonSelect, selectedId, onSelect, user, route = false, numbered = false, className, height = '100%', padding = NO_PADDING, focus = null, fit = true,
}) {
  const cfg = useMapConfig();
  const [failed, setFailed] = useState(false);
  const [glyphs, sprite] = useGlyphs(items);
  const c = cfg.data;
  const yandex = !failed && c?.provider === 'yandex' && Boolean(c.apiKey);
  const props = { items, polygons, onPolygonSelect, selectedId, onSelect, user, route, numbered, padding, focus, fit, glyphs };
  return (
    // `isolate` keeps the map's own z-indexes inside, so sheets / sticky bars stay on top
    <div className={['isolate', className].filter(Boolean).join(' ')} style={{ height }}>
      {sprite}
      {cfg.isLoading ? <div className="h-full w-full bg-fill-tertiary" />
        : yandex ? <YandexMap cfg={c} onFail={() => setFailed(true)} {...props} />
          : <LeafletMap center={c?.center} {...props} />}
    </div>
  );
}
