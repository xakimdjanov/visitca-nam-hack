import { useTranslation } from 'react-i18next';
import { Compass, LockKey } from '@phosphor-icons/react';
import { Button, EmptyState } from '../../ui';

export default function NotFoundPage({ forbidden = false }) {
  const { t } = useTranslation();
  return (
    <EmptyState
      icon={forbidden ? LockKey : Compass}
      title={forbidden ? t('errors.forbiddenTitle') : t('errors.notFoundTitle')}
      body={forbidden ? t('errors.forbidden') : t('errors.notFound')}
      action={<Button to="/" variant="tinted">{t('nav.home')}</Button>}
      className="py-24"
    />
  );
}
