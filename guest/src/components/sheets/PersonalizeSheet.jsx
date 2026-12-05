import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Chip, Sheet } from '../../ui';
import { INTEREST_KEYS, PARTY_OPTIONS, TIME_OPTIONS, getPrefs, setPrefs } from '../../lib/prefs';
import { KEYS, write } from '../../lib/storage';

/** G-02 · Shaxsiylashtirish — interests / time / party, saved to localStorage.vn_prefs. */
export function PersonalizeSheet({ open, onClose, onSaved }) {
  const { t } = useTranslation();
  const initial = getPrefs() || {};
  const [interests, setInterests] = useState(initial.interests || []);
  const [time, setTime] = useState(initial.timeKey || null);
  const [party, setParty] = useState(initial.partyKey || null);

  const toggle = (key) => setInterests((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));
  const save = () => {
    const timeOpt = TIME_OPTIONS.find((o) => o.key === time);
    const partyOpt = PARTY_OPTIONS.find((o) => o.key === party);
    setPrefs({ interests, timeKey: time, timeBudgetMin: timeOpt?.minutes ?? null, partyKey: party, party: partyOpt?.party ?? null });
    onSaved?.();
    onClose();
  };
  const skip = () => {
    write(KEYS.personalizeDismissed, '1');
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={skip}
      title={t('personalize.title')}
      detent="large"
      footer={(
        <>
          <Button block size="l" onClick={save}>{t('common.done')}</Button>
          <Button block variant="plain" onClick={skip}>{t('common.skip')}</Button>
        </>
      )}
    >
      <div className="flex flex-col gap-6">
        <fieldset>
          <legend className="mb-2 text-headline">{t('personalize.interests')}</legend>
          <div className="flex flex-wrap gap-2">
            {INTEREST_KEYS.map((k) => <Chip key={k} selected={interests.includes(k)} onClick={() => toggle(k)}>{t(`interest.${k}`)}</Chip>)}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-headline">{t('personalize.time')}</legend>
          <div className="flex flex-wrap gap-2">
            {TIME_OPTIONS.map((o) => <Chip key={o.key} selected={time === o.key} onClick={() => setTime(time === o.key ? null : o.key)}>{t(`personalize.timeOptions.${o.key}`)}</Chip>)}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-headline">{t('personalize.party')} <span className="text-footnote font-normal text-label-secondary">{t('common.optional')}</span></legend>
          <div className="flex flex-wrap gap-2">
            {PARTY_OPTIONS.map((o) => <Chip key={o.key} selected={party === o.key} onClick={() => setParty(party === o.key ? null : o.key)}>{t(`personalize.partyOptions.${o.key}`)}</Chip>)}
          </div>
        </fieldset>
      </div>
    </Sheet>
  );
}
