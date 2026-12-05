import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CaretLeft, NavigationArrow, MapPin, MapTrifold, Plus, ArrowRight, ListBullets, MagnifyingGlass } from '@phosphor-icons/react';
import { Button, IconButton, Pill, Sheet, Spinner, TrustBadge } from '../../ui';
import { cn } from '../../lib/cn';
import { api } from '../../lib/api';
import { useFormat } from '../../lib/format';
import { useAddToPlan } from '../../lib/plan';
import { CoverArt } from '../../components/cards';
import { hrefOf } from '../../components/meta';
import { PriceText, OpenPill, EventPill, DurationText, TravelText } from '../../components/truth';
import { DirectionsSheet } from '../../components/sheets/DirectionsSheet';

const MapView = lazy(() => import('../../components/MapView'));
const PLURAL = { place: 'places', festival: 'festivals', experience: 'experiences', nature: 'nature' };
const CAROUSEL_H = 132; // px kept clear at the bottom of the map

/** "Tarix · 0,4 km" — category plus distance (or region when the location is unknown). */
function metaOf(item, t, f) {
  const parts = [item.category && t(`cat.${item.category}`, { defaultValue: '' })];
  if (item.travel?.distanceKm != null) parts.push(f.km(item.travel.distanceKm));
  else if (item.region?.name) parts.push(item.region.name);
  return parts.filter(Boolean).join(' · ');
}

/** Status line, honest per type: open/closed for places, event state for festivals, duration otherwise. */
function StatusLine({ item }) {
  const f = useFormat();
  if (item.type === 'festival') return <span className="flex items-center gap-2"><EventPill festival={item} /><span className="truncate">{f.dateRange(item.startAt, item.endAt)}</span></span>;
  if (item.type === 'place') return <OpenPill hours={item.hours} />;
  return <DurationText duration={item.duration} />;
}

/** Carousel card (Google-Maps-like): photo, title, category · distance, status. Tap -> detail sheet. */
function MapCard({ item, active, onOpen, cardRef }) {
  const { t } = useTranslation();
  const f = useFormat();
  return (
    <button
      ref={cardRef}
      type="button"
      onClick={() => onOpen(item)}
      className={cn('pressable flex w-[84%] max-w-[340px] shrink-0 snap-center items-center gap-3 rounded-xl bg-bg-primary p-2.5 text-left shadow-e2 ring-2', active ? 'ring-tint-text' : 'ring-transparent')}
    >
      <CoverArt item={item} className="h-[76px] w-[76px] shrink-0" rounded="rounded-md" iconSize={30} sizes="76px" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-start gap-1.5">
          <span className="line-clamp-1 min-w-0 flex-1 text-headline text-label-primary">{item.title}</span>
          {item.isSponsored && <Pill tone="outline" className="shrink-0">{t('trust.sponsored')}</Pill>}
        </span>
        <span className="truncate text-footnote text-label-secondary">{metaOf(item, t, f)}</span>
        <span className="text-footnote text-label-secondary"><StatusLine item={item} /></span>
      </span>
    </button>
  );
}

