import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Faders, MapPin, NavigationArrow, ClockCounterClockwise, MagnifyingGlass } from '@phosphor-icons/react';
import { Button, Chip, ChipRow, EmptyState, ListGroup, ListRow, SearchField, Segmented, Sheet, Toggle, Input } from '../../ui';
import { api } from '../../lib/api';
import { KEYS, readJson, writeJson } from '../../lib/storage';
import { useGeolocation } from '../../lib/geo';
import { useRegions } from '../../lib/queries';
import { LargeTitle, ErrorCard, ListSkeleton } from '../../components/layout';
import { CatalogRow } from '../../components/cards';
import { CATEGORIES_BY_TYPE } from '../../components/meta';
import { PermissionPrimer } from '../../components/sheets/PermissionPrimer';

const MapScreen = lazy(() => import('./MapScreen'));
const TYPES = ['all', 'festival', 'experience', 'nature', 'place'];
const GROUP_ORDER = ['festival', 'place', 'experience', 'nature'];

function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

const buildQuery = (f, near) => ({
  type: f.type === 'all' ? undefined : f.type,
  category: f.category,
  region: f.region,
  date: f.date,
  q: f.q,
  openNow: f.openNow ? 'true' : undefined,
  near: near ? `${near.lat},${near.lng}` : undefined,
});

/** G-06 · filters (only what the API supports — no fake filters). Live result count on the CTA. */
function FilterSheet({ open, onClose, filters, onApply, near }) {
  const { t } = useTranslation();
  const { data: regions } = useRegions();
  const [draft, setDraft] = useState(filters);
  useEffect(() => { if (open) setDraft(filters); }, [open, filters]);
  const count = useQuery({
    queryKey: ['catalog-count', buildQuery(draft, near)],
    queryFn: () => api.get('/catalog', { ...buildQuery(draft, near), limit: 1 }),
    enabled: open,
  });
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const cats = draft.type !== 'all' ? CATEGORIES_BY_TYPE[draft.type] || [] : [];
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('explore.filters')}
      detent="large"
      footer={(
        <div className="flex gap-2">
          <Button variant="plain" onClick={() => setDraft({ type: draft.type, q: draft.q })}>{t('explore.clear')}</Button>
          <Button className="flex-1" size="l" loading={count.isFetching} onClick={() => { onApply(draft); onClose(); }}>
            {count.data ? t('explore.showResults', { count: count.data.total }) : t('explore.show')}
          </Button>
        </div>
      )}
    >
      <div className="flex flex-col gap-6">
        {cats.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-headline">{t('explore.category')}</legend>
            <div className="flex flex-wrap gap-2">
              {cats.map((c) => <Chip key={c} selected={draft.category === c} onClick={() => set({ category: draft.category === c ? undefined : c })}>{t(`cat.${c}`)}</Chip>)}
            </div>
          </fieldset>
        )}
        {(draft.type === 'all' || draft.type === 'festival' || draft.type === 'nature') && (
          <Input type="date" label={t('explore.date')} value={draft.date || ''} onChange={(e) => set({ date: e.target.value || undefined })} />
        )}
        <ListGroup>
          <ListRow title={t('explore.openNow')} subtitle={t('explore.openNowHint')} right={<Toggle checked={Boolean(draft.openNow)} onChange={(v) => set({ openNow: v })} label={t('explore.openNow')} />} />
        </ListGroup>
        <ListGroup header={t('home.region')}>
          <div role="radiogroup" aria-label={t('home.region')}>
            <ListRow title={t('home.allRegions')} selected={!draft.region} onClick={() => set({ region: undefined })} />
            {(regions || []).map((r) => <ListRow key={r.id} title={r.name} selected={draft.region === r.slug} onClick={() => set({ region: r.slug })} />)}
          </div>
        </ListGroup>
      </div>
    </Sheet>
  );
}

