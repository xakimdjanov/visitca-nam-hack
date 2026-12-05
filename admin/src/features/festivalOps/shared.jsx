import { useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useFormat, tr } from '../../lib/format';
import { cn } from '../../lib/cn';
import { crowdColor, PARKING_COLOR } from '../../lib/festivalOps';
import { Input, Select, Textarea } from '../../ui';
import { LangTabs } from '../content/fields';

/** Status color + text (never color alone). */
export function CrowdChip({ status, className }) {
  const { t } = useTranslation();
  const s = status || 'unknown';
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-subhead font-semibold', className)}>
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: crowdColor(s) }} />
      {t(`fops.crowd.${s}`)}
    </span>
  );
}

export function ParkingChip({ status, className }) {
  const { t } = useTranslation();
  const s = status || 'unknown';
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-subhead font-semibold', className)}>
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PARKING_COLOR[s] || PARKING_COLOR.unknown }} />
      {t(`fops.parkingStatus.${s}`)}
    </span>
  );
}

/** "Yangilandi: 5 daqiqa oldin" next to every manual status. */
export function Updated({ at, className }) {
  const { t } = useTranslation();
  const f = useFormat();
  return <span className={cn('text-caption1 text-label-secondary', className)}>{at ? t('fops.updated', { when: f.relative(at) }) : t('fops.neverUpdated')}</span>;
}

/** Controlled uz / ru / en text: value = { uz, ru, en }. uz is required when `required`. */
export function I18nText({ label, value = {}, onChange, multiline = false, required = false, maxLength, rows = 3 }) {
  const [lang, setLang] = useState('uz');
  const missing = { uz: !value.uz, ru: !value.ru, en: !value.en };
  const Comp = multiline ? Textarea : Input;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="field-label mb-0">{label}{required && <span className="text-status-danger"> *</span>}</span>
        <LangTabs value={lang} onChange={setLang} missing={missing} />
      </div>
      <Comp
        key={lang}
        aria-label={`${label} · ${lang.toUpperCase()}`}
        lang={lang}
        {...(multiline && { rows })}
        maxLength={maxLength}
        value={value[lang] || ''}
        onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
      />
    </div>
  );
}

/** Drop empty languages; null when nothing is filled. */
export const i18nPayload = (v) => {
  const out = Object.fromEntries(Object.entries(v || {}).map(([k, s]) => [k, (s || '').trim()]).filter(([, s]) => s));
  return Object.keys(out).length ? out : null;
};

/**
 * Festivals this admin can operate: managers list /admin/festivals; operators get the festival of their role scope;
 * the government viewer (reads every festival) uses the public list.
 */
export function useOpsFestivals() {
  const { user, can, isGov } = useAuth();
  const { i18n } = useTranslation();
  const scoped = (user?.roles || []).filter((r) => r.scopeType === 'festival' && r.scopeId).map((r) => ({ id: r.scopeId, title: r.scopeName || r.scopeId }));
  const q = useQuery({
    queryKey: ['ops-festivals', can('festivals:read') ? 'admin' : isGov ? 'public' : 'scope'],
    queryFn: async () => {
      if (can('festivals:read')) {
        const r = await api.get('/admin/festivals', { limit: 100 });
        return r.items.map((x) => ({ id: x.id, title: tr(x.name, i18n.language), status: x.status, startAt: x.startAt, endAt: x.endAt }));
      }
      const r = await api.get('/festivals', { limit: 50 }, { token: false });
      return r.items.map((x) => ({ id: x.id, title: x.title, startAt: x.startAt, endAt: x.endAt }));
    },
    enabled: can('festivals:read') || isGov,
    staleTime: 60_000,
  });
  const items = can('festivals:read') || isGov ? q.data || [] : scoped;
  return { items, isLoading: q.isLoading && (can('festivals:read') || isGov), error: q.error };
}

export function FestivalSelect({ value, onChange, label, includeAll = false, className }) {
  const { t } = useTranslation();
  const { items } = useOpsFestivals();
  return (
    <Select
      className={className}
      label={label}
      value={value || ''}
      onChange={(e) => onChange(e.target.value || null)}
      placeholder={includeAll ? t('fops.allFestivals') : undefined}
      options={items.map((x) => ({ value: x.id, label: x.title }))}
    />
  );
}

/** Zone operators change only their own zones; festival managers and super admins every zone. */
export function useZoneRights() {
  const { user, can, hasRole } = useAuth();
  const manager = hasRole('super_admin', 'organizer');
  return {
    canStatus: (zoneId) => can('zones:status') && (manager || (hasRole('zone_operator') && (user?.zoneIds || []).includes(zoneId))),
    canParking: () => can('parking:status'),
    manager,
  };
}

/** Who did it: "Siz" for me, otherwise a neutral staff label (ids only — names are not exposed here). */
export function useActor() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (id) => (!id ? t('fops.system') : id === user?.id ? t('fops.you') : t('fops.staff', { id: id.slice(0, 4) }));
}

const LOCALES = ['uz', 'ru', 'en'];

/** The console API returns localized names only — read the three languages to edit without losing translations. */
export function useAllLanguages(path, enabled, query = {}) {
  const qs = useQueries({ queries: LOCALES.map((l) => ({ queryKey: ['i18n-list', path, query, l], queryFn: () => api.get(path, { ...query, locale: l }), enabled })) });
  return (id, field = 'name') => {
    const out = {};
    qs.forEach((q, i) => { const v = q.data?.items?.find((x) => x.id === id)?.[field]; if (v) out[LOCALES[i]] = v; });
    // a missing translation falls back to uz on the server: keep only real ones
    ['ru', 'en'].forEach((l) => { if (out[l] && out[l] === out.uz) delete out[l]; });
    return out;
  };
}
