import { useMemo, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Confetti, MapPin, Flag, Leaf, Seal, Info, CloudArrowUp, CalendarBlank, ShieldCheck, ShareNetwork, CaretRight, Flower,
} from '@phosphor-icons/react';
import { Button, IconButton, Segmented, Sheet, Skeleton } from '../../ui';
import { useFormat } from '../../lib/format';
import { useMe, usePassport, useQuests, qk } from '../../lib/queries';
import { api } from '../../lib/api';
import { LargeTitle, ErrorCard } from '../../components/layout';
import { hrefOf } from '../../components/meta';
import { SavePassportSheet } from '../../components/sheets/SavePassportSheet';
import { Ledger } from './PointsPage';
import { Rewards } from './Rewards';
import { features } from '../../config/features';
import { Img } from '../../components/Img';

const TABS = ['stamps', 'history', ...(features.rewards ? ['rewards'] : [])];

const ICONS = { festival: Confetti, location: MapPin, quest: Flag, seasonal: Leaf };
const COLOR = { festival: 'var(--module-festival)', location: 'var(--module-place)', quest: 'var(--module-quest)', seasonal: 'var(--module-nature)' };
const BG = { festival: 'var(--module-festival-bg)', location: 'var(--module-place-bg)', quest: 'var(--module-quest-bg)', seasonal: 'var(--module-nature-bg)' };
const MAX_CELLS = 6; // earned + locked placeholders shown per collection (the counter tells the rest)

function stampHref(s) {
  if (s.collection === 'festival') return `/festivals/${s.sourceId}`;
  if (s.collection === 'quest') return `/quests/${s.questId || s.sourceId}`;
  if (s.slug) return `/places/${s.slug}`;
  return null;
}
const isNew = (s) => Date.now() - new Date(s.earnedAt).getTime() < 24 * 3600 * 1000;
/** Short, stable passport number from the user id (not personal data). */
const passportNo = (id) => (id ? `${id.replace(/-/g, '').slice(0, 3)}-${id.replace(/-/g, '').slice(3, 6)}`.toUpperCase() : '—');

/** Round stamp: earned = colored ring with glyph, kind and year; locked = dashed with "?". */
function StampSeal({ collection, stamp, size = 72 }) {
  const { t } = useTranslation();
  const Icon = ICONS[collection] || Seal;
  if (!stamp) {
    return (
      <span aria-hidden className="flex flex-col items-center justify-center rounded-full border-2 border-dashed border-separator text-label-tertiary" style={{ width: size, height: size }}>
        <Icon size={size * 0.3} weight="light" />
        <span className="text-caption2 font-semibold">?</span>
      </span>
    );
  }
  return (
    <span aria-hidden className="flex flex-col items-center justify-center rounded-full border-2" style={{ width: size, height: size, borderColor: COLOR[collection], background: BG[collection], color: COLOR[collection] }}>
      <Icon size={size * 0.3} weight="duotone" />
      <span className="font-semibold uppercase leading-none tracking-wide" style={{ fontSize: size * 0.12 }}>{t(`passport.stampKind.${collection}`)}</span>
      <span className="tnum font-semibold leading-tight" style={{ fontSize: size * 0.12 }}>{new Date(stamp.earnedAt).getFullYear()}</span>
    </span>
  );
}

