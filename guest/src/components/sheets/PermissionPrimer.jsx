import { useTranslation } from 'react-i18next';
import { Camera, MapPin, Bell } from '@phosphor-icons/react';
import { Button, EmptyState, Sheet } from '../../ui';

const ICONS = { camera: Camera, location: MapPin, notifications: Bell };

/** G-34 · our own primer before the browser permission prompt. */
export function PermissionPrimer({ kind, open, onAllow, onClose }) {
  const { t } = useTranslation();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t(`primer.${kind}.title`)}
      footer={(
        <>
          <Button block size="l" onClick={onAllow} data-autofocus>{t('primer.allow')}</Button>
          <Button block variant="plain" onClick={onClose}>{t('primer.notNow')}</Button>
        </>
      )}
    >
      <EmptyState icon={ICONS[kind]} title={t(`primer.${kind}.title`)} body={t(`primer.${kind}.body`)} />
    </Sheet>
  );
}
