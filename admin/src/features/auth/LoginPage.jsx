import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  Eye, EyeSlash, LockKey, WarningCircle, Info, UserCircle, LockSimple, ShieldCheck,
} from '@phosphor-icons/react';
import { api, applicantToken } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { Button, Field, Checkbox, Alert } from '../../ui';
import { CardLayout } from '../../components/PublicLayout';

function useCountdown(until) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!until) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [until]);
  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
}
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** C-00 — email + password, no Google. */
export default function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { token, user, signIn, expired, clearExpired } = useAuth();
  const [show, setShow] = useState(false);
  const [error, setError] = useState(null);
  const [lockedUntil, setLockedUntil] = useState(null);
  const left = useCountdown(lockedUntil);
  const { register, handleSubmit, formState: { isSubmitting } } = useForm({ defaultValues: { email: '', password: '', rememberMe: false } });

  useEffect(() => { if (lockedUntil && left === 0) { setLockedUntil(null); setError(null); } }, [left, lockedUntil]);

  if (token && user) return <Navigate to={location.state?.from || '/'} replace />;

  const onSubmit = async (values) => {
    setError(null);
    try {
      const res = await api.post('/admin/auth/login', { email: values.email.trim(), password: values.password, rememberMe: values.rememberMe }, { token: false });
      if (!res.user?.roles?.length && res.application) {
        // applicant without a console role yet -> R-06
        applicantToken.set(res.accessToken);
        navigate('/apply/status', { replace: true });
        return;
      }
      clearExpired();
      signIn(res, values.rememberMe);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      if (err.code === 'ACCOUNT_LOCKED') {
        const until = err.details?.lockedUntil ? new Date(err.details.lockedUntil).getTime() : Date.now() + (err.details?.retryAfterSec || 900) * 1000;
        setLockedUntil(until);
      } else if (err.code === 'RATE_LIMITED') {
        setLockedUntil(Date.now() + 60_000);
      }
      setError(err);
    }
  };

  const locked = Boolean(lockedUntil && left > 0);
  return (
    <CardLayout>
      <h1 className="text-center text-large-title">{t('auth.title')}</h1>
      <p className="mt-2 text-center text-footnote text-label-secondary">{t('auth.subtitle')}</p>

      {expired && !error && <Alert tone="info" icon={Info} className="mt-6">{t('auth.expired')}</Alert>}
      {error && (
        <Alert tone={locked ? 'warning' : 'danger'} icon={locked ? LockKey : WarningCircle} className="mt-6" title={locked ? t('auth.locked') : undefined}>
          {locked ? t('auth.lockedBody', { time: mmss(left) }) : errorText(error, t)}
          {error.code === 'INVALID_CREDENTIALS' && error.details?.attemptsLeft != null && (
            <p className="mt-1 font-semibold">{t('auth.attemptsLeft', { count: error.details.attemptsLeft })}</p>
          )}
        </Alert>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 flex flex-col gap-4" noValidate>
        <Field label={t('auth.email')} id="login-email">
          <div className="relative">
            <UserCircle size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-label-secondary" aria-hidden />
            <input id="login-email" type="email" autoComplete="username" required className="field-input min-h-11 rounded-sm pl-10" aria-invalid={error?.code === 'INVALID_CREDENTIALS' ? 'true' : undefined} {...register('email', { required: true })} />
          </div>
        </Field>
        <Field label={t('auth.password')} id="login-password">
          <div className="relative">
            <LockSimple size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-label-secondary" aria-hidden />
            <input id="login-password" type={show ? 'text' : 'password'} autoComplete="current-password" required className="field-input min-h-11 rounded-sm px-10" aria-invalid={error?.code === 'INVALID_CREDENTIALS' ? 'true' : undefined} {...register('password', { required: true })} />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? t('auth.hidePassword') : t('auth.showPassword')} className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-label-secondary hover:bg-fill-tertiary">
              {show ? <EyeSlash size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
            </button>
          </div>
        </Field>
        <div className="flex items-center justify-between">
          <Checkbox label={t('auth.remember')} {...register('rememberMe')} />
          <Link to="/forgot" className="text-footnote text-tint-text hover:underline">{t('auth.forgot')}</Link>
        </div>
        <Button type="submit" size="xl" block loading={isSubmitting} disabled={locked}>{locked ? mmss(left) : t('auth.submit')}</Button>
      </form>

      <p className="mt-8 text-center text-subhead text-label-secondary">
        {t('auth.noAccount')}{' '}
        <Link to="/apply" className="font-semibold text-tint-text hover:underline">{t('auth.apply')}</Link>
      </p>
      <div className="mt-6 flex gap-3 border-t border-stroke pt-6 text-footnote text-label-secondary">
        <ShieldCheck size={18} className="shrink-0" aria-hidden />
        <p>{t('auth.note')}</p>
      </div>
    </CardLayout>
  );
}
