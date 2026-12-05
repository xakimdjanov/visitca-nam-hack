import { useTranslation } from 'react-i18next';
import { Translate, Check, Compass } from '@phosphor-icons/react';
import { LOCALES, LOCALE_NAMES, changeLocale } from '../i18n';
import { cn } from '../lib/cn';

function LanguageSelect({ className }) {
  const { t, i18n } = useTranslation();
  return (
    <label className={cn('flex items-center gap-1.5 text-footnote text-label-secondary', className)}>
      <Translate size={16} aria-hidden />
      <span className="sr-only">{t('shell.language')}</span>
      <select value={i18n.language} onChange={(e) => changeLocale(e.target.value)} className="bg-transparent font-semibold text-label-primary focus:outline-none">
        {LOCALES.map((l) => <option key={l} value={l}>{LOCALE_NAMES[l]}</option>)}
      </select>
    </label>
  );
}

/** C-00 — centered card on bg/secondary with a soft tint glow (login, forgot, verify). */
export function CardLayout({ children }) {
  const { t } = useTranslation();
  return (
    <div className="relative flex min-h-screen flex-col items-center overflow-hidden bg-bg-secondary px-4">
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[1000px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(10,110,120,0.16),transparent)] blur-2xl" />
      <LanguageSelect className="absolute right-6 top-5" />
      <main className="relative flex w-full flex-1 items-center justify-center py-16">
        <div className="w-full max-w-[440px] rounded-xl border border-stroke bg-bg-primary px-10 pb-9 pt-11 shadow-[0_24px_64px_rgba(0,0,0,0.08)]">
          <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-md bg-tint-fill text-on-tint"><Compass size={28} weight="fill" aria-hidden /></span>
          {children}
        </div>
      </main>
      <footer className="relative pb-10 text-center text-caption1 text-label-secondary">{t('app.name')} · v1.0 · {t('auth.footer')}</footer>
    </div>
  );
}

/** R-01…R-06 — hero photo on the left (Figma C6), form on the right. */
export function PublicLayout({ children, aside, header }) {
  const { t } = useTranslation();
  const bullets = t('public.heroBullets', { returnObjects: true });
  return (
    <div className="flex min-h-screen bg-bg-primary">
      <aside className="relative hidden w-[36%] max-w-[620px] shrink-0 overflow-hidden lg:block">
        <img src="/images/apply-hero.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          {aside || (
            <>
              <p className="text-caption1 text-white/85">{t('public.heroKicker')}</p>
              <p className="mt-3 max-w-md text-[2rem] font-bold leading-10 tracking-[-0.02em]">{t('public.heroTitle')}</p>
              <ul className="mt-5 flex flex-col gap-3">
                {Array.isArray(bullets) && bullets.map((b) => (
                  <li key={b} className="flex items-center gap-3 text-subhead text-white/90">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-tint-fill"><Check size={14} weight="bold" aria-hidden /></span>{b}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 px-6 pt-6 lg:px-12">
          {header || (
            <div className="flex items-center gap-2.5 lg:invisible">
              <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-tint-fill text-on-tint"><Compass size={20} weight="fill" aria-hidden /></span>
              <span className="text-headline">{t('app.name')}</span>
            </div>
          )}
          <LanguageSelect />
        </header>
        <main className="flex flex-1 justify-center px-6 pb-12 pt-6 lg:px-12">
          <div className="w-full max-w-[560px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
