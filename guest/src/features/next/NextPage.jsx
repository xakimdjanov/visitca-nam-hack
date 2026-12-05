import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Compass, NavigationArrow } from '@phosphor-icons/react';
import { Button, Chip, ChipRow, EmptyState, Segmented } from '../../ui';
import { api } from '../../lib/api';
import { prefsPayload } from '../../lib/prefs';
import { useGeolocation } from '../../lib/geo';
import { useAddToPlan } from '../../lib/plan';
import { selectedRegion } from '../../lib/queries';
import { InlineBar, ErrorCard } from '../../components/layout';
import { NextDestinationCard } from '../../components/cards';
import { PermissionPrimer } from '../../components/sheets/PermissionPrimer';
import { Skeleton } from '../../ui';

const TYPES = ['all', 'place', 'experience', 'nature', 'festival'];
const TRANSPORTS = ['walk', 'taxi', 'public', 'car'];

/** G-11 · Keyingi manzil — each card explains why (✦ reason); sponsored items in their own block. */
export default function NextPage() {
  const { t } = useTranslation();
  const geo = useGeolocation();
  const { add, pendingId } = useAddToPlan();
  const [type, setType] = useState('all');
  const [transport, setTransport] = useState('walk');
  const [primer, setPrimer] = useState(false);
  const [excludeIds, setExcludeIds] = useState([]);
  const region = selectedRegion()?.slug;

  const next = useQuery({
    queryKey: ['next', 'page', type, transport, geo.coords?.lat, geo.coords?.lng, excludeIds.join(',')],
    queryFn: () => api.post('/recommendations/next', {
      ...prefsPayload(), ...(geo.coords || {}), transport, region,
      types: type === 'all' ? undefined : [type],
      excludeIds: excludeIds.length ? excludeIds : undefined,
      limit: 8,
    }),
  });
  const items = next.data?.items || [];

  return (
    <div>
      <InlineBar title={t('next.title')} />
      <div className="px-screen flex flex-col gap-4">
        <p className="text-subhead text-label-secondary">{t('next.intro')}</p>
        <ChipRow label={t('explore.types')}>
          {TYPES.map((k) => <Chip key={k} selected={type === k} onClick={() => setType(k)}>{k === 'all' ? t('common.all') : t(`module.${k}s`)}</Chip>)}
        </ChipRow>
        <Segmented className="w-full" label={t('planner.transport')} value={transport} onChange={setTransport} options={TRANSPORTS.map((m) => ({ value: m, label: t(`planner.transportOptions.${m}`) }))} />
        {!geo.coords && (
          <button type="button" onClick={() => (geo.status === 'granted' ? geo.locate() : setPrimer(true))} className="flex items-center gap-3 rounded-md bg-tint-bg p-3 text-left text-footnote text-tint-text">
            <NavigationArrow size={20} aria-hidden className="shrink-0" />
            {geo.status === 'denied' ? t('explore.locationDenied') : t('next.locationHint')}
          </button>
        )}
        {next.isLoading ? (
          <div className="flex flex-col gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 w-full" rounded="rounded-lg" />)}</div>
        ) : next.isError ? <ErrorCard error={next.error} onRetry={next.refetch} /> : items.length === 0 ? (
          <EmptyState icon={Compass} title={t('next.empty')} body={t('next.emptyBody')} action={excludeIds.length ? <Button variant="tinted" onClick={() => setExcludeIds([])}>{t('next.reset')}</Button> : null} />
        ) : (
          <div className="flex flex-col gap-3">
            {items.map((item) => <NextDestinationCard key={`${item.type}-${item.id}`} item={item} onAddToPlan={add} adding={pendingId === item.id} />)}
            <Button variant="gray" onClick={() => setExcludeIds((ids) => [...ids, ...items.map((i) => i.id)].slice(-100))}>{t('next.showOthers')}</Button>
          </div>
        )}
        {next.data?.sponsored?.length > 0 && (
          <section aria-label={t('next.partnerOffers')} className="flex flex-col gap-3">
            <h2 className="text-footnote font-semibold uppercase text-label-secondary">{t('next.partnerOffers')}</h2>
            {next.data.sponsored.map((item) => <NextDestinationCard key={`s-${item.id}`} item={item} onAddToPlan={add} adding={pendingId === item.id} />)}
          </section>
        )}
      </div>
      <PermissionPrimer kind="location" open={primer} onClose={() => setPrimer(false)} onAllow={() => { setPrimer(false); geo.locate(); }} />
    </div>
  );
}
