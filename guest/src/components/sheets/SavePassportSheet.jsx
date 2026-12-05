import { useTranslation } from 'react-i18next';
import { IdentificationCard } from '@phosphor-icons/react';
import { Button, EmptyState, Sheet, useToast } from '../../ui';
import { GoogleSignIn } from '../GoogleSignIn';
import { usePassport } from '../../lib/queries';
import { KEYS, read, write } from '../../lib/storage';

/** G-32 · Pasportni saqlash — Google only, "Keyinroq" always available (re-prompt after 7 days). */
export function SavePassportSheet({ open, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { data: passport } = usePassport();
  const later = () => {
    write(KEYS.savePromptAt, String(Date.now()));
    onClose();
  };
  const done = (res) => {
    toast.show({ type: 'success', text: res?.merge || res?.linkedGuest ? t('account.passportSaved') : t('account.signedIn') });
    onClose();
  };
  return (
    <Sheet open={open} onClose={later} title={t('account.saveTitle')} footer={<Button block variant="plain" onClick={later}>{t('common.later')}</Button>}>
      <EmptyState
        icon={IdentificationCard}
        tone="passport"
        title={t('account.saveTitle')}
        body={passport ? t('account.saveBody', { stamps: passport.stampsCount, points: passport.balance }) : t('account.saveBodyGeneric')}
      />
      <GoogleSignIn onSuccess={done} />
      <p className="mt-3 text-center text-footnote text-label-secondary">{t('account.dataNote')}</p>
    </Sheet>
  );
}

const WEEK = 7 * 24 * 60 * 60 * 1000;
/** Should we offer saving the passport? Only for anonymous visitors, max once per 7 days. */
export function shouldPromptSave(me) {
  if (!me?.isAnonymous) return false;
  const last = Number(read(KEYS.savePromptAt, 0));
  return Date.now() - last > WEEK;
}
