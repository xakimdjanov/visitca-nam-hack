import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Check } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { Alert, Button, Card, Skeleton, Toggle, useToast } from '../../ui';
import { PageHeader } from '../../components/Shell';
import { LOCALES, LOCALE_NAMES } from '../../i18n';

/** Limits mirror backend settings.service DEFS (the server validates again). */
const NUM = {
  'points.checkIn': { min: 0, max: 1000, unit: 'points', plus: true },
  'points.questBonus': { min: 0, max: 10000, unit: 'points', plus: true },
  'points.festivalStamp': { min: 0, max: 1000, unit: 'points', plus: true, nullable: true },
  'points.dailyMax': { min: 1, max: 100000, unit: 'points', nullable: true },
  'points.rescanHours': { min: 1, max: 720, unit: 'hours' },
  'freshness.staleDays': { min: 1, max: 3650, unit: 'days' },
  'freshness.partnerReminderDays': { min: 1, max: 365, unit: 'days' },
  'ai.plannerDailyLimit': { min: 0, max: 100000, unit: 'requests', nullable: true },
};

function Row({ k, children }) {
  const { t } = useTranslation();
  const hint = t(`settings.keys.${k}.hint`, { defaultValue: '' });
  return (
    <div className="flex min-h-[60px] items-center gap-4 border-t border-stroke px-5 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-subhead">{t(`settings.keys.${k}.label`)}</p>
        {hint && <p className="text-caption1 text-label-secondary">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function NumberInput({ k, value, onChange, error }) {
  const { t } = useTranslation();
  const spec = NUM[k];
  return (
    <div className="flex flex-col items-end">
      <label className="relative flex w-44 items-center">
        <span className="sr-only">{t(`settings.keys.${k}.label`)}</span>
        {spec.plus && value != null && <span aria-hidden className="pointer-events-none absolute left-3 font-mono text-subhead text-label-secondary">+</span>}
        <input
          type="number"
          inputMode="numeric"
          min={spec.min}
          max={spec.max}
          className={`field-input tnum pr-16 ${spec.plus && value != null ? 'pl-6 font-mono' : ''} ${error ? 'border-status-danger' : ''}`}
          placeholder={spec.nullable ? t('settings.unlimited') : ''}
          value={value ?? ''}
          aria-invalid={Boolean(error)}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        />
        <span aria-hidden className="pointer-events-none absolute right-3 text-footnote text-label-secondary">{t(`settings.unit.${spec.unit}`)}</span>
      </label>
      {error && <span className="mt-1 text-caption1 text-status-danger">{error}</span>}
    </div>
  );
}

/** C-16 · Sozlamalar — GET/PATCH /admin/settings (super admin). Only changed keys are sent; every change is audited. */
export default function SettingsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['settings'], queryFn: () => api.get('/admin/settings') });
  const [draft, setDraft] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { if (q.data && !draft) setDraft(q.data); }, [q.data, draft]);

  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v }));
  const changes = useMemo(() => {
    if (!q.data || !draft) return {};
    return Object.fromEntries(Object.keys(draft).filter((k) => JSON.stringify(draft[k]) !== JSON.stringify(q.data[k])).map((k) => [k, draft[k]]));
  }, [q.data, draft]);
  const fieldErrors = useMemo(() => {
    if (!draft) return {};
    return Object.fromEntries(Object.entries(NUM).flatMap(([k, s]) => {
      const v = draft[k];
      if (v == null) return s.nullable ? [] : [[k, t('settings.required')]];
      if (!Number.isInteger(v) || v < s.min || v > s.max) return [[k, t('settings.range', { min: s.min, max: s.max })]];
      return [];
    }));
  }, [draft, t]);
  const dirty = Object.keys(changes).length > 0;
  const invalid = Object.keys(fieldErrors).length > 0;

  const save = useMutation({
    mutationFn: () => api.patch('/admin/settings', changes),
    onSuccess: (data) => {
      qc.setQueryData(['settings'], data);
      qc.invalidateQueries({ queryKey: ['public-config'] });
      setDraft(data);
      setErr(null);
      toast.show({ type: 'success', text: t('settings.saved') });
    },
    onError: (e) => setErr(errorText(e, t)),
  });

  const num = (k) => <Row key={k} k={k}><NumberInput k={k} value={draft[k]} onChange={set(k)} error={fieldErrors[k]} /></Row>;
  const bool = (k, disabled) => <Row key={k} k={k}><Toggle checked={draft[k]} onChange={set(k)} label={t(`settings.keys.${k}.label`)} disabled={disabled} /></Row>;
  const locales = draft?.['locales.enabled'] || [];
  const toggleLocale = (l) => set('locales.enabled')(locales.includes(l) ? locales.filter((x) => x !== l) : LOCALES.filter((x) => x === l || locales.includes(x)));

  return (
    <>
      <PageHeader
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
        actions={<Button size="l" icon={Check} disabled={!dirty || invalid} loading={save.isPending} onClick={() => save.mutate()}>{t('common.save')}</Button>}
      />
      {(err || q.error) && <Alert tone="danger" className="mb-5">{err || errorText(q.error, t)}</Alert>}
      {!draft ? (
        <div className="grid gap-5 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-64" />)}</div>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card title={t('settings.points')} bodyClassName="pb-2">
            {['points.checkIn', 'points.questBonus', 'points.festivalStamp', 'points.dailyMax', 'points.rescanHours'].map(num)}
          </Card>
          <Card title={t('settings.freshness')} bodyClassName="pb-2">
            {num('freshness.staleDays')}
            {num('freshness.partnerReminderDays')}
            {bool('freshness.showUnverified')}
          </Card>
          <Card title={t('settings.languages')} bodyClassName="pb-2">
            {LOCALES.map((l) => (
              <div key={l} className="flex min-h-[60px] items-center gap-4 border-t border-stroke px-5 py-3">
                <div className="min-w-0 flex-1"><p className="text-subhead">{LOCALE_NAMES[l]}</p>{l === 'uz' && <p className="text-caption1 text-label-secondary">{t('settings.primary')}</p>}</div>
                <Toggle checked={locales.includes(l)} onChange={() => toggleLocale(l)} label={LOCALE_NAMES[l]} disabled={l === 'uz'} />
              </div>
            ))}
            {bool('search.cyrillicFallback')}
          </Card>
          <Card title={t('settings.mapAi')} bodyClassName="pb-2">
            <Row k="maps.provider">
              <select className="field-input w-44" value={draft['maps.provider']} onChange={(e) => set('maps.provider')(e.target.value)} aria-label={t('settings.keys.maps.provider.label')}>
                {['yandex', 'osm'].map((p) => <option key={p} value={p}>{t(`settings.provider.${p}`)}</option>)}
              </select>
            </Row>
            {num('ai.plannerDailyLimit')}
            {bool('ai.fallbackToReady')}
            {bool('ai.companionEnabled')}
          </Card>
        </div>
      )}
    </>
  );
}
