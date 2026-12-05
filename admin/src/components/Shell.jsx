import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  MagnifyingGlass, SignOut, UserCircle, Translate, CaretRight, CaretDown, Check, Stamp,
} from '@phosphor-icons/react';
import { cn } from '../lib/cn';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTr } from '../lib/format';
import { LOCALES, LOCALE_NAMES, changeLocale } from '../i18n';
import { Dialog } from '../ui';
import { NAV, visibleNav } from './nav';

function useApplicationsBadge(enabled) {
  return useQuery({
    queryKey: ['applications', 'badge'],
    queryFn: () => api.get('/admin/applications', { status: 'submitted', limit: 1 }).then((r) => r.total),
    enabled,
    refetchInterval: 60_000,
  });
}

/** "new" count for inquiries / feedback tickets (counts.byStatus.new). */
function useNewCount(path, enabled) {
  return useQuery({
    queryKey: [path.split('/').pop(), 'badge'],
    queryFn: () => api.get(path, { status: 'new', limit: 1 }).then((r) => r.counts?.byStatus?.new ?? r.total),
    enabled,
    refetchInterval: 60_000,
  });
}

/** ⌘K — jump to a section (no global search endpoint: sections + content lists with ?q). */
function CommandPalette({ open, onClose, items }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  useEffect(() => { if (open) { setQ(''); setActive(0); } }, [open]);
  const contentKeys = ['locations', 'festivals', 'quests', 'experiences', 'nature'];
  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    const sections = items.filter((i) => !term || t(`nav.${i.key}`).toLowerCase().includes(term)).map((i) => ({ label: t(`nav.${i.key}`), to: i.to, icon: i.icon }));
    const searches = term ? items.filter((i) => contentKeys.includes(i.key)).map((i) => ({ label: t('shell.searchIn', { q: q.trim(), section: t(`nav.${i.key}`) }), to: `${i.to}?q=${encodeURIComponent(q.trim())}`, icon: MagnifyingGlass })) : [];
    return [...sections, ...searches];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, items, t]);
  const go = (r) => { onClose(); navigate(r.to); };
  return (
    <Dialog open={open} onClose={onClose} title={t('shell.search')}>
      <input
        ref={inputRef}
        data-autofocus
        className="field-input mb-3"
        placeholder={t('shell.searchPlaceholder')}
        value={q}
        onChange={(e) => { setQ(e.target.value); setActive(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === 'Enter' && results[active]) go(results[active]);
        }}
        aria-label={t('shell.search')}
      />
      <ul role="listbox" aria-label={t('shell.search')} className="flex flex-col gap-0.5">
        {results.map((r, i) => (
          <li key={r.to} role="option" aria-selected={i === active}>
            <button type="button" onClick={() => go(r)} onMouseEnter={() => setActive(i)} className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-subhead', i === active && 'bg-tint-bg text-tint-text')}>
              <r.icon size={18} aria-hidden />{r.label}
            </button>
          </li>
        ))}
        {!results.length && <li className="px-3 py-2 text-subhead text-label-secondary">{t('table.empty')}</li>}
      </ul>
    </Dialog>
  );
}

/** Breadcrumbs (Figma: "Kontent › Lokatsiyalar", deeper: "Lokatsiyalar › Tahrirlash"). */
function Breadcrumbs() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean);
  const idx = NAV.findIndex((n) => n.to === `/${parts[0] || ''}`);
  const nav = NAV[idx];
  const group = idx >= 0 ? [...NAV.slice(0, idx)].reverse().find((n) => n.group)?.group : null;
  const pageLabel = nav ? t(`nav.${nav.key}`) : t(`crumb.${parts[0]}`, { defaultValue: parts[0] });
  const crumbs = parts.length <= 1
    ? [group && { label: t(`nav.group.${group}`) }, { label: pageLabel }].filter(Boolean)
    : [{ label: pageLabel, to: `/${parts[0]}` }, ...parts.slice(1).map((p, i) => ({
      label: p === 'new' ? t('common.new') : /^[0-9a-f-]{36}$/.test(p) ? t('common.edit') : t(`crumb.${p}`, { defaultValue: p }),
      to: `/${parts.slice(0, i + 2).join('/')}`,
    }))];
  return (
    <nav aria-label={t('shell.breadcrumbs')} className="flex min-w-0 items-center gap-2 text-footnote">
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1;
        return (
          <span key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-2">
            {i > 0 && <CaretRight size={12} className="text-label-tertiary" aria-hidden />}
            {last ? <span aria-current="page" className="truncate text-label-primary">{c.label}</span>
              : c.to ? <Link to={c.to} className="truncate text-label-secondary hover:text-label-primary">{c.label}</Link>
                : <span className="truncate text-label-secondary">{c.label}</span>}
          </span>
        );
      })}
    </nav>
  );
}

