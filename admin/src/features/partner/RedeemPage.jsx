import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CheckCircle, WarningCircle } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { Button } from '../../ui';

const CODE_LENGTH = 6; // backend REDEMPTION.CODE_LENGTH
const KNOWN = ['CODE_NOT_FOUND', 'CODE_EXPIRED', 'CODE_USED', 'NOT_YOUR_REWARD'];

/**
 * H-03 · Redeem — partner mobile screen (no console shell). The guest shows a one-time 6-character code
 * (valid 15 minutes); the partner types it and POST /partner/redeem deducts the points.
 */
export default function RedeemPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const [code, setCode] = useState('');
  const input = useRef(null);
  const m = useMutation({ mutationFn: (c) => api.post('/partner/redeem', { code: c }) });
  const clean = (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
  const submit = (e) => {
    e.preventDefault();
    if (code.length === CODE_LENGTH) m.mutate(code);
  };
  const next = () => {
    m.reset();
    setCode('');
    setTimeout(() => input.current?.focus(), 0);
  };
  const errCode = m.error?.code;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 bg-bg-secondary px-4 pb-8 pt-4">
      <header className="flex items-center gap-2">
        <Link to="/partner-kpis" className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-fill-tertiary" aria-label={t('common.back')}><ArrowLeft size={20} /></Link>
        <h1 className="text-title2">{t('redeem.title')}</h1>
      </header>

      {m.isSuccess ? (
        <section className="card flex flex-col items-center gap-3 p-6 text-center" role="status">
          <CheckCircle size={56} weight="fill" className="text-status-success" aria-hidden />
          <h2 className="text-title2">{t('redeem.done')}</h2>
          <p className="text-headline">{m.data.reward?.name}</p>
          <p className="text-subhead text-label-secondary">{t('redeem.points', { count: m.data.points })} · {f.dateTime(m.data.usedAt)}</p>
          <Button size="l" className="mt-2 w-full" onClick={next}>{t('redeem.next')}</Button>
        </section>
      ) : (
        <form onSubmit={submit} className="card flex flex-col gap-4 p-5">
          <label htmlFor="redeem-code" className="text-subhead text-label-secondary">{t('redeem.hint')}</label>
          <input
            id="redeem-code"
            ref={input}
            autoFocus
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={CODE_LENGTH}
            value={code}
            onChange={(e) => { if (m.error) m.reset(); setCode(clean(e.target.value)); }}
            placeholder="A1B2C3"
            className="field-input h-16 text-center font-mono text-[32px] tracking-[0.3em]"
            aria-invalid={Boolean(m.error)}
          />
          {m.error && (
            <p role="alert" className="flex items-start gap-2 rounded-md bg-status-danger-bg px-3 py-2 text-subhead text-status-danger">
              <WarningCircle size={18} className="mt-0.5 shrink-0" aria-hidden />
              {KNOWN.includes(errCode) ? t(`redeem.errors.${errCode}`) : errorText(m.error, t)}
            </p>
          )}
          <Button type="submit" size="l" loading={m.isPending} disabled={code.length !== CODE_LENGTH}>{t('redeem.submit')}</Button>
        </form>
      )}
      <p className="text-footnote text-label-secondary">{t('redeem.note')}</p>
    </div>
  );
}
