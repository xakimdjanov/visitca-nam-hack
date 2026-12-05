import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ListGroup, ListRow, Sheet } from '../../ui';
import { LOCALES, LOCALE_NAMES, changeLocale } from '../../i18n';

/** OB-05 · language sheet (QR entry) — shown once, over the content. */
export function LanguageSheet({ open, onClose }) {
  const { t, i18n } = useTranslation();
  const [value, setValue] = useState(i18n.language);
  const pick = (l) => {
    setValue(l);
    changeLocale(l);
  };
  return (
    <Sheet open={open} onClose={onClose} title={t('onboarding.chooseLanguage')} footer={<Button block size="l" onClick={onClose}>{t('common.continue')}</Button>}>
      <ListGroup>
        <div role="radiogroup" aria-label={t('onboarding.chooseLanguage')}>
          {LOCALES.map((l) => (
            <ListRow key={l} title={<span lang={l}>{LOCALE_NAMES[l]}</span>} selected={value === l} onClick={() => pick(l)} />
          ))}
        </div>
      </ListGroup>
    </Sheet>
  );
}
