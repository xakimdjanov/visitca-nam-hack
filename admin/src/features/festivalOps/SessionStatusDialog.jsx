import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { toLocalInput, fromLocalInput } from '../../lib/format';
import { Alert, Button, Dialog, Input, Segmented } from '../../ui';
import { I18nText, i18nPayload } from './shared';

const OPTIONS = ['scheduled', 'postponed', 'cancelled'];

/**
 * B6 · Programme item status — PATCH /admin/festival-sessions/:id/status { status, reason?, newStartAt?, newEndAt? }.
 * "scheduled" with new times is stored as "changed" by the backend; the guest programme shows the reason.
 */
export function SessionStatusDialog({ session, open, onClose, onSaved }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [status, setStatus] = useState(['postponed', 'cancelled'].includes(session?.status) ? session.status : 'scheduled');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [reason, setReason] = useState({});
  const save = useMutation({
    mutationFn: () => api.patch(`/admin/festival-sessions/${session.sid}/status`, {
      status,
      reason: status === 'scheduled' ? null : i18nPayload(reason),
      ...(status !== 'cancelled' && start && { newStartAt: fromLocalInput(start) }),
      ...(status !== 'cancelled' && end && { newEndAt: fromLocalInput(end) }),
    }),
    onSuccess: (dto) => {
      qc.invalidateQueries({ queryKey: ['control'] });
      onSaved(dto);
      onClose();
    },
  });
  const needsReason = status !== 'scheduled';
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('fops.session.title')}
      footer={(
        <>
          <Button variant="gray" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant={status === 'cancelled' ? 'destructive' : 'filled'} loading={save.isPending} disabled={needsReason && !reason.uz?.trim()} onClick={() => save.mutate()}>{t('common.save')}</Button>
        </>
      )}
    >
      <div className="flex flex-col gap-4">
        <Segmented label={t('fops.session.status')} value={status} onChange={setStatus} options={OPTIONS.map((s) => ({ value: s, label: t(`fops.session.${s}`) }))} />
        {status !== 'cancelled' && (
          <div className="grid grid-cols-2 gap-3">
            <Input type="datetime-local" label={t('fops.session.newStart')} value={start} onChange={(e) => setStart(e.target.value)} placeholder={toLocalInput(session?.startAt)} />
            <Input type="datetime-local" label={t('fops.session.newEnd')} value={end} onChange={(e) => setEnd(e.target.value)} />
            <p className="col-span-2 text-caption1 text-label-secondary">{t('fops.session.timeHint', { start: toLocalInput(session?.startAt).replace('T', ' '), end: toLocalInput(session?.endAt).replace('T', ' ') })}</p>
          </div>
        )}
        {needsReason && <I18nText label={t('fops.session.reason')} value={reason} onChange={setReason} multiline required maxLength={300} />}
        {save.error && <Alert tone="danger">{errorText(save.error, t)}</Alert>}
      </div>
    </Dialog>
  );
}
