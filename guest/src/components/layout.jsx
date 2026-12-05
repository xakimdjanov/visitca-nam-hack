import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Compass, QrCode, CaretLeft, ShareNetwork, WifiSlash, ArrowsClockwise,
  CheckCircle, WarningCircle, ClockCountdown,
} from '@phosphor-icons/react';
import { Button, EmptyState, IconButton, ProgressRing, Skeleton } from '../ui';
import { cn } from '../lib/cn';
import { TabHouse, TabMap, TabQuest, TabPassport, TabProfile } from './tabIcons';
import { useOnline } from '../lib/useOnline';
import { useActiveQuest, useQuest } from '../lib/queries';
import { onQueueChange, queueSize } from '../lib/offlineQueue';
import { errorText } from '../lib/errors';
import { ApiError } from '../lib/api';
import { useSeoDefaults } from '../lib/seo';

// Figma Nav/TabBar: Asosiy · Xarita · Quest · Pasport · Profil (Phosphor icons, regular weight)
const TABS = [
  { to: '/', icon: TabHouse, key: 'home', end: true },
  { to: '/map', icon: TabMap, key: 'map' },
  { to: '/quests', icon: TabQuest, key: 'quest' },
  { to: '/passport', icon: TabPassport, key: 'passport' },
  { to: '/profile', icon: TabProfile, key: 'profile' },
];

