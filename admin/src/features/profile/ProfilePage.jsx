import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { api, adminToken } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useFormat, useTr } from '../../lib/format';
import { LOCALES, LOCALE_NAMES, changeLocale } from '../../i18n';
import {
  Button, Card, Input, Select, Pill, Alert,
} from '../../ui';
import { useToast } from '../../ui/Toast';
import { PageHeader } from '../../components/Shell';
import { PasswordRules, passwordChecks } from '../../components/PasswordRules';

/** Own profile: PATCH /admin/auth/me and POST /admin/auth/password (returns a fresh token). */
export default function ProfilePage() {
  const { t } = useTranslation();
  const tr = useTr();
  const f = useFormat();
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const profile = useForm({ values: { fullName: user?.fullName || '', phone: user?.phone || '', locale: user?.locale || 'uz' } });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [pwError, setPwError] = useState(null);
  const [pwBusy, setPwBusy] = useState(false);

  const saveProfile = profile.handleSubmit(async (v) => {
    try {
      const res = await api.patch('/admin/auth/me', { fullName: v.fullName.trim(), phone: v.phone.trim() || null, locale: v.locale });
      qc.setQueryData(['me'], res.user);
      if (v.locale !== user.locale) changeLocale(v.locale);
      toast.show({ type: 'success', text: t('profile.saved') });
    } catch (err) {
      (err.details?.fields || []).forEach((x) => profile.setError(x.field, { message: x.message }));
      toast.show({ type: 'error', text: errorText(err, t) });
    }
  });
  const changePassword = async (e) => {
    e.preventDefault();
    setPwError(null);
    if (passwordChecks(pw.newPassword, user?.email).some((r) => !r.ok)) { setPwError({ local: true }); return; }
    setPwBusy(true);
    try {
      const res = await api.post('/admin/auth/password', pw);
      if (res.accessToken) adminToken.set(res.accessToken, adminToken.isRemembered());
      setPw({ currentPassword: '', newPassword: '' });
      toast.show({ type: 'success', text: t('profile.passwordChanged') });
    } catch (err) {
      setPwError(err);
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={t('profile.title')} subtitle={user?.email} />
      <div className="grid grid-cols-2 gap-5">
        <Card title={t('profile.details')}>
          <form onSubmit={saveProfile} className="flex flex-col gap-4">
            <Input label={t('apply.fullName')} required minLength={2} maxLength={150} error={profile.formState.errors.fullName?.message} {...profile.register('fullName', { required: true })} />
            <Input label={t('apply.phone')} type="tel" maxLength={30} error={profile.formState.errors.phone?.message} {...profile.register('phone')} />
            <Select label={t('shell.language')} options={LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l] }))} {...profile.register('locale')} />
            <Button type="submit" className="self-start" loading={profile.formState.isSubmitting}>{t('common.save')}</Button>
          </form>
        </Card>
        <div className="flex flex-col gap-5">
          <Card title={t('profile.roles')}>
            <ul className="flex flex-col gap-2">
              {(user?.roles || []).map((r) => (
                <li key={`${r.role}-${r.scopeId}`} className="flex items-center gap-2">
                  <Pill tone="tint">{t(`role.${r.role}`)}</Pill>
                  <span className="text-subhead text-label-secondary">{r.scopeName ? tr(r.scopeName) : t(`scope.${r.scopeType}`, { defaultValue: r.scopeType })}</span>
                </li>
              ))}
            </ul>
            {user?.lastLoginAt && <p className="mt-4 text-caption1 text-label-secondary">{t('profile.lastLogin', { date: f.dateTime(user.lastLoginAt) })}</p>}
          </Card>
          <Card title={t('profile.password')}>
            <form onSubmit={changePassword} className="flex flex-col gap-4">
              {pwError && !pwError.local && (
                <Alert tone="danger">
                  {errorText(pwError, t)}
                  {Array.isArray(pwError.details?.rules) && <ul className="mt-1 list-disc pl-4">{pwError.details.rules.map((r) => <li key={r}>{r}</li>)}</ul>}
                </Alert>
              )}
              <Input label={t('profile.currentPassword')} type="password" autoComplete="current-password" required value={pw.currentPassword} onChange={(e) => setPw((x) => ({ ...x, currentPassword: e.target.value }))} />
              <Input label={t('forgot.newPassword')} type="password" autoComplete="new-password" required value={pw.newPassword} onChange={(e) => setPw((x) => ({ ...x, newPassword: e.target.value }))} error={pwError?.local ? t('validation.weakPassword') : undefined} />
              <PasswordRules password={pw.newPassword} email={user?.email} />
              <p className="text-caption1 text-label-secondary">{t('profile.passwordHint')}</p>
              <Button type="submit" className="self-start" loading={pwBusy} disabled={!pw.currentPassword || !pw.newPassword}>{t('profile.changePassword')}</Button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
