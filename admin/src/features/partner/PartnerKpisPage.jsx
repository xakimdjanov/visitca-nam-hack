import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Eye, BookmarkSimple, ChatCircle, CheckCircle, Gift, QrCode } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { useAuth } from '../../lib/auth';
import { features } from '../../config/features';
import { Alert, Button, Skeleton } from '../../ui';
import { PageHeader } from '../../components/Shell';
import { PeriodPicker, periodRange } from '../../components/analytics';
import { cn } from '../../lib/cn';

/** null = the metric is not tracked (never shown as 0). */
function Metric({ icon: Icon, label, value, loading }) {
  const { t } = useTranslation();
  const f = useFormat();
  if (loading) return <div className="card p-5"><Skeleton className="h-4 w-28" /><Skeleton className="mt-3 h-9 w-20" /></div>;
  const none = value == null;
  return (
    <div className="card p-5">
      <p className="flex items-center gap-2 text-footnote text-label-secondary"><Icon size={16} aria-hidden />{label}</p>
      <p className={cn('tnum mt-2 text-numeric-xl', none && 'text-title3 text-label-tertiary')}>{none ? t('partnerKpis.notTracked') : f.number(value)}</p>
    </div>
  );
}

/** H-01 · Hamkor KPI — GET /partner/kpis?from&to (partner / guide / organizer: own offers only). */
export default function PartnerKpisPage() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const [days, setDays] = useState(30);
  const range = periodRange(days);
  const q = useQuery({ queryKey: ['partner-kpis', range], queryFn: () => api.get('/partner/kpis', range) });
  const d = q.data || {};
  return (
    <>
      <PageHeader
        title={t('partnerKpis.title')}
        subtitle={t('partnerKpis.subtitle')}
        actions={(
          <>
            <PeriodPicker value={days} onChange={setDays} />
            {features.redeem && can('rewards:redeem') && <Button icon={QrCode} to="/redeem">{t('redeem.open')}</Button>}
          </>
        )}
      />
      {q.error && <Alert tone="danger" className="mb-4">{errorText(q.error, t)}</Alert>}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        <Metric icon={Eye} label={t('partnerKpis.views')} value={d.views} loading={q.isLoading} />
        <Metric icon={BookmarkSimple} label={t('partnerKpis.saves')} value={d.saves} loading={q.isLoading} />
        <Metric icon={ChatCircle} label={t('partnerKpis.inquiriesNew')} value={d.inquiries?.new} loading={q.isLoading} />
        <Metric icon={CheckCircle} label={t('partnerKpis.inquiriesConfirmed')} value={d.inquiries?.confirmed} loading={q.isLoading} />
        <Metric icon={Gift} label={t('partnerKpis.redemptions')} value={d.redemptions} loading={q.isLoading} />
      </div>
      <p className="mt-4 text-footnote text-label-secondary">{t('partnerKpis.note')}</p>
    </>
  );
}