function Collection({ c, onOpen }) {
  const { t } = useTranslation();
  const locked = c.total != null ? Math.max(0, Math.min(c.total - c.earned, MAX_CELLS - c.stamps.length)) : 0;
  if (!c.stamps.length && !c.total) return null;
  const pct = c.total ? Math.round((c.earned / c.total) * 100) : 0;
  return (
    <section aria-labelledby={`col-${c.key}`} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <h2 id={`col-${c.key}`} className="text-title3">{t(`passport.collectionNames.${c.key}`)}</h2>
        <span className="tnum text-footnote text-label-secondary">{c.total != null ? `${c.earned} / ${c.total}` : c.earned}</span>
      </div>
      {c.total != null && <div className="h-1 overflow-hidden rounded-full bg-fill-tertiary" role="progressbar" aria-valuemin={0} aria-valuemax={c.total} aria-valuenow={c.earned}><div className="h-full rounded-full bg-module-passport" style={{ width: `${pct}%` }} /></div>}
      <div className="card mt-1 grid grid-cols-3 gap-x-2 gap-y-4 p-4">
        {c.stamps.map((s) => (
          <button key={s.id} type="button" onClick={() => onOpen(s)} className="pressable relative flex flex-col items-center gap-1.5 text-center">
            <StampSeal collection={c.key} stamp={s} />
            {isNew(s) && <span className="absolute right-3 top-0 h-2.5 w-2.5 rounded-full bg-status-danger ring-2 ring-bg-primary" aria-label={t('passport.newStamp')} />}
            <span className="line-clamp-2 text-caption1 font-medium">{s.title || t(`passport.collectionNames.${c.key}`)}</span>
          </button>
        ))}
        {Array.from({ length: locked }, (_, i) => (
          <div key={`l${i}`} className="flex flex-col items-center gap-1.5 text-center">
            <StampSeal collection={c.key} />
            <span className="text-caption1 text-label-tertiary">{t('passport.locked')}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * A6 · Gullarim — digital flowers from GET /me/passport -> flowers[]. Missing ones are gray silhouettes, counted
 * from the checkpoints of the quest the collected flowers belong to (started quests only; nothing is guessed).
 */
function Flowers({ flowers }) {
  const { t } = useTranslation();
  const f = useFormat();
  const { data: quests } = useQuests();
  const started = (quests?.items || []).filter((q) => q.progress?.status);
  const details = useQueries({ queries: started.map((q) => ({ queryKey: qk.quest(q.id), queryFn: () => api.get(`/quests/${q.id}`) })) });
  const ids = useMemo(() => new Set(flowers.map((x) => x.checkpointId)), [flowers]);
  const quest = details.map((d) => d.data).find((d) => d?.checkpoints?.some((c) => ids.has(c.id)));
  const missing = quest ? Math.max(0, quest.checkpoints.length - quest.checkpoints.filter((c) => ids.has(c.id)).length) : 0;
  const total = flowers.length + missing;
  return (
    <section aria-labelledby="flowers-title" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <h2 id="flowers-title" className="text-title3">{t('live.flowers.title')}</h2>
        <span className="tnum text-footnote text-label-secondary">{quest ? `${flowers.length} / ${total}` : flowers.length}</span>
      </div>
      <div className="card grid grid-cols-3 gap-x-2 gap-y-4 p-4">
        {flowers.map((x) => (
          <figure key={x.checkpointId} className="flex flex-col items-center gap-1.5 text-center">
            <span className="block h-[72px] w-[72px] overflow-hidden rounded-full bg-module-festival-bg"><Img src={x.imageUrl} sizes="72px" className="h-full w-full object-cover" /></span>
            <figcaption className="line-clamp-2 text-caption1 font-medium">{x.name}</figcaption>
            <span className="text-caption2 text-label-tertiary">{f.date(x.collectedAt, { short: true })}</span>
          </figure>
        ))}
        {Array.from({ length: Math.min(missing, 12) }, (_, i) => (
          <div key={`m${i}`} className="flex flex-col items-center gap-1.5 text-center">
            <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-fill-tertiary text-label-tertiary"><Flower size={36} weight="fill" aria-hidden /></span>
            <span className="text-caption1 text-label-tertiary">{t('live.flowers.missing')}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** G-24 · Muhr detail sheet. */
function StampSheet({ stamp, onClose }) {
  const { t } = useTranslation();
  const f = useFormat();
  const quests = useQuests();
  if (!stamp) return null;
  const href = stampHref(stamp);
  const quest = stamp.questId ? quests.data?.items?.find((q) => q.id === stamp.questId) : null;
  const share = async () => {
    const data = { title: stamp.title || t('tabs.passport'), text: t('passport.shareText', { title: stamp.title }), url: href ? `${window.location.origin}${href}` : window.location.origin };
    try {
      if (navigator.share) await navigator.share(data);
      else await navigator.clipboard?.writeText(data.url);
    } catch { /* cancelled */ }
  };
  return (
    <Sheet
      open
      onClose={onClose}
      footer={(
        <div className="grid grid-cols-2 gap-2">
          {href ? <Button variant="tinted" size="l" icon={MapPin} to={href} onClick={onClose}>{t('passport.seePlace')}</Button> : <span />}
          <Button variant="gray" size="l" icon={ShareNetwork} onClick={share}>{t('common.share')}</Button>
        </div>
      )}
    >
      <div className="flex flex-col items-center gap-3 pb-2 text-center">
        <StampSeal collection={stamp.collection} stamp={stamp} size={140} />
        <h2 className="text-title2">{stamp.title || t(`passport.collectionNames.${stamp.collection}`)}</h2>
        <p className="tnum text-subhead text-label-secondary">{f.date(stamp.earnedAt, { year: true })} · {f.time(stamp.earnedAt)}</p>
        {quest && <span className="rounded-full bg-module-quest-bg px-3 py-1 text-footnote font-medium text-module-quest">{t('passport.fromQuest', { title: quest.title })}</span>}
        <p className="inline-flex items-center gap-1.5 text-caption1 text-label-secondary"><ShieldCheck size={14} aria-hidden />{t('passport.qrVerified')}</p>
      </div>
    </Sheet>
  );
}

function NextVisitCard({ next }) {
  const { t } = useTranslation();
  const f = useFormat();
  const item = next.item;
  const date = item.startAt ? f.dateRange(item.startAt, item.endAt) : null;
  return (
    <Link to={hrefOf(item)} className="card pressable flex flex-col gap-1.5 p-4">
      <p className="inline-flex items-center gap-1.5 text-caption1 font-semibold uppercase text-module-festival"><CalendarBlank size={14} aria-hidden />{t('passport.nextVisitCaption')}</p>
      <p className="text-headline">{item.title}{date ? ` — ${date}` : ''}</p>
      <p className="text-footnote text-label-secondary">{t(`passport.nextVisitBody.${next.reason}`, { defaultValue: '' })}</p>
      <span className="mt-1 inline-flex items-center gap-1 text-footnote font-semibold text-tint-text">{t('common.more')}<CaretRight size={12} aria-hidden /></span>
    </Link>
  );
}

/** G-23 · Pasport — card, tabs (Muhrlar · Tarix · Mukofotlar), collections, next visit. */
export default function PassportPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = usePassport();
  const { data: me } = useMe();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'stamps';
  const setTab = (v) => setParams(v === 'stamps' ? {} : { tab: v }, { replace: true });
  const [save, setSave] = useState(false);
  const [about, setAbout] = useState(false);
  const [open, setOpen] = useState(null);

  const collections = data?.collections || [];
  const anonymous = me?.isAnonymous ?? data?.owner?.isAnonymous;

  return (
    <div>
      <LargeTitle title={t('tabs.passport')} actions={<IconButton icon={Info} label={t('passport.aboutTitle')} onClick={() => setAbout(true)} />} />
      <div className="px-screen flex flex-col gap-5">
        {isLoading && !data ? (
          <Skeleton className="h-44 w-full" rounded="rounded-xl" />
        ) : isError && !data ? <ErrorCard error={error} onRetry={refetch} /> : data && (
          <>
            <section
              aria-label={t('passport.card')}
              className="relative overflow-hidden rounded-xl p-5 text-white shadow-e2"
              style={{ background: 'linear-gradient(135deg, #0e7c84 0%, #0a5c63 100%)' }}
            >
              <span aria-hidden className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: 'linear-gradient(45deg, #fff 1px, transparent 1px), linear-gradient(-45deg, #fff 1px, transparent 1px)', backgroundSize: '22px 22px' }} />
              <div className="relative flex items-start justify-between">
                <div>
                  <p className="text-caption2 font-semibold uppercase tracking-wider opacity-80">{t('passport.cardKicker')}</p>
                  <p className="text-subhead font-semibold">Namangan 365</p>
                </div>
                <Link to="/passport?tab=history" onClick={(e) => { e.preventDefault(); setTab('history'); }} className="text-right">
                  <span className="tnum block text-[44px] font-bold leading-none">{data.balance}</span>
                  <span className="text-caption1 opacity-85">{t('passport.points')}</span>
                </Link>
              </div>
              <div className="relative mt-8 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-caption2 font-semibold uppercase tracking-wider opacity-80">{t('passport.owner')}</p>
                  <p className="truncate text-headline">{data.owner?.displayName || t('passport.guest')}</p>
                  <p className="tnum font-mono text-caption1 opacity-80">ID · {passportNo(data.owner?.userId)}</p>
                </div>
                {anonymous && (
                  <button type="button" onClick={() => setSave(true)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white/20 px-3 text-footnote font-semibold backdrop-blur">
                    <CloudArrowUp size={16} aria-hidden />{t('account.save')}
                  </button>
                )}
              </div>
            </section>

            <Segmented
              className="w-full"
              size="s"
              label={t('tabs.passport')}
              value={tab}
              onChange={setTab}
              options={TABS.map((k) => ({ value: k, label: t(`passport.tabs.${k}`) }))}
            />

            {tab === 'stamps' && (
              <>
                {data.stampsCount === 0 && <p className="text-footnote text-label-secondary">{t('passport.emptyBody')}</p>}
                {data.flowers?.length > 0 && <Flowers flowers={data.flowers} />}
                {collections.map((c) => <Collection key={c.key} c={c} onOpen={setOpen} />)}
                {data.nextVisit?.item && <NextVisitCard next={data.nextVisit} />}
              </>
            )}
            {tab === 'history' && <Ledger />}
            {tab === 'rewards' && features.rewards && <Rewards />}
          </>
        )}
      </div>
      {open && <StampSheet stamp={open} onClose={() => setOpen(null)} />}
      <Sheet open={about} onClose={() => setAbout(false)} title={t('passport.aboutTitle')}>
        <ul className="flex flex-col gap-3 text-subhead">
          {['scan', 'points', 'rewards', 'save'].map((k) => <li key={k} className="flex gap-2"><Seal size={18} className="mt-0.5 shrink-0 text-module-passport" aria-hidden />{t(`passport.about.${k}`)}</li>)}
        </ul>
      </Sheet>
      <SavePassportSheet open={save} onClose={() => setSave(false)} />
    </div>
  );
}
