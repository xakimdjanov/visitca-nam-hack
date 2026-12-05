import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  SignIn, SignOut, MicrophoneStage, ForkKnife, Toilet, FirstAidKit, Car, Info, QrCode, MapPin, WarningOctagon, Warning, X,
} from '@phosphor-icons/react';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import { KEYS, readJson, writeJson } from '../lib/storage';
import { crowdColor, PARKING_TONE, livePoll, useNow } from '../lib/festivalLive';

/** POI type -> icon + marker color (FRONTEND_TASK_FESTIVAL A1). */
export const POI_META = {
  entry: { icon: SignIn, color: '#0F766E' },
  exit: { icon: SignOut, color: '#0F766E' },
  stage: { icon: MicrophoneStage, color: '#7C3AED' },
  cafe: { icon: ForkKnife, color: '#C2410C' },
  wc: { icon: Toilet, color: '#0369A1' },
  medical: { icon: FirstAidKit, color: '#DC2626' },
  parking: { icon: Car, color: '#1D4ED8' },
  info: { icon: Info, color: '#475569' },
  qr_point: { icon: QrCode, color: '#7A4FD6' },
};
export const poiMeta = (type) => POI_META[type] || { icon: MapPin, color: '#475569' };

/** Map filter chips -> POI types they show. */
export const POI_FILTERS = [
  { key: 'all', types: null },
  { key: 'stage', types: ['stage'] },
  { key: 'food', types: ['cafe'] },
  { key: 'wc', types: ['wc'] },
  { key: 'medical', types: ['medical'] },
  { key: 'parking', types: ['parking'] },
  { key: 'qr', types: ['qr_point'] },
];

/** Crowd status: color dot + text, never color alone. */
export function CrowdBadge({ status, className, size = 'm' }) {
  const { t } = useTranslation();
  const s = status || 'unknown';
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-semibold', size === 's' ? 'text-caption1' : 'text-subhead', className)}>
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: crowdColor(s) }} />
      {t(`live.crowd.${s}`, { defaultValue: t('live.crowd.unknown') })}
    </span>
  );
}

export function ParkingBadge({ status, className }) {
  const { t } = useTranslation();
  const s = status || 'unknown';
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-footnote font-semibold', className)}>
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PARKING_TONE[s] || PARKING_TONE.unknown }} />
      {t(`live.parkingStatus.${s}`, { defaultValue: t('live.parkingStatus.unknown') })}
    </span>
  );
}

/** "Yangilandi: N daqiqa oldin" — always next to a manual status. */
export function UpdatedAgo({ at, className }) {
  const { t } = useTranslation();
  const now = useNow();
  if (!at) return <span className={cn('text-footnote text-label-secondary', className)}>{t('live.updated.never')}</span>;
  const min = Math.max(0, Math.floor((now - new Date(at).getTime()) / 60000));
  const text = min < 1 ? t('live.updated.justNow')
    : min < 60 ? t('live.updated.min', { count: min })
      : min < 1440 ? t('live.updated.hour', { count: Math.floor(min / 60) })
        : t('live.updated.day', { count: Math.floor(min / 1440) });
  return <time dateTime={at} className={cn('text-footnote text-label-secondary', className)}>{text}</time>;
}

/* -------------------------------------------------- A2 · alert banners */

/**
 * Active alerts: GET /alerts?festivalId (festival + region/system-wide) or GET /alerts (system-wide only).
 * SSE keeps ['alerts', fid] fresh; 30 s polling while there is no live connection.
 */
export function useAlerts(fid, { connected = false, enabled = true } = {}) {
  return useQuery({
    queryKey: ['alerts', fid || 'all'],
    queryFn: () => api.get('/alerts', fid ? { festivalId: fid } : undefined),
    refetchInterval: livePoll(Boolean(fid) && connected),
    staleTime: 15000,
    enabled,
  });
}

const SEVERITY = {
  critical: { icon: WarningOctagon, box: 'bg-status-danger text-white', dismissible: false },
  warning: { icon: Warning, box: 'bg-status-warning-bg text-status-warning', dismissible: true },
  info: { icon: Info, box: 'bg-status-info-bg text-status-info', dismissible: true },
};

/** critical = red, cannot be closed; warning = yellow; info = neutral. Closed ids are remembered on this device. */
export function AlertBanners({ alerts = [], className }) {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(() => readJson(KEYS.dismissedAlerts, []));
  const now = useNow();
  const visible = alerts.filter((a) => (!a.expireAt || new Date(a.expireAt).getTime() > now) && (a.severity === 'critical' || !dismissed.includes(a.id)));
  if (!visible.length) return null;
  const dismiss = (id) => {
    const next = [id, ...dismissed.filter((x) => x !== id)].slice(0, 100);
    setDismissed(next);
    writeJson(KEYS.dismissedAlerts, next);
  };
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {visible.map((a) => {
        const s = SEVERITY[a.severity] || SEVERITY.info;
        const Icon = s.icon;
        return (
          <div key={a.id} role={a.severity === 'critical' ? 'alert' : 'status'} className={cn('flex items-start gap-3 rounded-md p-3 shadow-e1', s.box)}>
            <Icon size={22} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-caption1 font-semibold uppercase tracking-wide opacity-80">{t(`live.severity.${a.severity}`, { defaultValue: '' })}</p>
              <p className="text-headline">{a.title}</p>
              {a.body && <p className="mt-0.5 whitespace-pre-line text-subhead">{a.body}</p>}
            </div>
            {s.dismissible && (
              <button type="button" onClick={() => dismiss(a.id)} className="-m-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full" aria-label={t('live.dismiss')}>
                <X size={18} weight="bold" aria-hidden />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
