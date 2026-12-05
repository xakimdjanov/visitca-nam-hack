import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Gift, Timer, CaretRight, Coins } from '@phosphor-icons/react';
import { Button, Chip, EmptyState, Sheet, Skeleton } from '../../ui';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { qk, useMe } from '../../lib/queries';
import { ErrorCard } from '../../components/layout';
import { SavePassportSheet } from '../../components/sheets/SavePassportSheet';

/** Seconds left until `iso`, ticking every second. */
function useCountdown(iso) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!iso) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [iso]);
  return iso ? Math.max(0, Math.round((new Date(iso).getTime() - now) / 1000)) : 0;
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** G-26 sheet: one-time code to show the partner (they enter it in H-03). */
export function RewardCodeSheet({ reservation, open, onClose }) {
  const { t } = useTranslation();
  const f = useFormat();
  const left = useCountdown(open ? reservation?.expiresAt : null);
  if (!reservation) return null;
  const expired = left === 0;
  return (
    <Sheet open={open} onClose={onClose} title={t('rewards.showPartner')} footer={<Button block size="l" variant="gray" onClick={onClose}>{t('common.close')}</Button>}>
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-subhead text-label-secondary">{reservation.reward?.name}</p>
        <p className={`font-mono text-[44px] font-semibold tracking-[0.2em] ${expired ? 'text-label-tertiary line-through' : ''}`} aria-label={reservation.code.split('').join(' ')}>{reservation.code}</p>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-footnote font-semibold ${expired ? 'bg-fill-tertiary text-label-secondary' : 'bg-status-success-bg text-status-success'}`} role="timer" aria-live="off">
          <Timer size={16} aria-hidden />
          {expired ? t('rewards.expired') : t('rewards.until', { time: f.time(reservation.expiresAt), left: mmss(left) })}
        </span>
        <p className="text-footnote text-label-secondary">{t('rewards.note', { points: reservation.points })}</p>
      </div>
    </Sheet>
  );
}

/** G-26 · Mukofotlar — GET /rewards; reserving needs a Google account (anonymous -> save-passport sheet). */
export function Rewards() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const q = useQuery({ queryKey: ['rewards'], queryFn: () => api.get('/rewards') });
  const [filter, setFilter] = useState('all');
  const [codeOpen, setCodeOpen] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const reserve = useMutation({
    mutationFn: (id) => api.post(`/rewards/${id}/reserve`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rewards'] });
      qc.invalidateQueries({ queryKey: qk.passport });
      qc.invalidateQueries({ queryKey: qk.ledger });
      setCodeOpen(true);
    },
  });
  const active = q.data?.activeReservation;
  const left = useCountdown(active?.expiresAt);
  const balance = q.data?.balance;
  const items = (q.data?.items || []).filter((r) => filter === 'all' || r.canAfford);

  if (q.isLoading) return <div className="flex flex-col gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div>;
  if (q.isError) return <ErrorCard error={q.error} onRetry={q.refetch} />;

  return (
    <div className="flex flex-col gap-3">
      {active && (
        <button type="button" onClick={() => setCodeOpen(true)} className="card pressable flex items-center gap-3 border border-status-success p-3 text-left">
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-status-success-bg text-status-success"><Timer size={20} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-caption1 font-semibold text-status-success">{t('rewards.reservedLeft', { left: mmss(left) })}</span>
            <span className="block truncate text-subhead font-semibold">{active.reward?.name} — {t('rewards.showCode')}</span>
          </span>
          <CaretRight size={16} className="text-label-secondary" aria-hidden />
        </button>
      )}
      <div className="flex items-center gap-2">
        <Chip selected={filter === 'all'} onClick={() => setFilter('all')}>{t('common.all')}</Chip>
        {balance != null && <Chip selected={filter === 'afford'} onClick={() => setFilter('afford')}>{t('rewards.affordable')}</Chip>}
        {balance != null && <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-module-passport-bg px-2.5 py-1 text-caption1 font-semibold text-module-passport"><Coins size={14} aria-hidden />{t('rewards.balance', { count: balance })}</span>}
      </div>
      {reserve.error && <p role="alert" className="rounded-md bg-status-danger-bg px-3 py-2 text-subhead text-status-danger">{errorText(reserve.error, t)}</p>}
      {!items.length ? (
        <EmptyState icon={Gift} tone="passport" title={t('rewards.emptyTitle')} body={t('rewards.emptyBody')} />
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((r) => {
            const short = balance != null && !r.canAfford ? r.pointsCost - balance : 0;
            return (
              <li key={r.id} className="card flex items-center gap-3 p-3">
                <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-module-passport-bg text-module-passport"><Gift size={28} weight="duotone" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-subhead font-semibold">{r.name}</p>
                  <p className="truncate text-caption1 text-label-secondary">{r.partner?.name}</p>
                  <p className="tnum text-caption1 font-semibold text-module-passport">{t('rewards.cost', { count: r.pointsCost })}{short > 0 ? <span className="font-normal text-label-secondary"> · {t('rewards.need', { count: short })}</span> : null}</p>
                  {short > 0 && (
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-fill-tertiary"><div className="h-full rounded-full bg-module-passport" style={{ width: `${Math.round((balance / r.pointsCost) * 100)}%` }} /></div>
                  )}
                </div>
                {short <= 0 && (
                  <Button
                    size="s"
                    variant="tinted"
                    disabled={Boolean(active)}
                    loading={reserve.isPending && reserve.variables === r.id}
                    onClick={() => (me?.isAnonymous ? setSignIn(true) : reserve.mutate(r.id))}
                  >
                    {t('rewards.get')}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="px-1 text-footnote text-label-secondary">{t('rewards.howItWorks')}</p>
      <RewardCodeSheet reservation={active} open={codeOpen && Boolean(active)} onClose={() => setCodeOpen(false)} />
      <SavePassportSheet open={signIn} onClose={() => setSignIn(false)} />
    </div>
  );
}
