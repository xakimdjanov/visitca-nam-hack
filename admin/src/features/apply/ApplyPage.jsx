import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Storefront, MapTrifold, Briefcase, Confetti, ArrowLeft, ArrowRight, UploadSimple, FileText, Trash, CheckCircle, CloudCheck, CircleNotch, PaperPlaneTilt, EnvelopeSimple, Check,
} from '@phosphor-icons/react';
import { api, applicantToken, buildUrl, uploadWithProgress } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { cn } from '../../lib/cn';
import {
  Button, Input, Select, Textarea, Checkbox, Alert, Spinner, IconButton,
} from '../../ui';
import { useToast } from '../../ui/Toast';
import { PublicLayout } from '../../components/PublicLayout';
import { PasswordRules, passwordChecks } from '../../components/PasswordRules';
import { useRegions, regionOptions } from '../content/fields';
import i18n from '../../i18n';
import {
  APPLICANT_TYPES, MAX_DOCS, MAX_FILE, DOC_TYPES, DESCRIPTION_MAX, FIELD_STEP, useMyApplication,
} from './shared';

const TYPE_ICONS = { business: Storefront, guide: MapTrifold, agency: Briefcase, organizer: Confetti };
const STEPS = [1, 2, 3, 4];

function Stepper({ step }) {
  const { t } = useTranslation();
  return (
    <ol className="mb-8 flex items-center gap-3" aria-label={t('apply.progress', { step, total: 4 })}>
      {STEPS.map((s) => (
        <li key={s} className={cn('flex items-center gap-3', s < 4 && 'flex-1')} aria-current={s === step ? 'step' : undefined}>
          <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-caption1 font-semibold', s <= step ? 'bg-tint-fill text-on-tint' : 'bg-fill-tertiary text-label-secondary')}>
            {s < step ? <Check size={13} weight="bold" aria-hidden /> : s}
          </span>
          <span className={cn('whitespace-nowrap text-footnote', s === step ? 'font-semibold text-label-primary' : 'text-label-secondary')}>{t(`apply.step.${s}`)}</span>
          {s < 4 && <span aria-hidden className={cn('h-0.5 flex-1 rounded-full', s < step ? 'bg-tint-fill' : 'bg-fill-secondary')} />}
        </li>
      ))}
    </ol>
  );
}

/* R-01 — who are you */
function TypeStep({ value, onNext }) {
  const { t } = useTranslation();
  const [type, setType] = useState(value || '');
  return (
    <>
      <h1 className="text-title1">{t('apply.typeTitle')}</h1>
      <p className="mt-2 text-callout text-label-secondary">{t('apply.typeBody')}</p>
      <div role="radiogroup" aria-label={t('apply.typeTitle')} className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {APPLICANT_TYPES.map((k) => {
          const Icon = TYPE_ICONS[k];
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={type === k}
              onClick={() => setType(k)}
              className={cn('flex flex-col items-start gap-2 rounded-lg border-2 p-4 text-left transition', type === k ? 'border-tint-fill bg-tint-bg' : 'border-separator bg-bg-tertiary hover:border-label-tertiary')}
            >
              <Icon size={28} weight={type === k ? 'fill' : 'regular'} className="text-tint-text" aria-hidden />
              <span className="text-headline">{t(`applicantType.${k}`)}</span>
              <span className="text-footnote text-label-secondary">{t(`apply.typeHint.${k}`)}</span>
            </button>
          );
        })}
      </div>
      <Button size="l" block className="mt-6" icon={ArrowRight} disabled={!type} onClick={() => onNext(type)}>{t('common.continue')}</Button>
    </>
  );
}

