import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getGoogleClientId, loadGis } from '../lib/google';
import { signInWithGoogle, isGoogleDisabled, disableGoogle } from '../lib/auth';
import { ApiError } from '../lib/api';
import { errorText } from '../lib/errors';
import { Spinner } from '../ui';

/**
 * Google Identity Services button (Firebase not needed — the backend verifies idToken).
 * Hidden when no client id is configured or the backend answers GOOGLE_NOT_CONFIGURED.
 */
export function GoogleSignIn({ onSuccess, onError }) {
  const { t, i18n } = useTranslation();
  const ref = useRef(null);
  const [state, setState] = useState(isGoogleDisabled() ? 'hidden' : 'loading');
  const [error, setError] = useState(null);
  const cb = useRef({ onSuccess, onError });
  cb.current = { onSuccess, onError };

  useEffect(() => {
    if (isGoogleDisabled()) return undefined;
    let cancelled = false;
    (async () => {
      const clientId = await getGoogleClientId();
      if (!clientId) { if (!cancelled) setState('hidden'); return; }
      try {
        const google = await loadGis();
        if (cancelled || !ref.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          ux_mode: 'popup',
          callback: async ({ credential }) => {
            setState('working');
            setError(null);
            try {
              const res = await signInWithGoogle(credential);
              setState('ready');
              cb.current.onSuccess?.(res);
            } catch (err) {
              if (err instanceof ApiError && err.code === 'GOOGLE_NOT_CONFIGURED') {
                disableGoogle();
                setState('hidden');
                return;
              }
              setState('ready');
              setError(errorText(err, t)); // GOOGLE_TOKEN_INVALID -> backend text, button stays for a retry
              cb.current.onError?.(err);
            }
          },
        });
        google.accounts.id.renderButton(ref.current, {
          type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: 320, locale: i18n.language,
        });
        setState('ready');
      } catch {
        if (!cancelled) setState('hidden');
      }
    })();
    return () => { cancelled = true; };
  }, [i18n.language, t]);

  if (state === 'hidden') return null;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative flex min-h-11 items-center justify-center">
        <div ref={ref} className={state === 'working' ? 'opacity-40' : undefined} />
        {(state === 'loading' || state === 'working') && <Spinner className="absolute text-label-secondary" />}
      </div>
      {error && <p role="alert" className="text-center text-footnote text-status-danger">{error}</p>}
    </div>
  );
}
