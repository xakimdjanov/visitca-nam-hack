import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle } from '@phosphor-icons/react';
import { Button, EmptyState, ListGroup, ListRow, Sheet, Textarea } from '../../ui';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';

/** G-33 · Xato haqida xabar berish -> POST /feedback. */
export const ISSUE_TYPES = ['wrong_hours', 'wrong_price', 'closed', 'wrong_location', 'wrong_info', 'safety', 'other'];

export function ReportSheet({ open, onClose, entityType, entityId }) {
  const { t } = useTranslation();
  const [issueType, setIssueType] = useState('wrong_hours');
  const [description, setDescription] = useState('');
  const mutation = useMutation({
    mutationFn: () => api.post('/feedback', { entityType: entityType || 'app', entityId: entityId || undefined, issueType, description: description.trim() || undefined }),
  });
  const close = () => {
    onClose();
    setTimeout(() => { mutation.reset(); setDescription(''); }, 300);
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title={t('report.title')}
      detent="large"
      footer={mutation.isSuccess ? (
        <Button block size="l" onClick={close}>{t('common.done')}</Button>
      ) : (
        <Button block size="l" loading={mutation.isPending} onClick={() => mutation.mutate()}>{t('report.submit')}</Button>
      )}
    >
      {mutation.isSuccess ? (
        <EmptyState icon={CheckCircle} tone="success" title={t('report.thanks')} body={t('report.thanksBody')} />
      ) : (
        <div className="flex flex-col gap-5">
          <ListGroup header={t('report.typeLabel')}>
            <div role="radiogroup" aria-label={t('report.typeLabel')}>
              {ISSUE_TYPES.map((key) => (
                <ListRow key={key} title={t(`report.types.${key}`)} selected={issueType === key} onClick={() => setIssueType(key)} />
              ))}
            </div>
          </ListGroup>
          <Textarea label={t('report.description')} value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} placeholder={t('report.placeholder')} />
          {mutation.isError && <p role="alert" className="text-footnote text-status-danger">{errorText(mutation.error, t)}</p>}
        </div>
      )}
    </Sheet>
  );
}