/* R-02 — account (POST /applications/register -> applicant token) */
const accountSchema = z.object({
  firstName: z.string().trim().min(1, 'validation.required').max(100),
  lastName: z.string().trim().min(1, 'validation.required').max(100),
  email: z.string().trim().email('validation.email'),
  phone: z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, 'validation.phone'),
  password: z.string().min(1, 'validation.required'),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: 'validation.terms' }) }),
});
function AccountStep({ type, onBack, onDone }) {
  const { t } = useTranslation();
  const f = useFormat();
  const { register, handleSubmit, watch, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(accountSchema), defaultValues: { firstName: '', lastName: '', email: '', phone: '+998 ', password: '', acceptTerms: false },
  });
  const [formError, setFormError] = useState(null);
  const password = watch('password');
  const email = watch('email');
  const onSubmit = async (v) => {
    setFormError(null);
    if (passwordChecks(v.password, v.email).some((r) => !r.ok)) { setError('password', { message: 'validation.weakPassword' }); return; }
    try {
      const res = await api.post('/applications/register', {
        applicantType: type, firstName: v.firstName.trim(), lastName: v.lastName.trim(), email: v.email.trim(), phone: v.phone.trim(), password: v.password, locale: i18n.language, acceptTerms: true,
      }, { token: false });
      applicantToken.set(res.accessToken);
      onDone(res.application);
    } catch (err) {
      if (err.code === 'WEAK_PASSWORD') setError('password', { message: (err.details?.rules || []).join(', ') || err.serverMessage });
      else if (err.code === 'EMAIL_TAKEN') setError('email', { type: 'taken', message: err.serverMessage || t('apply.emailTaken') });
      else if (err.code === 'REAPPLY_TOO_SOON') setError('email', { message: t('apply.reapplyTooSoon', { date: f.date(err.details?.availableAt) }) });
      else if (err.code === 'VALIDATION_ERROR') (err.details?.fields || []).forEach((x) => setError(x.field, { message: x.message }));
      else setFormError(err);
    }
  };
  const msg = (k) => errors[k]?.message && t(errors[k].message, { defaultValue: errors[k].message });
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-subhead font-semibold text-tint-text"><ArrowLeft size={16} aria-hidden />{t(`applicantType.${type}`)}</button>
      <h1 className="text-title1">{t('apply.accountTitle')}</h1>
      <p className="mt-2 text-callout text-label-secondary">{t('apply.accountBody')}</p>
      {formError && <Alert tone="danger" className="mt-5">{errorText(formError, t)}</Alert>}
      <div className="mt-6 flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label={t('apply.firstName')} autoComplete="given-name" required error={msg('firstName')} {...register('firstName')} />
          <Input label={t('apply.lastName')} autoComplete="family-name" required error={msg('lastName')} {...register('lastName')} />
        </div>
        <div>
          <Input label={t('auth.email')} type="email" autoComplete="email" required error={msg('email')} {...register('email')} />
          {errors.email?.type === 'taken' && <Link to="/login" className="mt-1 inline-block text-footnote font-semibold text-tint-text">{t('apply.goLogin')}</Link>}
        </div>
        <Input label={t('apply.phone')} type="tel" autoComplete="tel" required error={msg('phone')} {...register('phone')} />
        <div>
          <Input label={t('auth.password')} type="password" autoComplete="new-password" required error={msg('password')} {...register('password')} />
          <div className="mt-2"><PasswordRules password={password} email={email} /></div>
        </div>
        <Checkbox label={t('apply.terms')} {...register('acceptTerms')} />
        {errors.acceptTerms && <p role="alert" className="-mt-2 text-caption1 text-status-danger">{t('validation.terms')}</p>}
        <Button type="submit" size="l" block loading={isSubmitting} icon={ArrowRight}>{t('apply.createAccount')}</Button>
      </div>
    </form>
  );
}

