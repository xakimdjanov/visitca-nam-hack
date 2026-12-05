import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CheckCircle, WarningCircle } from '@phosphor-icons/react';
import { api, applicantToken } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { Button, Spinner } from '../../ui';
import { CardLayout } from '../../components/PublicLayout';

/** /verify-email?token= -> POST /applications/verify-email. */
export default function VerifyEmailPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState(token ? 'loading' : 'error');
  const [error, setError] = useState(null);
  const sent = useRef(false);
  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    api.post('/applications/verify-email', { token }, { token: false })
      .then(() => setState('done'))
      .catch((err) => { setError(err); setState('error'); });
  }, [token]);
  return (
    <CardLayout>
      <div className="text-center">
        {state === 'loading' && <div className="flex justify-center py-12"><Spinner size={28} /></div>}
        {state === 'done' && (
          <>
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-status-success-bg text-status-success"><CheckCircle size={36} weight="fill" aria-hidden /></span>
            <h1 className="mt-5 text-title1">{t('verify.doneTitle')}</h1>
            <p className="mt-2 text-callout text-label-secondary">{t('verify.doneBody')}</p>
          </>
        )}
        {state === 'error' && (
          <>
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-status-danger-bg text-status-danger"><WarningCircle size={36} weight="fill" aria-hidden /></span>
            <h1 className="mt-5 text-title1">{t('verify.errorTitle')}</h1>
            <p className="mt-2 text-callout text-label-secondary">{error ? errorText(error, t) : t('verify.noToken')}</p>
          </>
        )}
        {state !== 'loading' && <Button to={applicantToken.get() ? '/apply/status' : '/login'} size="l" block className="mt-6">{applicantToken.get() ? t('apply.trackStatus') : t('auth.submit')}</Button>}
      </div>
    </CardLayout>
  );
}