/** Nav/TabBar — floating glass capsule, 5 tabs; the selected tab sits on a tinted pill. */
export function TabBar() {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('tabs.label')} className="glass flex h-[62px] items-stretch justify-around rounded-full px-1.5">
      {TABS.map(({ to, icon: Icon, key, end }) => (
        <NavLink
          key={key}
          to={to}
          end={end}
          className={({ isActive }) => cn(
            'pressable relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-caption2 font-medium',
            isActive ? 'text-tint-text' : 'text-label-primary',
          )}
        >
          {({ isActive }) => (
            <>
              {isActive && <span aria-hidden className="absolute inset-y-1.5 inset-x-0.5 rounded-full bg-tint-bg motion-safe:animate-pill-in" />}
              <Icon size={24} weight={isActive ? 'fill' : 'regular'} className={cn('relative', isActive && 'motion-safe:animate-pop')} />
              <span className="relative max-w-full truncate px-0.5">{t(`tabs.${key}`)}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

/** Nav/JourneyBar — active quest progress above the tab bar, always one tap from scanning. */
export function JourneyBar() {
  const { t } = useTranslation();
  const active = useActiveQuest();
  const { data: quest } = useQuest(active?.id);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    queueSize().then(setPending);
    return onQueueChange(setPending);
  }, []);

  if (!active && !pending) return null;
  const p = active?.progress;
  const next = quest?.nextCheckpoint?.location?.title;
  return (
    <div className="glass flex h-[52px] items-center gap-2.5 rounded-full pl-3 pr-1.5">
      {active ? (
        <Link to={`/quests/${active.id}`} className="flex min-w-0 flex-1 items-center gap-2.5">
          <ProgressRing value={p.done} total={p.total} size={28} label={t('quest.progressLabel', { done: p.done, total: p.total })} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-subhead font-semibold">{active.title} · {p.done}/{p.total}</span>
            <span className="block truncate text-caption1 text-label-secondary">
              {pending ? t('journey.pending', { count: pending }) : next ? t('journey.next', { title: next }) : t('journey.continue')}
            </span>
          </span>
        </Link>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-2 text-subhead">
          <ClockCountdown size={22} className="text-status-warning" aria-hidden />
          <span className="truncate">{t('journey.pending', { count: pending })}</span>
        </span>
      )}
      <Button variant="tinted" size="s" icon={QrCode} to="/scan" className="shrink-0">{t('journey.scan')}</Button>
    </div>
  );
}

/** Banner/Offline — Offline | Syncing | Synced (G-35). */
export function OfflineBanner() {
  const { t } = useTranslation();
  const online = useOnline();
  const [justBack, setJustBack] = useState(false);
  const [wasOffline, setWasOffline] = useState(!online);

  useEffect(() => {
    if (!online) setWasOffline(true);
    else if (wasOffline) {
      setJustBack(true);
      setWasOffline(false);
      const id = setTimeout(() => setJustBack(false), 3000);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [online, wasOffline]);

  if (online && !justBack) return null;
  return (
    <div role="status" className={cn('sticky top-0 z-30 flex items-center gap-2 px-4 py-2 text-footnote font-medium', online ? 'bg-status-success-bg text-status-success' : 'bg-status-warning-bg text-status-warning')} style={{ paddingTop: 'calc(env(safe-area-inset-top) + 8px)' }}>
      {online ? <CheckCircle size={16} weight="fill" aria-hidden /> : <WifiSlash size={16} weight="bold" aria-hidden />}
      {online ? t('offline.back') : t('offline.banner')}
    </div>
  );
}

const HIDE_CHROME = [/^\/scan/, /^\/onboarding/, /^\/c\//, /^\/quests\/[^/]+\/done/, /^\/places\/[^/]+$/, /^\/festivals\/[^/]+\/map$/]; // G-10 has its own action bar

/** Shell: page + floating Journey bar + tab bar (content never sits under them). */
export function AppLayout() {
  const { pathname } = useLocation();
  useSeoDefaults();
  const hide = HIDE_CHROME.some((re) => re.test(pathname));
  const chrome = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  // full-screen tabs (map) keep their bottom UI above the floating bars: --chrome-h = journey + tab bar height
  useEffect(() => {
    const el = chrome.current;
    const root = document.documentElement;
    if (!el) { root.style.setProperty('--chrome-h', '0px'); return undefined; }
    const ro = new ResizeObserver(() => root.style.setProperty('--chrome-h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, [hide]);
  return (
    <>
      <OfflineBanner />
      <main id="main" className={hide ? '' : 'page-pad'}>
        <div key={pathname} className="motion-safe:animate-page-in">
          <Outlet />
        </div>
      </main>
      {!hide && (
        <div ref={chrome} className="fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-[430px] flex-col gap-2 px-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 8px)' }}>
          <JourneyBar />
          <TabBar />
        </div>
      )}
    </>
  );
}

/** Nav/Bar Large: big title + subtitle + up to 2 trailing actions. */
export function LargeTitle({ title, subtitle, actions, className }) {
  return (
    <header className={cn('px-screen safe-top flex items-end gap-3 pb-3 pt-4', className)}>
      <div className="min-w-0 flex-1 pt-6">
        <h1 className="text-large-title text-label-primary">{title}</h1>
        {subtitle && <p className="mt-0.5 text-subhead text-label-secondary">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2 pb-1">{actions}</div>}
    </header>
  );
}

/** Inline nav bar with back button (detail screens without hero). */
export function InlineBar({ title, right, fallback = '/' }) {
  const { t } = useTranslation();
  const back = useBack(fallback);
  return (
    <header className="px-screen safe-top sticky top-0 z-20 flex h-[60px] items-center gap-2 bg-[color-mix(in_srgb,var(--bg-secondary)_90%,transparent)] backdrop-blur">
      <IconButton icon={CaretLeft} label={t('common.back')} onClick={back} variant="gray" className="-ml-1" />
      <h1 className="min-w-0 flex-1 truncate text-center text-headline">{title}</h1>
      <div className="flex w-11 justify-end">{right}</div>
    </header>
  );
}

/** Glass buttons over a hero image: back · share · (extra). */
export function HeroBar({ title, fallback = '/', extra }) {
  const { t } = useTranslation();
  const back = useBack(fallback);
  const share = async () => {
    const data = { title, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else await navigator.clipboard?.writeText(data.url);
    } catch {
      /* user cancelled */
    }
  };
  return (
    <div className="safe-top absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 pt-3">
      <IconButton icon={CaretLeft} label={t('common.back')} onClick={back} variant="clear" />
      <div className="flex gap-2">
        {extra}
        <IconButton icon={ShareNetwork} label={t('common.share')} onClick={share} variant="clear" />
      </div>
    </div>
  );
}

export function useBack(fallback = '/') {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (location.key !== 'default' && window.history.length > 1) navigate(-1);
    else navigate(fallback, { replace: true });
  };
}

/** Inline error card + retry (never takes the whole screen). 503 / offline / 404 variants. */
export function ErrorCard({ error, onRetry, className }) {
  const { t } = useTranslation();
  const offline = error instanceof ApiError && error.code === 'NETWORK_ERROR';
  return (
    <div role="alert" className={cn('card flex flex-col items-center gap-3 p-5 text-center', className)}>
      {offline ? <WifiSlash size={32} className="text-status-warning" aria-hidden /> : <WarningCircle size={32} className="text-status-danger" aria-hidden />}
      <p className="text-subhead text-label-primary">{errorText(error, t)}</p>
      {onRetry && <Button variant="gray" size="s" icon={ArrowsClockwise} onClick={onRetry}>{t('common.retry')}</Button>}
    </div>
  );
}

/** Full-page state for detail routes: 404 -> G-35, other -> inline error. */
export function PageError({ error, onRetry }) {
  const { t } = useTranslation();
  if (error instanceof ApiError && error.status === 404) {
    return (
      <EmptyState
        className="pt-24"
        icon={Compass}
        title={t('errors.notFoundTitle')}
        body={t('errors.notFound')}
        action={<><Button to="/">{t('errors.home')}</Button><Button variant="plain" to="/explore">{t('errors.search')}</Button></>}
      />
    );
  }
  return <div className="px-screen pt-24"><ErrorCard error={error} onRetry={onRetry} /></div>;
}

export function ListSkeleton({ rows = 4 }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card flex gap-3 p-3">
          <Skeleton className="h-[76px] w-[76px]" />
          <div className="flex flex-1 flex-col gap-2 py-1">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div aria-busy="true">
      <Skeleton className="aspect-[4/3] w-full" rounded="rounded-none" />
      <div className="px-screen flex flex-col gap-3 pt-5">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-[52px] w-full" rounded="rounded-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  );
}

/** Loading appears only after 300ms so fast responses don't flicker (design.md §8.1). */
export function Delayed({ children, ms = 300 }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setShow(true), ms);
    return () => clearTimeout(id);
  }, [ms]);
  return show ? children : null;
}
