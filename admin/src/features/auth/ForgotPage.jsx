import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CheckCircle } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { Button, Input, Alert } from '../../ui';
import { useToast } from '../../ui/Toast';
import { CardLayout } from '../../components/PublicLayout';
import { PasswordRules } from '../../components/PasswordRules';

/** Forgot password: email -> code from email -> new password (backend /admin/auth/password/*). */
export default function ForgotPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeLength, setCodeLength] = useState(6);
  const [resetToken, setResetToken] = useState(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () => run(async () => {
    const res = await api.post('/admin/auth/password/forgot', { email: email.trim() }, { token: false });
    if (res?.codeLength) setCodeLength(res.codeLength);
    setStep('code');
  });
  const verify = () => run(async () => {
    const res = await api.post('/admin/auth/password/verify', { email: email.trim(), code: code.trim() }, { token: false });
    setResetToken(res.resetToken);
    setStep('password');
  });
  const reset = () => run(async () => {
    await api.post('/admin/auth/password/reset', { resetToken, newPassword: password }, { token: false });
    toast.show({ type: 'success', text: t('forgot.done') });
    navigate('/login', { replace: true });
  });

  return (
    <CardLayout>
      <Link to="/login" className="mb-6 inline-flex items-center gap-1.5 text-subhead font-semibold text-tint-text"><ArrowLeft size={16} aria-hidden />{t('forgot.back')}</Link>
      <h1 className="text-center text-title1">{t('forgot.title')}</h1>
      <p className="mt-2 text-center text-footnote text-label-secondary">{t(`forgot.${step}Hint`, { email })}</p>
      {error && (
        <Alert tone="danger" className="mt-5">
          {errorText(error, t)}
          {error.details?.attemptsLeft != null && <p className="mt-1 font-semibold">{t('auth.attemptsLeft', { count: error.details.attemptsLeft })}</p>}
          {Array.isArray(error.details?.rules) && <ul className="mt-1 list-disc pl-4">{error.details.rules.map((r) => <li key={r}>{r}</li>)}</ul>}
        </Alert>
      )}
      <form className="mt-6 flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); ({ email: sendCode, code: verify, password: reset })[step](); }}>
        {step === 'email' && <Input label={t('auth.email')} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />}
        {step === 'code' && (
          <>
            <Input label={t('forgot.code')} inputMode="numeric" autoComplete="one-time-code" maxLength={12} value={code} onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))} required inputClassName="tnum tracking-[0.3em]" hint={t('forgot.codeLength', { count: codeLength })} />
            <button type="button" onClick={sendCode} className="self-start text-footnote font-semibold text-tint-text hover:underline">{t('forgot.resend')}</button>
          </>
        )}
        {step === 'password' && (
          <>
            <Input label={t('forgot.newPassword')} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <PasswordRules password={password} email={email} />
          </>
        )}
        <Button type="submit" size="xl" block loading={busy} icon={step === 'password' ? CheckCircle : undefined} disabled={step === 'code' && code.length < 4}>
          {t(`forgot.${step}Submit`)}
        </Button>
      </form>
    </CardLayout>
  );
}
