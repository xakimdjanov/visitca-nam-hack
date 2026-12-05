import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Translate, Moon, Sparkle, ChatCircleText, SignOut, GoogleLogo, ShieldCheck, Info, UserCircle, Heart, PaperPlaneTilt, CaretRight, Lifebuoy, CalendarCheck, AddressBook } from '@phosphor-icons/react';
import { Button, ListGroup, ListRow, Segmented, Sheet, useToast } from '../../ui';
import { useMe, usePassport } from '../../lib/queries';
import { signOut } from '../../lib/auth';
import { getTheme, setTheme } from '../../lib/theme';
import { LOCALE_NAMES } from '../../i18n';
import { LargeTitle } from '../../components/layout';
import { features } from '../../config/features';
import { GoogleSignIn } from '../../components/GoogleSignIn';
import { LanguageSheet } from '../../components/sheets/LanguageSheet';
import { PersonalizeSheet } from '../../components/sheets/PersonalizeSheet';
import { ReportSheet } from '../../components/sheets/ReportSheet';

/** G-31 · Profil va sozlamalar */
export default function ProfilePage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { data: me } = useMe();
  const { data: passport } = usePassport();
  const [theme, setThemeState] = useState(getTheme());
  const [sheet, setSheet] = useState(null);
  const [busy, setBusy] = useState(false);
  const account = me?.account;

  const changeTheme = (v) => {
    setTheme(v);
    setThemeState(v);
  };
  const logout = async () => {
    setBusy(true);
    await signOut();
    setBusy(false);
    setSheet(null);
    toast.show({ type: 'info', text: t('account.signedOut') });
  };

  return (
    <div>
      <LargeTitle title={t('profile.title')} />
      <div className="px-screen flex flex-col gap-6">
        {/* G-31: avatar + name row, Google CTA, passport stats */}
        <section className="card flex flex-col gap-4 p-4">
          <div className="flex items-center gap-3.5">
            {account?.avatarUrl
              ? <img src={account.avatarUrl} alt="" className="h-14 w-14 shrink-0 rounded-full" referrerPolicy="no-referrer" />
              : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-fill-tertiary text-label-secondary"><UserCircle size={34} aria-hidden /></span>}
            <div className="min-w-0">
              <p className="truncate text-title3">{me?.displayName || account?.name || t('passport.guest')}</p>
              {account?.email && <p className="truncate text-footnote text-label-secondary">{account.email}</p>}
              {!account && <p className="text-footnote text-label-secondary">{t('profile.anonymousHint')}</p>}
              {account?.provider === 'google' && <p className="mt-0.5 inline-flex items-center gap-1.5 text-footnote text-label-secondary"><GoogleLogo size={14} aria-hidden />{t('profile.googleLinked')}</p>}
            </div>
          </div>
          {!account && <GoogleSignIn onSuccess={(res) => toast.show({ type: 'success', text: res?.merge || res?.linkedGuest ? t('account.passportSaved') : t('account.signedIn') })} />}
          {passport && (
            <div className="grid grid-cols-2 text-center">
              <div><p className="tnum text-title2">{passport.stampsCount ?? 0}</p><p className="text-caption1 text-label-secondary">{t('passport.stamps')}</p></div>
              <div><p className="tnum text-title2">{passport.balance ?? 0}</p><p className="text-caption1 text-label-secondary">{t('passport.points')}</p></div>
            </div>
          )}
        </section>

        <ListGroup header={t('profile.mine')}>
          <ListRow as={Link} to="/plan" icon={CalendarCheck} iconBg="bg-tint-fill" title={t('tabs.plan')} right={<CaretRight size={14} className="text-label-tertiary" aria-hidden />} />
          <ListRow as={Link} to="/favorites" icon={Heart} iconBg="bg-status-danger" title={t('favorites.title')} right={<CaretRight size={14} className="text-label-tertiary" aria-hidden />} />
          <ListRow as={Link} to="/contacts" icon={AddressBook} iconBg="bg-status-info" title={t('contacts.title')} right={<CaretRight size={14} className="text-label-tertiary" aria-hidden />} />
          {features.inquiries && <ListRow as={Link} to="/inquiries" icon={PaperPlaneTilt} iconBg="bg-module-experience" title={t('inquiry.mine')} right={<CaretRight size={14} className="text-label-tertiary" aria-hidden />} />}
          {features.festivalZones && <ListRow as={Link} to="/my-reports" icon={Lifebuoy} iconBg="bg-status-warning" title={t('live.incident.mine')} right={<CaretRight size={14} className="text-label-tertiary" aria-hidden />} />}
        </ListGroup>

        <ListGroup header={t('profile.settings')}>
          <ListRow icon={Translate} title={t('profile.language')} value={LOCALE_NAMES[i18n.language]} onClick={() => setSheet('lang')} />
          <ListRow icon={Sparkle} iconBg="bg-module-passport" title={t('profile.personalize')} onClick={() => setSheet('prefs')} />
          <div className="flex items-center gap-3 px-4 py-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-label-secondary text-white"><Moon size={17} weight="fill" aria-hidden /></span>
            <span className="flex-1 text-body">{t('profile.theme')}</span>
            <Segmented size="s" label={t('profile.theme')} value={theme} onChange={changeTheme} options={['system', 'light', 'dark'].map((v) => ({ value: v, label: t(`profile.themes.${v}`) }))} />
          </div>
        </ListGroup>

        <ListGroup header={t('profile.help')}>
          <ListRow icon={ChatCircleText} iconBg="bg-status-info" title={t('profile.feedback')} onClick={() => setSheet('report')} />
          <ListRow icon={ShieldCheck} iconBg="bg-status-success" title={t('profile.privacy')} onClick={() => setSheet('privacy')} />
          <ListRow icon={Info} iconBg="bg-label-secondary" title={t('profile.about')} value={`v${import.meta.env.VITE_APP_VERSION || '1.0'}`} />
        </ListGroup>

        {account && (
          <Button block variant="destructive" icon={SignOut} onClick={() => setSheet('logout')}>{t('account.signOut')}</Button>
        )}
      </div>

      <LanguageSheet open={sheet === 'lang'} onClose={() => setSheet(null)} />
      <PersonalizeSheet open={sheet === 'prefs'} onClose={() => setSheet(null)} />
      <ReportSheet open={sheet === 'report'} onClose={() => setSheet(null)} entityType="app" />
      <Sheet open={sheet === 'privacy'} onClose={() => setSheet(null)} title={t('profile.privacy')}>
        <p className="whitespace-pre-line text-body-long text-label-secondary">{t('profile.privacyText')}</p>
      </Sheet>
      <Sheet
        open={sheet === 'logout'}
        onClose={() => setSheet(null)}
        alert
        title={t('account.signOutTitle')}
        footer={(
          <>
            <Button block variant="destructive" loading={busy} onClick={logout}>{t('account.signOut')}</Button>
            <Button block variant="plain" onClick={() => setSheet(null)}>{t('common.cancel')}</Button>
          </>
        )}
      >
        <p className="text-center text-subhead text-label-secondary">{t('account.signOutBody')}</p>
      </Sheet>
    </div>
  );
}
