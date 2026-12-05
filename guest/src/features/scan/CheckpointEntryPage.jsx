import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CheckCircle, Star, WifiSlash, WarningCircle, Flag, IdentificationCard, ArrowRight, QrCode, ClockCountdown, Copy } from '@phosphor-icons/react';
import { Button, ProgressRing, Spinner } from '../../ui';
import { cn } from '../../lib/cn';
import { submitCheckIn, entryRoute } from '../../lib/checkin';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useActiveQuest, useRefreshVisitor } from '../../lib/queries';
import { emitValue } from '../../lib/events';
import { useBack } from '../../components/layout';
import { Img } from '../../components/Img';

function Confetti() {
  const pieces = Array.from({ length: 18 }, (_, i) => i);
  const colors = ['var(--module-quest)', 'var(--module-festival)', 'var(--module-passport)', 'var(--tint-fill)', 'var(--module-nature)'];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
      {pieces.map((i) => (
        <span
          key={i}
          className="absolute top-0 block h-2.5 w-1.5 animate-confetti rounded-[2px]"
          style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 6) * 90}ms` }}
        />
      ))}
    </div>
  );
}

function Shell({ children, tone = 'tint' }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 pb-10 pt-16 text-center">
      <div aria-hidden className={cn('absolute inset-x-0 top-0 h-1/2 opacity-60', tone === 'success' ? 'bg-gradient-to-b from-module-quest-bg to-transparent' : tone === 'warning' ? 'bg-gradient-to-b from-status-warning-bg to-transparent' : tone === 'danger' ? 'bg-gradient-to-b from-status-danger-bg to-transparent' : 'bg-gradient-to-b from-tint-bg to-transparent')} />
      <div className="relative flex w-full max-w-sm flex-col items-center gap-4">{children}</div>
    </div>
  );
}

/**
 * G-21 · Check-in (/c/:code — deep link from the phone camera or the in-app scanner).
 * States: checking -> success | duplicate | queued (offline) | quest-not-started | wrong-quest | error.
 */
export default function CheckpointEntryPage() {
  const { code } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const back = useBack('/quests');
  const active = useActiveQuest();
  const refresh = useRefreshVisitor();
  const [state, setState] = useState({ status: 'checking' });
  const started = useRef(false);
  const token = code.length > 9 ? code : null; // signed token scanned instead of a short code

  const run = useCallback(async ({ questId, autoStart } = {}) => {
    setState({ status: 'checking' });
    const res = await submitCheckIn({ shortCode: token ? undefined : code, token, questId, autoStart });
    if (res.status === 'queued') return setState({ status: 'queued' });
    if (res.status === 'done') {
      refresh();
      const d = res.data;
      if (d.result === 'confirmed') emitValue('stamp');
      if (d.questCompleted) {
        navigate(`/quests/${d.quest.id}/done`, { replace: true, state: { checkIn: d } });
        return undefined;
      }
      return setState({ status: d.result === 'duplicate' ? 'duplicate' : 'success', data: d });
    }
    const err = res.error;
    if (err.code === 'QUEST_NOT_STARTED') return setState({ status: 'notStarted', error: err });
    if (err.code === 'TOKEN_WRONG_QUEST') return setState({ status: 'wrongQuest', error: err });
    if (err.code === 'TOKEN_INVALID' && err.hint === 'OPEN_ENTRY_QR') {
      // an entry QR was scanned as a checkpoint -> just open the page
      try {
        const r = await api.get(`/qr/${encodeURIComponent(token || code)}/resolve`);
        if (r.kind === 'entry') {
          navigate(entryRoute(r), { replace: true, state: { fromQr: true } });
          return undefined;
        }
      } catch {
        /* fall through to the error state */
      }
    }
    return setState({ status: 'error', error: err });
  }, [code, token, navigate, refresh]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    run({ questId: active?.id });
  }, [run, active?.id]);

  const { status, data, error } = state;

  if (status === 'checking') {
    return (
      <Shell>
        <Spinner size={40} className="text-tint-text" />
        <p className="text-headline" role="status">{t('checkin.checking')}</p>
      </Shell>
    );
  }

  if (status === 'queued') {
    return (
      <Shell tone="warning">
        <span className="flex h-24 w-24 items-center justify-center rounded-full bg-status-warning-bg text-status-warning"><WifiSlash size={44} weight="bold" aria-hidden /></span>
        <h1 className="text-title1">{t('checkin.queuedTitle')}</h1>
        <p className="text-body text-label-secondary">{t('checkin.queuedBody')}</p>
        <Button block size="l" onClick={back}>{t('common.continue')}</Button>
      </Shell>
    );
  }

  if (status === 'success' || status === 'duplicate') {
    const p = data.progress;
    const success = status === 'success';
    return (
      <Shell tone="success">
        {success && <Confetti />}
        <span className={cn('flex h-28 w-28 items-center justify-center rounded-full bg-module-quest text-white shadow-e2', success && 'animate-stamp')}>
          {success ? <CheckCircle size={60} weight="fill" aria-hidden /> : <Copy size={52} aria-hidden />}
        </span>
        <div role="status" aria-live="polite">
          <h1 className="text-title1">{success ? t('checkin.successTitle') : t('checkin.duplicateTitle')}</h1>
          <p className="mt-1 text-body text-label-secondary">{data.checkpoint?.location?.title} · {data.quest.title}</p>
        </div>
        {success && data.pointsAwarded > 0 && (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-module-passport-bg px-4 py-2 text-headline text-module-passport tnum">
            <Star size={20} weight="fill" aria-hidden />+{data.pointsAwarded} · {t('points.balance', { count: data.balance })}
          </p>
        )}
        {!success && <p className="text-subhead text-label-secondary">{t('checkin.duplicateBody')}</p>}
        {success && data.collectible && (
          <div className="card flex w-full animate-stamp items-center gap-4 p-4 text-left" role="status">
            <span className="h-20 w-20 shrink-0 overflow-hidden rounded-full bg-module-festival-bg shadow-e1"><Img src={data.collectible.imageUrl} sizes="80px" eager className="h-full w-full object-cover" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-footnote font-semibold text-module-festival">{t('live.flowers.found')}</p>
              <p className="text-title3">{data.collectible.name}</p>
              <p className="text-footnote text-label-secondary">{t('live.flowers.foundHint')}</p>
            </div>
          </div>
        )}
        {p && (
          <div className="card flex w-full items-center gap-3 p-4 text-left">
            <ProgressRing value={p.done} total={p.total} size={48} label={t('quest.progressLabel', { done: p.done, total: p.total })} />
            <div className="min-w-0 flex-1">
              <p className="text-headline">{t('quest.progressLabel', { done: p.done, total: p.total })}</p>
              {data.nextCheckpoint?.location && <p className="truncate text-footnote text-label-secondary">{t('journey.next', { title: data.nextCheckpoint.location.title })}</p>}
            </div>
          </div>
        )}
        <div className="flex w-full flex-col gap-2">
          <Button block size="l" icon={ArrowRight} to={`/quests/${data.quest.id}`} replace>{t('checkin.toNext')}</Button>
          <Button block variant="plain" icon={IdentificationCard} to="/passport" replace>{t('checkin.toPassport')}</Button>
        </div>
      </Shell>
    );
  }

  if (status === 'notStarted') {
    const title = error.details?.questTitle;
    return (
      <Shell>
        <span className="flex h-24 w-24 items-center justify-center rounded-full bg-module-quest-bg text-module-quest"><Flag size={44} weight="fill" aria-hidden /></span>
        <h1 className="text-title1">{t('checkin.startQuestTitle', { title: title || '' })}</h1>
        <p className="text-body text-label-secondary">{t('checkin.startQuestBody')}</p>
        <div className="flex w-full flex-col gap-2">
          <Button block size="l" onClick={() => run({ questId: error.details?.questId, autoStart: true })}>{t('checkin.startAndCheck')}</Button>
          <Button block variant="plain" onClick={back}>{t('common.cancel')}</Button>
        </div>
      </Shell>
    );
  }

  if (status === 'wrongQuest') {
    const d = error.details || {};
    return (
      <Shell tone="warning">
        <span className="flex h-24 w-24 items-center justify-center rounded-full bg-status-warning-bg text-status-warning"><WarningCircle size={48} weight="fill" aria-hidden /></span>
        <h1 className="text-title2">{errorText(error, t)}</h1>
        {d.questTitle && <p className="text-body text-label-secondary">{t('checkin.belongsTo', { title: d.questTitle })}</p>}
        <div className="flex w-full flex-col gap-2">
          <Button block size="l" onClick={() => run({ questId: d.questId, autoStart: true })}>{t('checkin.checkThere')}</Button>
          {d.questId && <Button block variant="tinted" to={`/quests/${d.questId}`} replace>{t('checkin.openQuest')}</Button>}
          <Button block variant="plain" onClick={back}>{t('common.cancel')}</Button>
        </div>
      </Shell>
    );
  }

  // error
  const hint = error?.hint;
  const retryAfter = error?.details?.retryAfterSec;
  return (
    <Shell tone="danger">
      <span className="flex h-24 w-24 items-center justify-center rounded-full bg-status-danger-bg text-status-danger">
        {error?.code === 'RATE_LIMITED' ? <ClockCountdown size={48} aria-hidden /> : <WarningCircle size={48} weight="fill" aria-hidden />}
      </span>
      <h1 className="text-title2" role="alert">{errorText(error, t)}</h1>
      {retryAfter && <p className="text-subhead text-label-secondary">{t('checkin.retryAfter', { count: Math.ceil(retryAfter / 60) })}</p>}
      <div className="flex w-full flex-col gap-2">
        {hint === 'MANUAL_CODE' && <Button block size="l" icon={QrCode} to="/scan?manual=1" replace>{t('scan.enterCode')}</Button>}
        {hint === 'NEXT_CHECKPOINT' && active && <Button block size="l" to={`/quests/${active.id}`} replace>{t('checkin.toNext')}</Button>}
        {error?.code !== 'RATE_LIMITED' && hint !== 'MANUAL_CODE' && <Button block size="l" icon={QrCode} to="/scan" replace>{t('scan.again')}</Button>}
        <Button block variant="plain" onClick={back}>{t('common.back')}</Button>
      </div>
      <Link to="/" className="text-footnote text-label-secondary">{t('errors.home')}</Link>
    </Shell>
  );
}