/* R-03 — details (autosave PATCH) + documents (multipart "files") */
const DETAIL_FIELDS = ['firstName', 'lastName', 'phone', 'orgName', 'category', 'regionId', 'address', 'tin', 'contactLink', 'description'];
function DetailsStep({ app, setApp, missing, onNext }) {
  const { t } = useTranslation();
  const toast = useToast();
  const regions = useRegions();
  const [v, setV] = useState(() => Object.fromEntries(DETAIL_FIELDS.map((k) => [k, app[k] ?? ''])));
  const [save, setSave] = useState('idle');
  const [errors, setErrors] = useState({});
  const [progress, setProgress] = useState(null);
  const dirty = useRef(new Set());
  const timer = useRef(null);
  const input = useRef(null);

  const flush = async () => {
    if (!dirty.current.size) return true;
    const body = {};
    dirty.current.forEach((k) => {
      const val = typeof v[k] === 'string' ? v[k].trim() : v[k];
      body[k] = val === '' ? (['firstName', 'lastName', 'phone'].includes(k) ? undefined : null) : val;
      if (body[k] === undefined) delete body[k];
    });
    dirty.current = new Set();
    setSave('saving');
    try {
      const res = await api.patch('/applications/me', body, { token: 'applicant' });
      setApp(res.application);
      setErrors({});
      setSave('saved');
      return true;
    } catch (err) {
      setErrors(Object.fromEntries((err.details?.fields || []).map((x) => [x.field, x.message])));
      setSave('error');
      if (!err.details?.fields) toast.show({ type: 'error', text: errorText(err, t) });
      return false;
    }
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (k) => (e) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    dirty.current.add(k);
    setSave('pending');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flushRef.current(), 900);
  };

  const upload = async (files) => {
    const list = Array.from(files || []);
    if (!list.length) return;
    if (app.documents.length + list.length > MAX_DOCS) { toast.show({ type: 'error', text: t('apply.tooManyDocs', { count: MAX_DOCS }) }); return; }
    const bad = list.find((file) => !DOC_TYPES.includes(file.type) || file.size > MAX_FILE);
    if (bad) { toast.show({ type: 'error', text: t('apply.badDoc', { name: bad.name }) }); return; }
    const form = new FormData();
    list.forEach((file) => form.append('files', file));
    setProgress(0);
    try {
      const res = await uploadWithProgress(buildUrl('/applications/me/documents'), {
        body: form, headers: { Authorization: `Bearer ${applicantToken.get()}`, 'Accept-Language': i18n.language }, onProgress: setProgress,
      });
      setApp(res.application);
    } catch (err) {
      toast.show({ type: 'error', text: errorText(err, t) });
    } finally {
      setProgress(null);
    }
  };
  const removeDoc = async (doc) => {
    try {
      const res = await api.del(`/applications/me/documents/${doc.id}`, { token: 'applicant' });
      setApp(res.application);
    } catch (err) {
      toast.show({ type: 'error', text: errorText(err, t) });
    }
  };

  const err = (k) => errors[k] || (missing?.includes(k) ? t('validation.required') : undefined);
  const SaveIcon = save === 'saving' || save === 'pending' ? CircleNotch : CloudCheck;
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-title1">{t('apply.detailsTitle')}</h1>
        <span role="status" className={cn('mt-2 inline-flex shrink-0 items-center gap-1 text-caption1', save === 'error' ? 'text-status-danger' : 'text-label-secondary')}>
          <SaveIcon size={14} className={save === 'saving' ? 'animate-spin' : ''} aria-hidden />
          {t(`apply.autosave.${save}`)}
        </span>
      </div>
      <p className="mt-2 text-callout text-label-secondary">{t('apply.detailsBody')}</p>
      {app.status === 'needs_info' && app.moderatorComment && <Alert tone="warning" className="mt-5" title={t('apply.moderatorAsks')}>{app.moderatorComment}</Alert>}
      <div className="mt-6 flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label={t('apply.firstName')} required value={v.firstName} onChange={change('firstName')} error={err('firstName')} />
          <Input label={t('apply.lastName')} required value={v.lastName} onChange={change('lastName')} error={err('lastName')} />
        </div>
        <Input label={t('apply.phone')} type="tel" required value={v.phone} onChange={change('phone')} error={err('phone')} />
        <Input label={app.applicantType === 'guide' ? t('apply.orgNameGuide') : t('apply.orgName')} required maxLength={200} value={v.orgName} onChange={change('orgName')} error={err('orgName')} />
        <Input label={t('apply.category')} required maxLength={100} placeholder={t(`apply.categoryPh.${app.applicantType}`)} value={v.category} onChange={change('category')} error={err('category')} />
        <Select label={t('editor.region')} required placeholder={t('common.choose')} options={regionOptions(regions.data)} value={v.regionId || ''} onChange={change('regionId')} error={err('regionId')} />
        <Input label={t('apply.address')} required maxLength={300} value={v.address} onChange={change('address')} error={err('address')} />
        <div className="grid grid-cols-2 gap-3">
          <Input label={t('apply.tin')} inputMode="numeric" maxLength={20} value={v.tin} onChange={change('tin')} error={err('tin')} hint={t('apply.optional')} />
          <Input label={t('apply.contactLink')} maxLength={255} placeholder="t.me/…" value={v.contactLink} onChange={change('contactLink')} error={err('contactLink')} hint={t('apply.optional')} />
        </div>
        <Textarea label={t('apply.description')} rows={4} maxLength={DESCRIPTION_MAX} value={v.description} onChange={change('description')} error={err('description')} hint={`${(v.description || '').length}/${DESCRIPTION_MAX}`} />

        <section aria-labelledby="docs-title" className="rounded-lg border border-separator p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="docs-title" className="text-headline">{t('apply.documents', { count: app.documents.length })}</h2>
            <input ref={input} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="sr-only" tabIndex={-1} onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
            <Button size="s" variant="gray" icon={UploadSimple} loading={progress != null} disabled={app.documents.length >= MAX_DOCS} onClick={() => input.current?.click()}>{t('apply.addDocument')}</Button>
          </div>
          <p className="mt-1 text-caption1 text-label-secondary">{t('apply.docRules', { count: MAX_DOCS })}</p>
          {progress != null && <progress max={100} value={progress} className="mt-3 h-1.5 w-full accent-[var(--tint-fill)]" aria-label={t('media.uploading')} />}
          {err('documents') && <p role="alert" className="mt-2 text-caption1 text-status-danger">{t('apply.docRequired')}</p>}
          <ul className="mt-3 flex flex-col gap-2">
            {app.documents.map((d) => (
              <li key={d.id} className="flex items-center gap-3 rounded-md bg-bg-secondary px-3 py-2">
                <FileText size={20} className="text-label-secondary" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-subhead">{d.originalName}</span>
                <IconButton icon={Trash} label={t('common.remove')} onClick={() => removeDoc(d)} />
              </li>
            ))}
          </ul>
        </section>
        <Button size="l" block icon={ArrowRight} onClick={async () => { clearTimeout(timer.current); if (await flush()) onNext(); }}>{t('common.continue')}</Button>
      </div>
    </>
  );
}

