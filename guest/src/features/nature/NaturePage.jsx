import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Chip, ChipRow } from '../../ui';
import { ModuleListPage } from '../../components/ModuleListPage';
import { todayTashkent, addDays } from '../../lib/format';

/** G-15 · Tabiat sayohatlari — "Qachon?" chips send ?date for the season check. */
export default function NaturePage() {
  const { t } = useTranslation();
  const [when, setWhen] = useState(null);
  const date = when === 'today' ? todayTashkent() : when === 'tomorrow' ? addDays(todayTashkent(), 1) : when === 'weekend' ? nextSaturday() : undefined;
  return (
    <ModuleListPage
      type="nature"
      path="/nature"
      title={t('module.natures')}
      intro={t('nature.intro')}
      extraQuery={{ date }}
      extraFilters={(
        <ChipRow label={t('nature.when')}>
          {['today', 'tomorrow', 'weekend'].map((k) => <Chip key={k} selected={when === k} onClick={() => setWhen(when === k ? null : k)}>{t(`nature.whenOptions.${k}`)}</Chip>)}
        </ChipRow>
      )}
    />
  );
}

function nextSaturday() {
  const today = todayTashkent();
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay();
  return addDays(today, (6 - dow + 7) % 7);
}
