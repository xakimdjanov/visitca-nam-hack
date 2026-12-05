import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Hourglass, ChatCircleText, CheckCircle, XCircle, ArrowCounterClockwise, PencilSimple, SignIn, EnvelopeSimple, Prohibit,
} from '@phosphor-icons/react';
import { api, applicantToken } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import {
  Button, Alert, Spinner, ConfirmDialog, Card,
} from '../../ui';
import { useToast } from '../../ui/Toast';
import { PublicLayout } from '../../components/PublicLayout';
import { Timeline } from '../../components/Timeline';
import { useMyApplication } from './shared';

const HERO = {
  draft: { icon: PencilSimple, tone: 'bg-fill-tertiary text-label-secondary' },
  submitted: { icon: Hourglass, tone: 'bg-status-info-bg text-status-info' },
  in_review: { icon: Hourglass, tone: 'bg-status-warning-bg text-status-warning' },
  needs_info: { icon: ChatCircleText, tone: 'bg-status-warning-bg text-status-warning' },
  approved: { icon: CheckCircle, tone: 'bg-status-success-bg text-status-success' },
  rejected: { icon: XCircle, tone: 'bg-status-danger-bg text-status-danger' },
  withdrawn: { icon: Prohibit, tone: 'bg-fill-tertiary text-label-secondary' },
};

/** /apply/status — R-06: status, timeline, moderator comment, next action. */
export default function ApplyStatusPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const mine = useMyApplication();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(null);
  const [resent, setResent] = useState(false);
  const app = mine.data;

  const signOut = () => {
    applicantToken.clear();
    qc.removeQueries({ queryKey: ['myApplication'] });
    navigate('/login', { replace: true });
  };
  const act = async (name) => {
    setBusy(name);
    try {
      const res = await api.post(`/applications/me/${name}`, undefined, { token: 'applicant' });
      qc.setQueryData(['myApplication'], res.application);
      setConfirm(false);
      if (name === 'reapply') navigate('/apply');
      else toast.show({ type: 'success', text: t(`applyStatus.done.${name}`) });
    } catch (err) {
      toast.show({ type: 'error', text: errorText(err, t) });
    } finally {
      setBusy(null);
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

  if (!applicantToken.get() || mine.error?.status === 401) {
    return (
      <PublicLayout>
        <h1 className="text-title1">{t('applyStatus.title')}</h1>
        <p className="mt-2 text-callout text-label-secondary">{t('applyStatus.signInFirst')}</p>
        <Button to="/login" size="l" block className="mt-6" icon={SignIn}>{t('auth.submit')}</Button>
        <Button to="/apply" variant="plain" block className="mt-2">{t('auth.apply')}</Button>
      </PublicLayout>
    );
  }
  if (mine.isLoading) return <PublicLayout><div className="flex justify-center py-20"><Spinner size={28} /></div></PublicLayout>;
  if (mine.error) return <PublicLayout><Alert tone="danger">{errorText(mine.error, t)}</Alert></PublicLayout>;

  const hero = HERO[app.status] || HERO.submitted;
  const HeroIcon = hero.icon;
  return (
    <PublicLayout>
      <div className="flex items-center gap-4">
        <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${hero.tone}`}><HeroIcon size={30} weight="fill" aria-hidden /></span>
        <div>
          <p className="font-mono text-footnote text-label-secondary">{app.code}</p>
          <h1 className="text-title1">{t(`applyStatus.state.${app.status}`)}</h1>
        </div>
      </div>
      <p className="mt-3 text-callout text-label-secondary">{t(`applyStatus.body.${app.status}`, { date: f.date(app.reapplyAvailableAt) })}</p>

      {app.status === 'needs_info' && app.moderatorComment && <Alert tone="warning" className="mt-5" title={t('apply.moderatorAsks')}>{app.moderatorComment}</Alert>}
      {app.status === 'rejected' && app.rejectionReason && <Alert tone="danger" className="mt-5" title={t('applyStatus.reason')}>{app.rejectionReason}</Alert>}
      {!app.emailVerified && app.status !== 'withdrawn' && (
        <Alert tone="info" icon={EnvelopeSimple} className="mt-5" title={t('apply.verifyTitle')}>
          {t('apply.verifyBody', { email: app.email })}
          <button type="button" disabled={resent} onClick={resend} className="mt-1 block font-semibold underline disabled:no-underline disabled:opacity-60">{resent ? t('apply.resent') : t('apply.resend')}</button>
        </Alert>
      )}

      <div className="mt-6 flex flex-col gap-2">
        {app.status === 'approved' && <Button size="l" block icon={SignIn} onClick={signOut}>{t('applyStatus.goConsole')}</Button>}
        {app.canEdit && <Button to="/apply" size="l" block icon={PencilSimple}>{app.status === 'needs_info' ? t('applyStatus.answer') : t('applyStatus.continue')}</Button>}
        {app.canReapply && <Button size="l" block icon={ArrowCounterClockwise} loading={busy === 'reapply'} onClick={() => act('reapply')}>{t('applyStatus.reapply')}</Button>}
        {app.canWithdraw && <Button variant="plain" block onClick={() => setConfirm(true)}>{t('applyStatus.withdraw')}</Button>}
      </div>

      {app.events?.length > 0 && (
        <Card title={t('applications.history')} className="mt-8">
          <Timeline events={app.events} />
        </Card>
      )}
      <div className="mt-6 flex justify-between text-footnote">
        <Link to="/login" onClick={(e) => { e.preventDefault(); signOut(); }} className="text-label-secondary hover:text-label-primary">{t('apply.signOut')}</Link>
        <button type="button" onClick={() => mine.refetch()} className="font-semibold text-tint-text">{t('common.refresh')}</button>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => act('withdraw')} loading={busy === 'withdraw'} title={t('applyStatus.withdrawTitle')} body={t('applyStatus.withdrawBody')} confirmLabel={t('applyStatus.withdraw')} />
    </PublicLayout>
  );
}