/** Pending review count across content the user may publish (sidebar badge, Figma red pill). */
function useModerationBadge(can) {
  const resources = ['locations', 'festivals', 'quests', 'experiences', 'nature'].filter((r) => can(`${r}:publish`));
  const results = useQueries({
    queries: resources.map((r) => ({
      queryKey: ['moderation', 'badge', r],
      queryFn: () => api.get(`/admin/${r}`, { status: 'review', limit: 1 }).then((x) => x.total || 0),
      refetchInterval: 60_000,
    })),
  });
  return results.reduce((sum, q) => sum + (q.data || 0), 0);
}

/** Account card (sidebar bottom): profile, language, sign out. */
function AccountMenu() {
  const { t, i18n } = useTranslation();
  const tr = useTr();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const role = user?.roles?.[0];
  return (
    <div ref={ref} className="relative p-3">
      {open && (
        <div role="menu" aria-label={t('shell.account')} className="absolute bottom-full left-3 right-3 mb-1 overflow-hidden rounded-sm border border-stroke bg-bg-primary py-1 shadow-e2 animate-fade-in">
          <Link role="menuitem" to="/profile" onClick={() => setOpen(false)} className="flex min-h-9 items-center gap-3 px-3 text-subhead hover:bg-fill-tertiary">
            <UserCircle size={18} className="text-label-secondary" aria-hidden />{t('nav.profile')}
          </Link>
          <div className="my-1 border-t border-stroke" />
          <p className="flex items-center gap-2 px-3 pb-1 pt-1.5 text-caption1 text-label-secondary"><Translate size={14} aria-hidden />{t('shell.language')}</p>
          {LOCALES.map((l) => (
            <button key={l} type="button" role="menuitemradio" aria-checked={i18n.language === l} onClick={() => changeLocale(l)} className="flex min-h-9 w-full items-center gap-3 px-3 text-left text-subhead hover:bg-fill-tertiary">
              <span className="w-[18px]">{i18n.language === l && <Check size={16} weight="bold" className="text-tint-text" aria-hidden />}</span>
              {LOCALE_NAMES[l]}
            </button>
          ))}
          <div className="my-1 border-t border-stroke" />
          <button type="button" role="menuitem" onClick={() => { signOut(); navigate('/login', { replace: true }); }} className="flex min-h-9 w-full items-center gap-3 px-3 text-left text-subhead text-status-danger hover:bg-fill-tertiary">
            <SignOut size={18} aria-hidden />{t('auth.signOut')}
          </button>
        </div>
      )}
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 rounded-sm border border-stroke bg-bg-primary px-3 py-2.5 text-left transition hover:bg-fill-tertiary">
        <UserCircle size={32} className="shrink-0 text-tint-text" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-subhead font-semibold">{user?.fullName || user?.email}</span>
          <span className="block truncate text-caption1 text-label-secondary">
            {role ? t(`role.${role.role}`) : ''}{role?.scopeName ? ` · ${tr(role.scopeName)}` : ''}
          </span>
        </span>
        <CaretDown size={14} className={cn('shrink-0 text-label-secondary transition', open && 'rotate-180')} aria-hidden />
      </button>
    </div>
  );
}

