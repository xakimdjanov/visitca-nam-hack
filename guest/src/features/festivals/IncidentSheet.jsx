import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Phone, Siren } from '@phosphor-icons/react';
import { Button, Chip, Input, Select, Sheet, Textarea, useToast } from '../../ui';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';

export const INCIDENT_CATEGORIES = ['lost_item', 'medical', 'crowding', 'cleanliness', 'safety', 'facility', 'other'];
const URGENT = ['medical', 'safety'];
const TEXT_MAX = 1000;

/**
 * A5 · Murojaat — POST /incidents { festivalId, zoneId?, category, text, lat?, lng?, contact? } (any session,
 * 5 per hour). Location is attached only when the visitor already shared it. medical / safety show 103 / 102 first.
 */
export function IncidentSheet({ open, onClose, festivalId, zones = [], defaultZoneId = null, coords = null }) {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const [category, setCategory] = useState(null);
  const [zoneId, setZoneId] = useState(defaultZoneId || '');
  const [text, setText] = useState('');
  const [contact, setContact] = useState('');

  useEffect(() => {
    if (open) setZoneId(defaultZoneId || '');
  }, [open, defaultZoneId]);

  const send = useMutation({
    mutationFn: () => api.post('/incidents', {
      festivalId,
      zoneId: zoneId || null,
      category,
      text: text.trim(),
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      contact: contact.trim() || null,
    }),
    onSuccess: () => {
      toast.show({ type: 'success', text: t('live.incident.sent') });
      qc.invalidateQueries({ queryKey: ['my-incidents'] });
      setCategory(null);
      setText('');
      setContact('');
      onClose();
    },
  });

  const valid = category && text.trim().length >= 3;
  const err = send.error;
  const errMsg = !err ? null : err.status === 429 ? t('live.incident.tooMany') : errorText(err, t);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('live.incident.title')}
      detent="large"
      footer={<Button block size="l" loading={send.isPending} disabled={!valid} onClick={() => send.mutate()}>{t('live.incident.send')}</Button>}
    >
      <div className="flex flex-col gap-4">
        {URGENT.includes(category) && (
          <div role="alert" className="flex items-start gap-3 rounded-md bg-status-danger-bg p-3 text-status-danger">
            <Siren size={22} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
            <div className="flex-1">
              <p className="text-subhead font-semibold">{t('live.incident.emergency')}</p>
              <div className="mt-2 flex gap-2">
                <a href="tel:103" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-status-danger px-3 text-footnote font-semibold text-white"><Phone size={16} weight="fill" aria-hidden />103</a>
                <a href="tel:102" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-status-danger px-3 text-footnote font-semibold text-white"><Phone size={16} weight="fill" aria-hidden />102</a>
              </div>
            </div>
          </div>
        )}

        <fieldset>
          <legend className="mb-2 text-subhead font-semibold">{t('live.incident.category')}</legend>
          <div className="flex flex-wrap gap-2">
            {INCIDENT_CATEGORIES.map((c) => (
              <Chip key={c} selected={category === c} onClick={() => setCategory(c)}>{t(`live.incident.cats.${c}`)}</Chip>
            ))}
          </div>
        </fieldset>

        {zones.length > 0 && (
          <Select
            label={t('live.incident.zone')}
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
            options={[{ value: '', label: t('live.incident.noZone') }, ...zones.map((z) => ({ value: z.id, label: z.name }))]}
          />
        )}

        <Textarea
          label={t('live.incident.text')}
          hint={`${text.length} / ${TEXT_MAX}`}
          maxLength={TEXT_MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('live.incident.textHint')}
        />

        <Input
          label={t('live.incident.contact')}
          hint={t('live.incident.contactHint')}
          maxLength={200}
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          autoComplete="tel"
        />

        {errMsg && <p role="alert" className="rounded-md bg-status-danger-bg p-3 text-subhead text-status-danger">{errMsg}</p>}
      </div>
    </Sheet>
  );
}