/** Full information without leaving the map: card data at once, details (description, address) from the detail API. */
function PlaceSheet({ item, onClose }) {
  const { t } = useTranslation();
  const f = useFormat();
  const [directions, setDirections] = useState(false);
  const { add, pendingId } = useAddToPlan();
  const param = item.slug || item.id;
  const detail = useQuery({
    queryKey: [item.type, param],
    queryFn: () => api.get(`/${PLURAL[item.type] || 'places'}/${param}`),
    enabled: Boolean(PLURAL[item.type]),
  });
  const d = { ...item, ...(detail.data || {}) };
  const text = d.summary || d.description;
  const address = typeof d.address === 'string' ? d.address : d.venue?.title || d.meetingPoint || null;
  return (
    <>
      <Sheet
        open
        onClose={onClose}
        footer={(
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              {d.coords ? <Button variant="tinted" size="l" icon={MapTrifold} onClick={() => setDirections(true)}>{t('festival.directions')}</Button> : <span />}
              <Button variant="gray" size="l" icon={Plus} loading={pendingId === d.id} onClick={() => add(d)}>{t('next.toPlan')}</Button>
            </div>
            <Button block size="l" iconRight={ArrowRight} to={hrefOf(item)}>{t('explore.openDetails')}</Button>
          </div>
        )}
      >
        <div className="flex flex-col gap-3 pb-1">
          <CoverArt item={d} className="aspect-[16/9] w-full" rounded="rounded-lg" iconSize={56} />
          <div className="flex flex-col gap-1">
            <p className="text-footnote font-semibold uppercase text-label-secondary">{metaOf(d, t, f)}</p>
            <h2 className="text-title2">{d.title}</h2>
            <div className="flex flex-wrap items-center gap-2">
              {d.isSponsored && <Pill tone="outline">{t('trust.sponsored')}</Pill>}
              <TrustBadge trust={d.trust} />
            </div>
          </div>
          <ul className="card divide-y divide-separator text-subhead">
            <li className="flex items-center justify-between gap-3 px-4 py-2.5"><span className="text-label-secondary">{t('explore.status')}</span><StatusLine item={d} /></li>
            <li className="flex items-center justify-between gap-3 px-4 py-2.5"><span className="text-label-secondary">{t('place.price')}</span><PriceText price={d.price} /></li>
            {d.travel && <li className="flex items-center justify-between gap-3 px-4 py-2.5"><span className="text-label-secondary">{t('explore.distance')}</span><TravelText travel={d.travel} /></li>}
            {address && <li className="flex items-start gap-2 px-4 py-2.5"><MapPin size={18} className="mt-0.5 shrink-0 text-label-secondary" aria-hidden /><span>{address}</span></li>}
          </ul>
          {text && <p className="line-clamp-4 text-body-long text-label-secondary">{text}</p>}
          {detail.isLoading && <Spinner className="self-center" />}
        </div>
      </Sheet>
      <DirectionsSheet item={d} open={directions} onClose={() => setDirections(false)} />
    </>
  );
}

/** Height of the floating journey + tab bars (set by AppLayout as --chrome-h). */
function useChromeHeight() {
  const read = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--chrome-h')) || 0;
  const [h, setH] = useState(read);
  useEffect(() => {
    const id = setInterval(() => { const v = read(); setH((old) => (old === v ? old : v)); }, 500);
    return () => clearInterval(id);
  }, []);
  return h;
}

/**
 * G-04 · Map. Two modes:
 *  - full screen (from a list): tab bar hidden, one "Orqaga" button;
 *  - docked (the "Xarita" tab, map first): tab bar stays, search + "Ro‘yxat" on top, cards above the tab bar.
 * Bottom carousel = results (nearest first when the location is on); scrolling it highlights the marker,
 * tapping a marker scrolls to its card, tapping a card opens the full-info sheet.
 */