/* R-04 — review & submit */
function ReviewStep({ app, onBack, onSubmitted, onIncomplete }) {
  const { t } = useTranslation();
  const toast = useToast();
  const regions = useRegions();
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);
  const region = regions.data?.find((r) => r.id === app.regionId)?.name || app.regionName;
  const submit = async () => {
    setBusy(true);
    try {
      const res = await api.post('/applications/me/submit', undefined, { token: 'applicant' });
      onSubmitted(res.application);
    } catch (err) {
      if (err.code === 'APPLICATION_INCOMPLETE') onIncomplete((err.details?.fields || []).map((x) => x.field));
      toast.show({ type: 'error', text: errorText(err, t) });
    } finally {
      setBusy(false);
    }
  };
  const resend = async () => {
    try {
      await api.post('/applications/resend-verification', undefined, { token: 'applicant' });
      setResent(true);
    } catch (err) {
      toast.show({ type: 'error', text: errorText(err, t) });
    }
  };
  const rows = [
    [t('applications.type'), t(`applicantType.${app.applicantType}`)],
    [t('apply.fullName'), `${app.firstName} ${app.lastName}`],
    [t('apply.phone'), app.phone],
    [t('auth.email'), app.email],
    [t('apply.orgName'), app.orgName],
    [t('apply.category'), app.category],
    [t('editor.region'), region],
    [t('apply.address'), app.address],
    [t('apply.tin'), app.tin],
    [t('apply.contactLink'), app.contactLink],
    [t('apply.documents', { count: app.documents.length }), app.documents.map((d) => d.originalName).join(', ')],
  ];
  return (
    <>
      <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-subhead font-semibold text-tint-text"><ArrowLeft size={16} aria-hidden />{t('apply.step.3')}</button>
      <h1 className="text-title1">{t('apply.reviewTitle')}</h1>
      <p className="mt-2 text-callout text-label-secondary">{t('apply.reviewBody')}</p>
      {!app.emailVerified && (
        <Alert tone="info" icon={EnvelopeSimple} className="mt-5" title={t('apply.verifyTitle')}>
          {t('apply.verifyBody', { email: app.email })}
          <button type="button" disabled={resent} onClick={resend} className="mt-1 block font-semibold underline disabled:no-underline disabled:opacity-60">{resent ? t('apply.resent') : t('apply.resend')}</button>
        </Alert>
      )}
      <dl className="mt-5 divide-y divide-separator rounded-lg border border-separator">
        {rows.map(([k, val]) => (
          <div key={k} className="grid grid-cols-[140px_minmax(0,1fr)] gap-3 px-4 py-2.5">
            <dt className="text-footnote text-label-secondary">{k}</dt>
            <dd className="break-words text-subhead">{val || <span className="text-label-tertiary">—</span>}</dd>
          </div>
        ))}
      </dl>
      <Button size="l" block className="mt-6" icon={PaperPlaneTilt} loading={busy} onClick={submit}>{app.status === 'needs_info' ? t('apply.resubmit') : t('apply.submit')}</Button>
    </>
  );
}