/** Console shell (Figma 02): sidebar 264 on bg/secondary, white top bar 56, content padding 32. */
export function Shell() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const items = visibleNav(can);
  const appsBadge = useApplicationsBadge(can('applications:read'));
  const modBadge = useModerationBadge(can);
  const inqBadge = useNewCount('/admin/inquiries', can('inquiries:read'));
  const fbBadge = useNewCount('/admin/feedback', can('feedback:read'));
  const [palette, setPalette] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const badgeOf = (item) => ({ applications: appsBadge.data, moderation: modBadge, inquiries: inqBadge.data, complaints: fbBadge.data })[item.badge] || 0;
  return (
    <div className="flex min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[95] focus:rounded-md focus:bg-bg-primary focus:px-4 focus:py-2">{t('shell.skip')}</a>
      <aside className="sticky top-0 flex h-screen w-[264px] shrink-0 flex-col border-r border-stroke bg-bg-secondary" aria-label={t('shell.sidebar')}>
        <Link to="/" className="flex items-center gap-2.5 px-5 pb-3 pt-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-tint-fill text-on-tint"><Stamp size={20} aria-hidden /></span>
          <span className="min-w-0">
            <span className="block text-subhead font-semibold leading-tight">Namangan 365</span>
            <span className="block text-caption1 text-label-secondary">{t('shell.console')}</span>
          </span>
        </Link>
        <nav className="flex-1 overflow-y-auto px-3 pb-3" aria-label={t('shell.menu')}>
          <ul className="flex flex-col gap-0.5">
            {items.map((item) => (item.group ? (
              <li key={item.group} className="px-2.5 pb-1 pt-3 text-caption1 font-medium uppercase tracking-[0.04em] text-label-secondary">{t(`nav.group.${item.group}`)}</li>
            ) : (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => cn('flex min-h-9 items-center gap-2.5 rounded-sm px-2.5 text-subhead transition', isActive ? 'bg-tint-bg font-semibold text-tint-text' : 'text-label-primary hover:bg-fill-tertiary')}
                >
                  {({ isActive }) => (
                    <>
                      <item.icon size={18} className={isActive ? 'text-tint-text' : 'text-label-secondary'} aria-hidden />
                      <span className="flex-1 truncate">{t(`nav.${item.key}`)}</span>
                      {badgeOf(item) > 0 && (
                        <span className={cn('tnum flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-caption2 font-semibold', item.badge === 'moderation' ? 'bg-status-danger text-white' : 'bg-fill-secondary text-label-secondary')} aria-label={t('nav.newCount', { count: badgeOf(item) })}>{badgeOf(item)}</span>
                      )}
                    </>
                  )}
                </NavLink>
              </li>
            )))}
          </ul>
        </nav>
        <AccountMenu />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b border-stroke bg-white/95 px-6 backdrop-blur">
          <div className="min-w-0 flex-1"><Breadcrumbs /></div>
          <button type="button" onClick={() => setPalette(true)} className="flex h-9 w-80 items-center gap-2 rounded-sm bg-fill-tertiary px-3 text-footnote text-label-secondary hover:bg-fill-secondary">
            <MagnifyingGlass size={16} aria-hidden /><span className="flex-1 truncate text-left">{t('shell.search')}</span>
            <kbd className="rounded-[6px] border border-stroke bg-bg-primary px-1.5 font-sans text-caption2">⌘K</kbd>
          </button>
          <Link to="/profile" aria-label={t('nav.profile')} title={t('nav.profile')} className="flex h-9 w-9 items-center justify-center rounded-full text-tint-text hover:bg-fill-tertiary">
            <UserCircle size={28} aria-hidden />
          </Link>
        </header>
        <main id="main" className="w-full max-w-[1600px] flex-1 px-8 py-8">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} items={items.filter((i) => !i.group)} />
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-4">
      <div className="min-w-0 flex-1">
        <h1 className="text-title1">{title}</h1>
        {subtitle && <p className="mt-1 text-subhead text-label-secondary">{subtitle}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