export default function MapScreen({
  items, loading, near, geoStatus, onLocate, onClose, docked = false, onList, onSearch, toolbar,
}) {
  const { t } = useTranslation();
  const chromeH = useChromeHeight();
  const bottomGap = docked ? chromeH : 0;
  const list = useMemo(() => items.filter((i) => i.coords), [items]);
  const [selected, setSelected] = useState(null);
  const [open, setOpen] = useState(null);
  const [focus, setFocus] = useState(null);
  const cards = useRef(new Map());
  const scroller = useRef(null);
  const timer = useRef(null);

  // location just arrived -> center on me
  const nearKey = near ? `${near.lat.toFixed(4)},${near.lng.toFixed(4)}` : '';
  useEffect(() => {
    if (near) setFocus({ lat: near.lat, lng: near.lng, zoom: 14 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearKey]);

  const pick = (item) => {
    setSelected(item);
    setFocus({ lat: item.coords.lat, lng: item.coords.lng });
  };
  const onMarker = (item) => {
    pick(item);
    cards.current.get(item.id)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };
  // carousel settles -> the card nearest the center becomes the selection
  const onScroll = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const box = scroller.current;
      if (!box) return;
      const mid = box.scrollLeft + box.clientWidth / 2;
      let best = null;
      let dist = Infinity;
      list.forEach((item) => {
        const el = cards.current.get(item.id);
        if (!el) return;
        const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
        if (d < dist) { dist = d; best = item; }
      });
      if (best && best.id !== selected?.id) pick(best);
    }, 140);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className={cn('fixed inset-0 mx-auto max-w-[430px] bg-bg-secondary', docked ? 'z-30 [&_.leaflet-bottom.leaflet-right]:!bottom-auto [&_.leaflet-bottom.leaflet-right]:top-[calc(env(safe-area-inset-top)+124px)]' : 'z-[45]')} role="region" aria-label={t('explore.map')}>
      <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
        <MapView items={list} selectedId={selected?.id} onSelect={onMarker} user={near} focus={focus} fit={!near} padding={{ top: docked ? 120 : 72, bottom: CAROUSEL_H + 24 + bottomGap }} />
      </Suspense>

      {docked ? (
        <div className="safe-top pointer-events-none absolute inset-x-0 top-0 z-[500] flex flex-col gap-1 pt-3">
          <div className="flex items-center gap-2 px-4">
            <button type="button" onClick={onSearch} className="glass pressable pointer-events-auto flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-4 text-left text-callout text-label-secondary shadow-e2">
              <MagnifyingGlass size={20} aria-hidden className="shrink-0" /><span className="truncate">{t('home.searchPlaceholder')}</span>
            </button>
            <IconButton icon={ListBullets} label={t('explore.listView')} className="pointer-events-auto shrink-0 shadow-e2" onClick={onList} />
            <IconButton
              icon={NavigationArrow}
              weight={near ? 'fill' : 'regular'}
              label={t('explore.myLocation')}
              className={cn('pointer-events-auto shrink-0 shadow-e2', near && 'text-tint-text')}
              onClick={() => (near ? setFocus({ lat: near.lat, lng: near.lng, zoom: 15 }) : onLocate())}
            />
          </div>
          {toolbar && <div className="pointer-events-auto">{toolbar}</div>}
          <span className="glass pointer-events-auto mx-4 inline-flex h-8 items-center self-start rounded-full px-3 text-footnote font-semibold text-label-primary shadow-e1">
            {near ? t('explore.nearCount', { count: list.length }) : t('explore.placesCount', { count: list.length })}
          </span>
        </div>
      ) : (
        <div className="safe-top pointer-events-none absolute inset-x-0 top-0 z-[500] flex items-start justify-between gap-2 px-4 pt-3">
          <button type="button" onClick={onClose} className="glass pressable pointer-events-auto inline-flex h-11 items-center gap-1 rounded-full pl-2.5 pr-4 text-callout font-semibold text-label-primary shadow-e2">
            <CaretLeft size={20} weight="bold" aria-hidden />{t('common.back')}
          </button>
          <span className="glass pointer-events-auto inline-flex h-9 items-center rounded-full px-3 text-footnote font-semibold text-label-primary shadow-e2">
            {near ? t('explore.nearCount', { count: list.length }) : t('explore.placesCount', { count: list.length })}
          </span>
          <IconButton
            icon={NavigationArrow}
            weight={near ? 'fill' : 'regular'}
            label={t('explore.myLocation')}
            className={cn('pointer-events-auto shadow-e2', near && 'text-tint-text')}
            onClick={() => (near ? setFocus({ lat: near.lat, lng: near.lng, zoom: 15 }) : onLocate())}
          />
        </div>
      )}

      {loading && <div className="pointer-events-none absolute inset-x-0 top-24 z-[500] flex justify-center"><span className="glass rounded-full p-2 shadow-e2"><Spinner /></span></div>}

      <div className="absolute inset-x-0 bottom-0 z-[500] flex flex-col gap-2" style={docked ? { bottom: bottomGap + 4 } : { paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        {!near && (
          <button type="button" onClick={onLocate} className="glass mx-4 flex items-center gap-2 rounded-md px-3 py-2 text-left text-footnote font-medium text-tint-text shadow-e2">
            <NavigationArrow size={16} aria-hidden className="shrink-0" />
            {geoStatus === 'denied' ? t('explore.locationDenied') : t('explore.locationBanner')}
          </button>
        )}
        {list.length > 0 && (
          <div ref={scroller} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 pt-1" style={{ minHeight: CAROUSEL_H - 32 }}>
            {list.map((item) => (
              <MapCard
                key={`${item.type}-${item.id}`}
                item={item}
                active={item.id === selected?.id}
                onOpen={(i) => { pick(i); setOpen(i); }}
                cardRef={(el) => { if (el) cards.current.set(item.id, el); else cards.current.delete(item.id); }}
              />
            ))}
          </div>
        )}
      </div>

      {open && <PlaceSheet item={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
