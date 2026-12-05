import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CheckCircle, PaperPlaneTilt } from '@phosphor-icons/react';
import { Button, EmptyState, Input, Sheet, Stepper, Textarea } from '../../ui';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useMe } from '../../lib/queries';
import { todayTashkent } from '../../lib/format';
import { GoogleSignIn } from '../GoogleSignIn';

const MAX_PEOPLE = 50; // backend INQUIRY.MAX_PEOPLE
const NOTE_MAX = 300; // backend INQUIRY.NOTE_MAX

/** G-14 · So‘rov yuborish — POST /inquiries (experience | nature). Needs a Google account; nothing is booked or paid here. */
export function InquirySheet({ open, onClose, target }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const today = todayTashkent();
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('');
  const [people, setPeople] = useState(2);
  const [note, setNote] = useState('');
  const m = useMutation({
    mutationFn: () => api.post('/inquiries', {
      targetType: target.type, targetId: target.id, date, time: time || null, people, note: note.trim() || null,
    }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-inquiries'] }),
  });
  const close = () => {
    if (m.isSuccess) m.reset();
    onClose();
  };
  const anonymous = me?.isAnonymous !== false;
  const valid = date && date >= today && people >= 1 && people <= MAX_PEOPLE;

  let body;
  let footer = null;
  if (m.isSuccess) {
    body = <EmptyState icon={CheckCircle} tone="success" title={t('inquiry.sentTitle')} body={t('inquiry.sentBody', { code: m.data?.code })} />;
    footer = (
      <>
        <Button block size="l" to="/inquiries" onClick={close}>{t('inquiry.mine')}</Button>
        <Button block variant="plain" onClick={close}>{t('common.done')}</Button>
      </>
    );
  } else if (anonymous) {
    body = (
      <>
        <p className="mb-4 text-subhead text-label-secondary">{t('inquiry.signInBody')}</p>
        <GoogleSignIn />
      </>
    );
  } else {
    body = (
      <form id="inquiry-form" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (valid) m.mutate(); }}>
        <p className="text-subhead text-label-secondary">{target.title}</p>
        <div className="grid grid-cols-2 gap-3">
          <Input label={t('inquiry.date')} type="date" min={today} required value={date} onChange={(e) => setDate(e.target.value)} />
          <Input label={`${t('inquiry.time')} ${t('common.optional')}`} type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-body">{t('inquiry.people')}</span>
          <Stepper value={people} onChange={setPeople} min={1} max={MAX_PEOPLE} label={t('inquiry.people')} />
        </div>
        <Textarea label={`${t('inquiry.note')} ${t('common.optional')}`} rows={3} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} hint={`${note.length}/${NOTE_MAX}`} />
        <p className="text-footnote text-label-secondary">{t('inquiry.disclaimer')}</p>
        {m.error && <p role="alert" className="rounded-md bg-status-danger-bg px-3 py-2 text-subhead text-status-danger">{errorText(m.error, t)}</p>}
      </form>
    );
    footer = <Button block size="l" icon={PaperPlaneTilt} type="submit" form="inquiry-form" disabled={!valid} loading={m.isPending}>{t('inquiry.send')}</Button>;
  }
  return <Sheet open={open} onClose={close} title={t('inquiry.title')} footer={footer}>{body}</Sheet>;
}
