import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  FileText, CheckCircle, ChatCircleText, XCircle, WarningCircle, ArrowSquareOut,
} from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import {
  Button, Card, StatusPill, Pill, Alert, Skeleton, Dialog, Select, Textarea,
} from '../../ui';
import { useToast } from '../../ui/Toast';
import { PageHeader } from '../../components/Shell';
import { Timeline } from '../../components/Timeline';
import { useRegions, regionOptions } from '../content/fields';

const DEFAULT_ROLE = { business: 'partner', agency: 'partner', guide: 'guide', organizer: 'organizer' };
const fmtSize = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

function Row({ label, value }) {
  return (
    <div className="grid grid-cols-[180px_minmax(0,1fr)] gap-3 py-2">
      <dt className="text-footnote text-label-secondary">{label}</dt>
      <dd className="break-words text-subhead">{value || <span className="text-label-tertiary">—</span>}</dd>
    </div>
  );
}

function DecisionDialog({ kind, app, onClose, onDone }) {
  const { t } = useTranslation();
  const toast = useToast();
  const regions = useRegions();
  const [role, setRole] = useState(DEFAULT_ROLE[app.applicantType]);
  const [regionId, setRegionId] = useState(app.regionId || '');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = kind === 'approve' ? { role, ...(regionId && { regionId }) } : kind === 'request-info' ? { comment: text.trim() } : { reason: text.trim() };
      const res = await api.post(`/admin/applications/${app.id}/${kind}`, body);
      toast.show({ type: 'success', text: t(`applications.done.${kind}`) });
      onDone(res);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const needsText = kind !== 'approve';
  return (
    <Dialog
      open
      onClose={onClose}
      title={t(`applications.action.${kind}`)}
      footer={(
        <>
          <Button variant="gray" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant={kind === 'reject' ? 'destructive' : 'filled'} loading={busy} disabled={needsText && text.trim().length < 3} onClick={submit}>{t(`applications.action.${kind}`)}</Button>
        </>
      )}
    >
      {error && <Alert tone="danger" className="mb-4">{errorText(error, t)}</Alert>}
      {kind === 'approve' ? (
        <div className="flex flex-col gap-4">
          <p className="text-subhead text-label-secondary">{t('applications.approveBody')}</p>
          <Select label={t('applications.role')} value={role} onChange={(e) => setRole(e.target.value)} options={['partner', 'guide', 'organizer'].map((r) => ({ value: r, label: t(`role.${r}`) }))} />
          <Select label={t('editor.region')} placeholder={t('common.notSet')} value={regionId} onChange={(e) => setRegionId(e.target.value)} options={regionOptions(regions.data)} />
        </div>
      ) : (
        <Textarea
          label={kind === 'reject' ? t('applications.rejectReason') : t('applications.infoComment')}
          hint={kind === 'reject' ? t('applications.rejectHint') : t('applications.infoHint')}
          required
          rows={5}
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          data-autofocus
        />
      )}
    </Dialog>
  );
}

