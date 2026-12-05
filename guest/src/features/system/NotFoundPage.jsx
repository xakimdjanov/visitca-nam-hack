import { useTranslation } from 'react-i18next';
import { Compass } from '@phosphor-icons/react';
import { Button, EmptyState } from '../../ui';

/** G-35 · 404 */
export default function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <EmptyState
      className="px-screen pt-24"
      icon={Compass}
      title={t('errors.notFoundTitle')}
      body={t('errors.notFound')}
      action={<><Button to="/">{t('errors.home')}</Button><Button variant="plain" to="/explore">{t('errors.search')}</Button></>}
    />
  );
}
