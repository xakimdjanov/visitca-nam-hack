import { useTranslation } from 'react-i18next';
import { CheckCircle, Circle } from '@phosphor-icons/react';
import { cn } from '../lib/cn';

/** Live password rules — same as backend assertStrongPassword (min 10, upper+lower, digit/symbol, not the email). */
export function passwordChecks(password, email) {
  const pw = password || '';
  const local = email ? email.split('@')[0].toLowerCase() : '';
  return [
    { key: 'length', ok: pw.length >= 10 && pw.length <= 128 },
    { key: 'case', ok: /\p{Lu}/u.test(pw) && /\p{Ll}/u.test(pw) },
    { key: 'digit', ok: /[\d\p{P}\p{S}]/u.test(pw) },
    { key: 'email', ok: !(local.length >= 3 && pw.toLowerCase().includes(local)) },
  ];
}

export function PasswordRules({ password, email }) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-1" aria-label={t('password.rulesTitle')}>
      {passwordChecks(password, email).map((r) => (
        <li key={r.key} className={cn('flex items-center gap-2 text-footnote', r.ok ? 'text-status-success' : 'text-label-secondary')}>
          {r.ok ? <CheckCircle size={16} weight="fill" aria-hidden /> : <Circle size={16} aria-hidden />}
          {t(`password.${r.key}`)}
          <span className="sr-only">{r.ok ? t('password.ok') : t('password.notYet')}</span>
        </li>
      ))}
    </ul>
  );
}