/** C-17 detail — opening it moves `submitted` -> `in_review` (POST /review). */
export default function ApplicationDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const toast = useToast();
  const { can } = useAuth();
  const canReview = can('applications:review');
  const [decision, setDecision] = useState(null);
  const reviewed = useRef(false);
  const query = useQuery({ queryKey: ['applications', 'detail', id], queryFn: () => api.get(`/admin/applications/${id}`) });
  const app = query.data;

  useEffect(() => {
    if (!app || reviewed.current || !canReview || app.status !== 'submitted') return;
    reviewed.current = true;
    api.post(`/admin/applications/${id}/review`).then((res) => {
      qc.setQueryData(['applications', 'detail', id], res);
      qc.invalidateQueries({ queryKey: ['applications', 'list'] });
      qc.invalidateQueries({ queryKey: ['applications', 'badge'] });
    }).catch(() => {});
  }, [app, id, canReview, qc]);

  const openDocument = async (doc) => {
    const win = window.open('', '_blank');
    try {
      const blob = await api.blob(`/admin/applications/${id}/documents/${doc.id}`);
      const url = URL.createObjectURL(blob);
      if (win) win.location.href = url; else window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      win?.close();
      toast.show({ type: 'error', text: errorText(err, t) });
    }
  };

  if (query.isLoading) return <div className="flex flex-col gap-4"><Skeleton className="h-10 w-80" /><Skeleton className="h-72 w-full" /></div>;
  if (query.error) return <Alert tone="danger" icon={WarningCircle}>{errorText(query.error, t)}</Alert>;

  const open = ['submitted', 'in_review'].includes(app.status);
  return (
    <>
      <PageHeader
        title={app.orgName || `${app.firstName} ${app.lastName}`}
        subtitle={`${app.code} · ${t(`applicantType.${app.applicantType}`)}`}
        actions={(
          <>
            <StatusPill status={app.status} />
            {canReview && open && (
              <>
                <Button variant="destructive-tinted" icon={XCircle} onClick={() => setDecision('reject')}>{t('applications.action.reject')}</Button>
                <Button variant="gray" icon={ChatCircleText} onClick={() => setDecision('request-info')}>{t('applications.action.request-info')}</Button>
                <Button icon={CheckCircle} onClick={() => setDecision('approve')}>{t('applications.action.approve')}</Button>
              </>
            )}
          </>
        )}
      />
      {!canReview && <Alert tone="info" className="mb-5">{t('applications.readOnly')}</Alert>}
      {app.status === 'needs_info' && <Alert tone="warning" className="mb-5" title={t('applications.waitingApplicant')}>{app.moderatorComment}</Alert>}
      {app.status === 'rejected' && app.rejectionReason && <Alert tone="danger" className="mb-5" title={t('applications.rejectedTitle')}>{app.rejectionReason}</Alert>}
      <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-5">
        <div className="flex flex-col gap-5">
          <Card title={t('applications.org')}>
            <dl className="divide-y divide-separator">
              <Row label={t('apply.orgName')} value={app.orgName} />
              <Row label={t('apply.category')} value={app.category} />
              <Row label={t('editor.region')} value={app.region?.name || app.regionName} />
              <Row label={t('apply.address')} value={app.address} />
              <Row label={t('apply.tin')} value={app.tin && <span className="font-mono">{app.tin}</span>} />
              <Row label={t('apply.contactLink')} value={app.contactLink && <a href={/^https?:\/\//.test(app.contactLink) ? app.contactLink : `https://${app.contactLink}`} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-tint-text hover:underline">{app.contactLink}<ArrowSquareOut size={12} aria-hidden /></a>} />
              <Row label={t('apply.description')} value={app.description && <span className="whitespace-pre-line">{app.description}</span>} />
            </dl>
          </Card>
          <Card title={t('applications.applicant')}>
            <dl className="divide-y divide-separator">
              <Row label={t('apply.fullName')} value={`${app.firstName} ${app.lastName}`} />
              <Row label={t('apply.phone')} value={app.phone && <a href={`tel:${app.phone}`} className="text-tint-text">{app.phone}</a>} />
              <Row label={t('auth.email')} value={app.email && <span className="inline-flex items-center gap-2">{app.email}<Pill tone={app.emailVerified ? 'success' : 'warning'}>{app.emailVerified ? t('apply.emailVerified') : t('apply.emailNotVerified')}</Pill></span>} />
              <Row label={t('applications.submittedAt')} value={app.submittedAt && f.dateTime(app.submittedAt)} />
              <Row label={t('applications.resubmits')} value={String(app.resubmitCount ?? 0)} />
              {app.reviewedBy && <Row label={t('applications.reviewedBy')} value={app.reviewedBy.name} />}
            </dl>
          </Card>
          <Card title={t('apply.documents', { count: app.documents.length })} bodyClassName="p-0">
            {!app.documents.length ? <p className="px-5 py-5 text-subhead text-label-secondary">{t('apply.noDocuments')}</p> : (
              <ul className="divide-y divide-separator">
                {app.documents.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                    <FileText size={22} className="text-label-secondary" aria-hidden />
                    <span className="min-w-0 flex-1"><span className="block truncate text-subhead font-medium">{d.originalName}</span><span className="block text-caption1 text-label-secondary">{fmtSize(d.size)} · {f.date(d.createdAt)}</span></span>
                    <Button size="s" variant="gray" icon={ArrowSquareOut} onClick={() => openDocument(d)}>{t('applications.openDocument')}</Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <Card title={t('applications.history')}>
          <Timeline events={app.events} />
        </Card>
      </div>
      {decision && (
        <DecisionDialog
          kind={decision}
          app={app}
          onClose={() => setDecision(null)}
          onDone={(res) => {
            setDecision(null);
            if (res?.id) qc.setQueryData(['applications', 'detail', id], (old) => ({ ...old, ...res }));
            qc.invalidateQueries({ queryKey: ['applications'] });
          }}
        />
      )}
    </>
  );
}