/* R-05 — submitted */
function DoneStep({ app }) {
  const { t } = useTranslation();
  return (
    <div className="text-center">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-status-success-bg text-status-success"><CheckCircle size={36} weight="fill" aria-hidden /></span>
      <h1 className="mt-5 text-title1">{t('apply.doneTitle')}</h1>
      <p className="mt-2 text-callout text-label-secondary">{t('apply.doneBody')}</p>
      <p className="mt-5 inline-block rounded-md bg-bg-secondary px-4 py-2 font-mono text-headline tracking-wider">{app.code}</p>
      <Button to="/apply/status" size="l" block className="mt-6">{t('apply.trackStatus')}</Button>
    </div>
  );
}

/** /apply — R-01 … R-05 (shell-less, two columns). */
export default function ApplyPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const mine = useMyApplication();
  const [step, setStep] = useState(1);
  const [type, setType] = useState('');
  const [app, setAppState] = useState(null);
  const [missing, setMissing] = useState(null);
  const [submitted, setSubmitted] = useState(null);
  const setApp = (a) => {
    setAppState(a);
    qc.setQueryData(['myApplication'], a);
  };

  useEffect(() => {
    if (!mine.data || app) return;
    setAppState(mine.data);
    if (['draft', 'needs_info'].includes(mine.data.status)) setStep(3);
  }, [mine.data, app]);
  useEffect(() => { if (mine.error?.status === 401) applicantToken.clear(); }, [mine.error]);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  if (applicantToken.get() && mine.isLoading) return <PublicLayout><div className="flex justify-center py-20"><Spinner size={28} /></div></PublicLayout>;
  if (mine.data && !['draft', 'needs_info'].includes(mine.data.status) && !submitted) return <Navigate to="/apply/status" replace />;

  const header = (
    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 lg:mx-auto lg:max-w-[560px]">
      <p className="text-subhead font-semibold">{t('apply.header')}</p>
      {!app && <p className="text-footnote text-label-secondary">{t('apply.haveAccount')} <Link to="/login" className="font-semibold text-tint-text hover:underline">{t('auth.submit')}</Link></p>}
    </div>
  );
  return (
    <PublicLayout header={header}>
      {!submitted && <Stepper step={step} />}
      {submitted ? <DoneStep app={submitted} />
        : step === 1 ? <TypeStep value={type} onNext={(v) => { setType(v); setStep(2); }} />
          : step === 2 && !app ? <AccountStep type={type || 'business'} onBack={() => setStep(1)} onDone={(a) => { setApp(a); setStep(3); }} />
            : step === 4 && app ? <ReviewStep app={app} onBack={() => setStep(3)} onSubmitted={(a) => { setApp(a); setSubmitted(a); }} onIncomplete={(fields) => { setMissing(fields); setStep(Math.min(...fields.map((x) => FIELD_STEP[x] || 3))); }} />
              : app ? <DetailsStep app={app} setApp={setApp} missing={missing} onNext={() => { setMissing(null); setStep(4); }} />
                : <TypeStep value={type} onNext={(v) => { setType(v); setStep(2); }} />}
      {app && !submitted && (
        <button type="button" className="mt-8 block w-full text-center text-footnote text-label-secondary hover:text-label-primary" onClick={() => { applicantToken.clear(); qc.removeQueries({ queryKey: ['myApplication'] }); navigate('/login'); }}>
          {t('apply.signOut')}
        </button>
      )}
    </PublicLayout>
  );
}