/** G-03 list · G-04 map · G-05 search · G-06 filters */
export default function ExplorePage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  // the "Xarita" tab: map first, the list is one tap away (?view=list)
  const view = params.get('view') === 'list' ? 'list' : 'map';
  const [text, setText] = useState(params.get('q') || '');
  const [focused, setFocused] = useState(params.get('focus') === '1');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [primer, setPrimer] = useState(false);
  const [nearOn, setNearOn] = useState(false);
  const inputRef = useRef(null);
  const geo = useGeolocation();
  const q = useDebounced(text.trim());

  const filters = useMemo(() => ({
    type: params.get('type') || 'all',
    category: params.get('category') || undefined,
    region: params.get('region') || undefined,
    date: params.get('date') || undefined,
    openNow: params.get('openNow') === 'true',
    q: q || undefined,
  }), [params, q]);
  const near = nearOn ? geo.coords : null;

  const setFilters = (next) => {
    const p = new URLSearchParams();
    Object.entries({ ...next, q: undefined }).forEach(([k, v]) => {
      if (v && v !== 'all') p.set(k, v === true ? 'true' : v);
    });
    if (text) p.set('q', text);
    if (view === 'list') p.set('view', 'list');
    setParams(p, { replace: true });
  };

  const results = useInfiniteQuery({
    queryKey: ['catalog', buildQuery(filters, near)],
    queryFn: ({ pageParam }) => api.get('/catalog', { ...buildQuery(filters, near), limit: 20, cursor: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (last) => last.nextCursor || undefined,
  });

  useEffect(() => {
    if (q) {
      const recent = readJson(KEYS.recentSearches, []).filter((s) => s !== q);
      writeJson(KEYS.recentSearches, [q, ...recent].slice(0, 6));
    }
  }, [q]);

  const items = results.data?.pages.flatMap((p) => p.items) || [];
  const sponsored = results.data?.pages[0]?.sponsored || [];
  const total = results.data?.pages[0]?.total ?? 0;
  // map shows sponsored entries too — the selected card carries the "Homiylik" pill (truth layer)
  const mapItems = useMemo(() => [...items, ...sponsored.filter((sp) => !items.some((i) => i.id === sp.id))], [items, sponsored]);
  const activeFilters = ['category', 'region', 'date'].filter((k) => filters[k]).length + (filters.openNow ? 1 : 0);
  const cats = filters.type !== 'all' ? CATEGORIES_BY_TYPE[filters.type] || [] : [];
  const showSearchHome = focused && !text;
  const grouped = Boolean(q) && filters.type === 'all';

  // the list is pushed on top of the map: the system back gesture returns to the map
  const switchView = (v, extra) => {
    const p = new URLSearchParams(params);
    if (v === 'list') {
      p.set('view', 'list');
      Object.entries(extra || {}).forEach(([k, val]) => p.set(k, val));
      setParams(p, { state: { listPushed: true } });
    } else if (location.state?.listPushed) {
      navigate(-1);
    } else {
      p.delete('view');
      p.delete('focus');
      setParams(p, { replace: true });
    }
  };
  const askNear = () => {
    if (nearOn) return setNearOn(false);
    if (geo.status === 'granted') return setNearOn(true);
    return setPrimer(true);
  };
  const { coords: geoCoords, status: geoStatus, locate } = geo;
  // opening the map with location already allowed -> show what is near right away
  useEffect(() => {
    if (view === 'map' && geoStatus === 'granted') setNearOn(true);
  }, [view, geoStatus]);
  useEffect(() => {
    if (nearOn && !geoCoords && !['denied', 'unsupported', 'unavailable'].includes(geoStatus)) locate();
  }, [nearOn, geoCoords, geoStatus, locate]);

  const list = (
    <div className="flex flex-col gap-3">
      {grouped ? GROUP_ORDER.map((type) => {
        const group = items.filter((i) => i.type === type);
        if (!group.length) return null;
        return (
          <section key={type} aria-label={t(`module.${type}s`)} className="flex flex-col gap-3">
            <h2 className="pt-2 text-footnote font-semibold uppercase text-label-secondary">{t(`module.${type}s`)}</h2>
            {group.map((item) => <CatalogRow key={`${item.type}-${item.id}`} item={item} />)}
          </section>
        );
      }) : items.map((item) => <CatalogRow key={`${item.type}-${item.id}`} item={item} />)}
      {results.hasNextPage && (
        <Button variant="gray" onClick={() => results.fetchNextPage()} loading={results.isFetchingNextPage}>{t('common.loadMore')}</Button>
      )}
      {!results.hasNextPage && items.length > 0 && <p className="py-2 text-center text-footnote text-label-secondary">{t('explore.endOfList', { count: total })}</p>}
      {sponsored.length > 0 && (
        <section aria-label={t('next.partnerOffers')} className="mt-2 flex flex-col gap-3">
          <h2 className="text-footnote font-semibold uppercase text-label-secondary">{t('next.partnerOffers')} · {t('trust.sponsored')}</h2>
          {sponsored.map((item) => <CatalogRow key={`s-${item.id}`} item={item} />)}
        </section>
      )}
    </div>
  );

  const typeChips = (
    <ChipRow label={t('explore.types')} className="mt-1">
      <Chip icon={Faders} count={activeFilters} onClick={() => setFiltersOpen(true)}>{t('explore.filter')}</Chip>
      {TYPES.map((type) => (
        <Chip key={type} selected={filters.type === type} onClick={() => setFilters({ ...filters, type, category: undefined })}>
          {type === 'all' ? t('common.all') : t(`module.${type}s`)}
        </Chip>
      ))}
      {cats.map((c) => (
        <Chip key={c} selected={filters.category === c} onClick={() => setFilters({ ...filters, category: filters.category === c ? undefined : c })}>{t(`cat.${c}`)}</Chip>
      ))}
      <Chip icon={NavigationArrow} selected={nearOn} onClick={askNear}>{t('explore.near')}</Chip>
    </ChipRow>
  );

  if (view === 'map') {
    return (
      <>
        <Suspense fallback={null}>
          <MapScreen
            docked
            items={mapItems}
            loading={results.isFetching}
            near={near}
            geoStatus={geo.status}
            onLocate={() => (geo.status === 'granted' ? (setNearOn(true), locate()) : setPrimer(true))}
            onList={() => switchView('list')}
            onSearch={() => { setFocused(true); switchView('list', { focus: '1' }); }}
            toolbar={typeChips}
          />
        </Suspense>
        <FilterSheet open={filtersOpen} onClose={() => setFiltersOpen(false)} filters={filters} onApply={setFilters} near={near} />
        <PermissionPrimer
          kind="location"
          open={primer}
          onClose={() => setPrimer(false)}
          onAllow={() => { setPrimer(false); setNearOn(true); geo.locate(); }}
        />
      </>
    );
  }

  return (
    <div>
      <LargeTitle
        title={t('tabs.explore')}
        actions={(
          <Segmented
            size="s"
            label={t('explore.view')}
            value={view}
            onChange={switchView}
            options={[{ value: 'list', label: t('explore.list') }, { value: 'map', label: t('explore.map') }]}
          />
        )}
      />
      <div className="px-screen sticky top-0 z-20 -mt-1 bg-[color-mix(in_srgb,var(--bg-secondary)_95%,transparent)] pb-1 pt-1 backdrop-blur">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <SearchField
              inputRef={inputRef}
              value={text}
              onChange={setText}
              onFocus={() => setFocused(true)}
              // leaving an empty field closes the search screen (delay lets a tap on a recent search land first)
              onBlur={() => setTimeout(() => { if (!inputRef.current?.value) setFocused(false); }, 200)}
              onClear={() => { setText(''); inputRef.current?.focus(); }}
              placeholder={t('home.searchPlaceholder')}
              autoFocus={params.get('focus') === '1'}
            />
          </div>
          {(focused || text) && (
            <button
              type="button"
              className="min-h-11 shrink-0 px-1 text-callout font-semibold text-tint-text"
              onClick={() => {
                setText('');
                setFocused(false);
                inputRef.current?.blur();
                const p = new URLSearchParams(params);
                p.delete('q');
                p.delete('focus');
                setParams(p, { replace: true });
              }}
            >
              {t('common.cancel')}
            </button>
          )}
        </div>
        {typeChips}
      </div>

      <div className="px-screen pt-3">
        {view === 'list' && !showSearchHome && results.isSuccess && total > 0 && (
          <p className="mb-2 flex items-center justify-between text-footnote text-label-secondary">
            <span className="tnum">{t('explore.resultCount', { count: total })}</span>
            {nearOn && <span className="font-semibold text-tint-text">{t('explore.sortedNear')}</span>}
          </p>
        )}
        {geo.status !== 'granted' && !nearOn && view === 'list' && !showSearchHome && (
          <button type="button" onClick={() => setPrimer(true)} className="mb-3 flex w-full items-center gap-3 rounded-md bg-tint-bg p-3 text-left text-footnote text-tint-text">
            <MapPin size={20} aria-hidden className="shrink-0" />
            {geo.status === 'denied' ? t('explore.locationDenied') : t('explore.locationBanner')}
          </button>
        )}

        {showSearchHome ? (
          <div className="flex flex-col gap-5">
            {readJson(KEYS.recentSearches, []).length > 0 && (
              <ListGroup header={t('explore.recent')}>
                {readJson(KEYS.recentSearches, []).map((s) => <ListRow key={s} icon={ClockCounterClockwise} iconBg="bg-label-tertiary" title={s} onClick={() => setText(s)} />)}
              </ListGroup>
            )}
            <ListGroup header={t('explore.browse')}>
              {['festival', 'place', 'experience', 'nature'].map((type) => (
                <ListRow key={type} icon={MagnifyingGlass} title={t(`module.${type}s`)} onClick={() => { setFocused(false); setFilters({ ...filters, type }); }} />
              ))}
            </ListGroup>
          </div>
        ) : results.isLoading ? (
          <ListSkeleton />
        ) : results.isError ? (
          <ErrorCard error={results.error} onRetry={results.refetch} />
        ) : items.length === 0 && sponsored.length === 0 ? (
          <EmptyState
            icon={MagnifyingGlass}
            title={t('explore.noResults')}
            body={t('explore.noResultsBody')}
            action={<Button variant="tinted" onClick={() => { setText(''); setFilters({ type: 'all' }); }}>{t('explore.clearFilters')}</Button>}
          />
        ) : list}
      </div>

      <FilterSheet open={filtersOpen} onClose={() => setFiltersOpen(false)} filters={filters} onApply={setFilters} near={near} />
      <PermissionPrimer
        kind="location"
        open={primer}
        onClose={() => setPrimer(false)}
        onAllow={() => { setPrimer(false); setNearOn(true); geo.locate(); }}
      />
    </div>
  );
}
