import { useTranslation } from 'react-i18next';
import { ModuleListPage } from '../../components/ModuleListPage';

/** G-13 · Tayyor tajribalar */
export default function ExperiencesPage() {
  const { t } = useTranslation();
  return <ModuleListPage type="experience" path="/experiences" title={t('module.experiences')} intro={t('experience.intro')} />;
}
