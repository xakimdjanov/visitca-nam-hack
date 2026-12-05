import { Navigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Gauge, MapTrifold, Confetti } from '@phosphor-icons/react';
import { useAuth } from '../../lib/auth';
import { useFormat } from '../../lib/format';
import { Alert, Button, EmptyState, Skeleton, StatusPill } from '../../ui';
import { PageHeader } from '../../components/Shell';
import { errorText } from '../../lib/errors';
import { useOpsFestivals } from './shared';

/** Festival picker for the control centre; an operator with a single festival goes straight in. */
export default function ControlListPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const { can } = useAuth();
  const { items, isLoading, error } = useOpsFestivals();
  if (!isLoading && items.length === 1 && !can('festivals:read')) return <Navigate to={`/festivals/${items[0].id}/control`} replace />;
  return (
    <>
      <PageHeader title={t('fops.control.title')} subtitle={t('fops.control.pick')} />
      {error && <Alert tone="danger" className="mb-4">{errorText(error, t)}</Alert>}
      {isLoading ? <Skeleton className="h-40 w-full" /> : !items.length ? <EmptyState icon={Confetti} title={t('fops.control.noFestivals')} /> : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((x) => (
            <li key={x.id} className="card flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-headline">{x.title}</h2>
                {x.status && <StatusPill status={x.status} />}
              </div>
              {x.startAt && <p className="text-footnote text-label-secondary">{f.date(x.startAt)} — {f.date(x.endAt)}</p>}
              <div className="mt-auto flex flex-wrap gap-2">
                <Button size="s" icon={Gauge} to={`/festivals/${x.id}/control`}>{t('fops.control.open')}</Button>
                {can('zones:manage') && <Button size="s" variant="gray" icon={MapTrifold} to={`/festivals/${x.id}/zones`}>{t('fops.zones.title')}</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
