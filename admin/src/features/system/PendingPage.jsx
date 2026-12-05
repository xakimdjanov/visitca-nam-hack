import { useTranslation } from 'react-i18next';
import { PlugsConnected } from '@phosphor-icons/react';
import { EmptyState } from '../../ui';
import { PageHeader } from '../../components/Shell';

/** C-11 / C-12 / C-13 — the screen exists, but the backend has no endpoint yet, so it shows no data (nothing is faked). */
export default function PendingPage({ page }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t(`pending.${page}.title`)} subtitle={t(`pending.${page}.subtitle`)} />
      <div className="card">
        <EmptyState icon={PlugsConnected} title={t('pending.title')} body={t('pending.body')} />
      </div>
    </>
  );
}
