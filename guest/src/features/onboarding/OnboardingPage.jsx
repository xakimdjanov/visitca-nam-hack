import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CaretDown, Check } from '@phosphor-icons/react';
import { Button } from '../../ui';
import { cn } from '../../lib/cn';
import { api, createSession, tokenStore } from '../../lib/api';
import { KEYS, read, write } from '../../lib/storage';
import { LOCALES, LOCALE_NAMES, changeLocale } from '../../i18n';
import { LanguageSheet } from '../../components/sheets/LanguageSheet';
import { PersonalizeSheet } from '../../components/sheets/PersonalizeSheet';
import { SavePassportSheet } from '../../components/sheets/SavePassportSheet';

const SLIDES = [
  { key: 'festival', image: 'festival' },
  { key: 'qr', image: 'qr' },
  { key: 'yearRound', image: 'nature' },
];

function OnboardingImage({ name, className }) {
  return (
    <img
      src={`/images/onboarding/${name}-480.webp`}
      srcSet={`/images/onboarding/${name}-480.webp 480w, /images/onboarding/${name}-960.webp 800w`}
      sizes="(max-width: 430px) 100vw, 430px"
      alt=""
      className={cn('h-full w-full object-cover', className)}
      decoding="async"
    />
  );
}

/**
 * S0 · Onboarding: OB-01 language -> OB-02…04 slides -> G-02 personalization -> G-01.
 * No permissions are requested here (G-34 asks when needed).
 */
export default function OnboardingPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = useState(read(KEYS.locale) ? 1 : 0); // 0 = OB-01
  const [langSheet, setLangSheet] = useState(false);
  const [personalize, setPersonalize] = useState(false);
  const [google, setGoogle] = useState(false);
  const touchX = useRef(null);

  const finish = (to = '/') => {
    write(KEYS.onboardingDone, 'true');
    navigate(to, { replace: true });
  };

  const confirmLanguage = async () => {
    const locale = i18n.language;
    await changeLocale(locale, { persistRemote: false });
    // first session carries the locale; an existing one is updated
    if (!tokenStore.get()) createSession(locale).catch(() => {});
    else api.patch('/me', { locale }).catch(() => {});
    setStep(1);
  };

  if (step === 0) {
    return (
      <div className="relative flex min-h-dvh flex-col bg-bg-primary">
        <div className="relative h-[46dvh] min-h-[260px] overflow-hidden">
          <OnboardingImage name="welcome" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-bg-primary" />
          <span className="glass safe-top absolute left-4 top-4 mt-3 rounded-full px-3 py-1.5 text-caption1 font-semibold">VISITCA · Namangan 365</span>
        </div>
        <div className="px-screen flex flex-1 flex-col pb-8 pt-2">
          <h1 className="text-large-title">{t('onboarding.welcome')}</h1>
          <p className="mt-1 text-subhead text-label-secondary">Tilni tanlang · Выберите язык · Choose language</p>
          <div role="radiogroup" aria-label={t('onboarding.chooseLanguage')} className="mt-5 overflow-hidden rounded-md bg-bg-secondary">
            {LOCALES.map((l) => {
              const selected = i18n.language === l;
              return (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  lang={l}
                  onClick={() => changeLocale(l, { persistRemote: false })}
                  className={cn('flex min-h-[52px] w-full items-center justify-between px-4 text-body', l !== 'uz' && 'border-t border-separator', selected && 'font-semibold')}
                >
                  {LOCALE_NAMES[l]}
                  {selected && <Check size={20} weight="bold" className="text-tint-text" aria-hidden />}
                </button>
              );
            })}
          </div>
          <div className="mt-auto pt-8">
            <Button block size="l" onClick={confirmLanguage}>{t('common.continue')}</Button>
          </div>
        </div>
      </div>
    );
  }

  const index = step - 1;
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;
  const next = () => (last ? setPersonalize(true) : setStep(step + 1));
  const prev = () => index > 0 && setStep(step - 1);

  return (
    <div
      className="relative flex min-h-dvh flex-col bg-bg-primary"
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (dx < -50) next();
        if (dx > 50) prev();
        touchX.current = null;
      }}
    >
      <div className="relative h-[54dvh] min-h-[300px] overflow-hidden">
        <div key={slide.key} className="h-full animate-fade-in"><OnboardingImage name={slide.image} /></div>
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-bg-primary" />
        <div className="safe-top absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-3">
          <button type="button" onClick={() => setLangSheet(true)} className="glass inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-footnote font-semibold uppercase">
            {i18n.language} <CaretDown size={14} weight="bold" aria-hidden />
          </button>
          {!last && <button type="button" onClick={() => setPersonalize(true)} className="glass min-h-11 rounded-full px-4 text-footnote font-semibold">{t('onboarding.skip')}</button>}
        </div>
      </div>
      <div className="px-screen flex flex-1 flex-col pb-8">
        <div aria-live="polite">
          <h1 className="line-clamp-2 text-title1">{t(`onboarding.slides.${slide.key}.title`)}</h1>
          <p className="mt-2 line-clamp-3 text-body text-label-secondary">{t(`onboarding.slides.${slide.key}.body`)}</p>
        </div>
        <div className="mt-5 flex gap-1.5" aria-label={t('onboarding.progress', { n: index + 1, total: SLIDES.length })}>
          {SLIDES.map((s, i) => <span key={s.key} className={cn('h-2 rounded-full transition-all', i === index ? 'w-6 bg-tint-fill' : 'w-2 bg-fill-primary')} />)}
        </div>
        <div className="mt-auto flex flex-col gap-2 pt-8">
          <Button block size="l" onClick={next}>{last ? t('onboarding.start') : t('onboarding.next')}</Button>
          {last && <Button block variant="plain" onClick={() => setGoogle(true)}>{t('onboarding.haveAccount')}</Button>}
          {last && <p className="text-center text-caption1 text-label-secondary">{t('onboarding.terms')}</p>}
        </div>
      </div>
      <LanguageSheet open={langSheet} onClose={() => setLangSheet(false)} />
      <PersonalizeSheet open={personalize} onClose={() => { setPersonalize(false); finish('/'); }} />
      <SavePassportSheet open={google} onClose={() => { setGoogle(false); finish('/'); }} />
    </div>
  );
}
