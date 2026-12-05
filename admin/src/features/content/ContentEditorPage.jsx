import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  FloppyDisk, PaperPlaneTilt, CheckCircle, Archive, Trash, XCircle, FlagCheckered, Lightning, LightningSlash, WarningCircle, Check,
} from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useFormat, useTr } from '../../lib/format';
import { cn } from '../../lib/cn';
import {
  Button, StatusPill, Alert, ConfirmDialog, Dialog, Input, Skeleton, Pill,
} from '../../ui';
import { useToast } from '../../ui/Toast';
import { PageHeader } from '../../components/Shell';
import { RESOURCES, slugify, toI18n, emptyI18n } from './config';
import { SCHEMAS, toForm, toPayload, ResourceForm } from './forms';
import { features } from '../../config/features';
import {
  LangTabs, TrustSection, PriceSection, CoverField, SponsoredToggle, useUnsavedWarning,
} from './fields';
import { PhonePreview } from './PhonePreview';
import { QuestCheckpoints } from './QuestCheckpoints';

/** Applies backend VALIDATION_ERROR fields to the form ("hours[0].openTime" -> "hours.0.openTime"). */
function applyServerErrors(err, setError) {
  (err?.details?.fields || []).forEach((f) => {
    const path = String(f.field).replace(/\[(\d+)\]/g, '.$1');
    setError(path, { type: 'server', message: f.message });
  });
}

function CancelDialog({ open, onClose, onConfirm, loading }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState(emptyI18n());
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('editor.cancelFestival')}
      footer={(
        <>
          <Button variant="gray" onClick={onClose}>{t('common.back')}</Button>
          <Button variant="destructive" loading={loading} disabled={!reason.uz.trim()} onClick={() => onConfirm(toI18n(reason, true))}>{t('editor.cancelFestival')}</Button>
        </>
      )}
    >
      <p className="mb-4 text-subhead text-label-secondary">{t('editor.cancelBody')}</p>
      <div className="flex flex-col gap-3">
        {['uz', 'ru', 'en'].map((l) => (
          <Input key={l} label={`${t('editor.cancelReason')} · ${l.toUpperCase()}`} required={l === 'uz'} value={reason[l]} onChange={(e) => setReason((r) => ({ ...r, [l]: e.target.value }))} data-autofocus={l === 'uz' || undefined} />
        ))}
      </div>
    </Dialog>
  );
}

/** C-05 / C-06 / C-07 / H-02 editor — same pattern for all five resources. */
const WORKFLOW = ['draft', 'review', 'published'];

/** Workflow/Stepper (Figma C-05): Qoralama — Tekshiruvda — E’lon qilingan. */
function WorkflowStepper({ status }) {
  const { t } = useTranslation();
  const current = WORKFLOW.indexOf(status);
  return (
    <ol className="flex items-center gap-3" aria-label={t('table.status')}>
      {WORKFLOW.map((s, i) => (
        <li key={s} className="flex items-center gap-3" aria-current={i === current ? 'step' : undefined}>
          {i > 0 && <span aria-hidden className={cn('h-px w-8', i <= current ? 'bg-tint-fill' : 'bg-separator')} />}
          <span className={cn('flex h-6 w-6 items-center justify-center rounded-full text-caption1 font-semibold', i <= current ? 'bg-tint-fill text-on-tint' : 'bg-fill-tertiary text-label-secondary')}>
            {i < current ? <Check size={12} weight="bold" aria-hidden /> : i + 1}
          </span>
          <span className={cn('text-footnote', i === current ? 'font-semibold text-label-primary' : 'text-label-secondary')}>{t(`status.${s}`)}</span>
        </li>
      ))}
    </ol>
  );
}

export default function ContentEditorPage({ resource }) {
  const { id } = useParams();
  const isNew = !id;
  const { t } = useTranslation();
  const tr = useTr();
  const f = useFormat();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { can, scopeOf, hasRole } = useAuth();
  const canWrite = can(`${resource}:write`);
  const canPublish = can(`${resource}:publish`);
  const scopeId = resource === 'festivals' || resource === 'quests' ? (hasRole('organizer') ? scopeOf('organizer') : null) : (hasRole('partner', 'guide') ? scopeOf('partner', 'guide') : null);
  const [lang, setLang] = useState('uz');
  const [busy, setBusy] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [problems, setProblems] = useState(null);
  const slugTouched = useRef(!isNew);

  const query = useQuery({ queryKey: ['content', resource, id], queryFn: () => api.get(`/admin/${resource}/${id}`), enabled: !isNew });
  const entity = query.data;
  const festivals = useQuery({
    queryKey: ['content', 'festivals', 'options'],
    queryFn: () => api.get('/admin/festivals', { limit: 200 }).then((r) => r.items.map((x) => ({ id: x.id, label: tr(x.name) }))),
    enabled: resource === 'quests' && can('festivals:read'),
  });

  const methods = useForm({ resolver: zodResolver(SCHEMAS[resource]), defaultValues: toForm(resource, null), mode: 'onBlur' });
  const { handleSubmit, reset, setValue, setError, control, formState: { isDirty, errors, dirtyFields } } = methods;
  useEffect(() => { if (entity) reset(toForm(resource, entity)); }, [entity, reset, resource]);
  useUnsavedWarning(isDirty && canWrite);

  // slug follows the Uzbek name until edited by hand
  const nameUz = useWatch({ control, name: 'name.uz' });
  useEffect(() => { if (isNew && !slugTouched.current && nameUz != null) setValue('slug', slugify(nameUz)); }, [nameUz, isNew, setValue]);
  const nameAll = useWatch({ control, name: 'name' });
  const missing = useMemo(() => ({ uz: !nameAll?.uz, ru: !nameAll?.ru, en: !nameAll?.en }), [nameAll]);

  const status = entity?.status || 'draft';
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['content', resource] });
    qc.invalidateQueries({ queryKey: ['moderation'] });
  };

  const persist = async (values, next) => {
    const body = toPayload(resource, values, { isNew, canPublish, scopeId, sessionsDirty: Boolean(dirtyFields.sessions) });
    let saved = isNew ? await api.post(`/admin/${resource}`, body) : await api.patch(`/admin/${resource}/${id}`, body);
    if (next === 'submit' && saved.status === 'draft') saved = await api.post(`/admin/${resource}/${saved.id}/submit`);
    if (next === 'publish' && ['draft', 'review'].includes(saved.status)) saved = await api.post(`/admin/${resource}/${saved.id}/publish`);
    return saved;
  };

  const save = (next) => handleSubmit(async (values) => {
    const run = async () => {
      setConfirm(null);
      setBusy(next);
      try {
        const saved = await persist(values, next);
        invalidate();
        qc.setQueryData(['content', resource, saved.id], saved);
        reset(toForm(resource, saved));
        toast.show({ type: 'success', text: t(`editor.saved.${next}`) });
        if (isNew) navigate(`/${resource}/${saved.id}`, { replace: true });
      } catch (err) {
        applyServerErrors(err, setError);
        toast.show({ type: 'error', text: errorText(err, t) });
      } finally {
        setBusy(null);
      }
    };
    // partner editing published content -> backend moves it back to review: warn first (B4)
    if (!isNew && status === 'published' && !canPublish) setConfirm({ kind: 'republish', run });
    else run();
  }, () => toast.show({ type: 'error', text: t('editor.fixErrors') }))();

  const action = async (name, body, { done } = {}) => {
    setBusy(name);
    setProblems(null);
    try {
      const res = await api.post(`/admin/${resource}/${id}/${name}`, body);
      setConfirm(null);
      invalidate();
      qc.setQueryData(['content', resource, id], (old) => ({ ...old, ...res }));
      toast.show({ type: 'success', text: t(`editor.done.${name}`) });
      done?.();
    } catch (err) {
      setConfirm(null);
      if (Array.isArray(err.details?.problems)) setProblems(err.details.problems);
      toast.show({ type: 'error', text: errorText(err, t) });
    } finally {
      setBusy(null);
    }
  };
  const remove = async () => {
    setBusy('delete');
    try {
      await api.del(`/admin/${resource}/${id}`);
      invalidate();
      toast.show({ type: 'success', text: t('editor.done.delete') });
      navigate(`/${resource}`, { replace: true });
    } catch (err) {
      toast.show({ type: 'error', text: errorText(err, t) });
    } finally {
      setBusy(null);
      setConfirm(null);
    }
  };

  if (!isNew && query.isLoading) return <div className="flex flex-col gap-4"><Skeleton className="h-10 w-80" /><Skeleton className="h-64 w-full" /></div>;
  if (!isNew && query.error) return <Alert tone="danger" icon={WarningCircle}>{errorText(query.error, t)}</Alert>;

  const title = isNew ? t(`content.${resource}.new`) : tr(entity?.name) || t('common.untitled');
  const canSubmit = canWrite && (isNew || status === 'draft');
  const canPublishNow = canPublish && (isNew || ['draft', 'review'].includes(status));

  return (
    <FormProvider {...methods}>
      <PageHeader
        title={title}
        subtitle={[t(`nav.${resource}`), !isNew && t('editor.updated', { date: f.dateTime(entity.updatedAt) })].filter(Boolean).join(' · ')}
        actions={(
          <>
            {resource === 'quests' && !isNew && <Pill tone={entity.isActive ? 'success' : 'neutral'} dot>{entity.isActive ? t('quest.active') : t('quest.inactive')}</Pill>}
            {resource === 'festivals' && !isNew && features.festivalZones && can('control:read') && <Button size="s" variant="gray" to={`/festivals/${id}/control`}>{t('nav.control')}</Button>}
            {resource === 'festivals' && !isNew && features.festivalZones && can('zones:manage') && <Button size="s" variant="gray" to={`/festivals/${id}/zones`}>{t('fops.zones.title')}</Button>}
            {WORKFLOW.includes(status || 'draft') ? <WorkflowStepper status={status || 'draft'} /> : <StatusPill status={status} />}
          </>
        )}
      />
      {Object.keys(errors).length > 0 && <Alert tone="danger" icon={WarningCircle} className="mb-4">{t('editor.fixErrors')}</Alert>}
      {!canWrite && <Alert tone="info" className="mb-4">{t('editor.readOnly')}</Alert>}
      {status === 'draft' && entity?.lastRejection && (
        <Alert tone="warning" icon={WarningCircle} className="mb-4" title={t('editor.rejectedTitle', { name: entity.lastRejection.by?.name || '—', date: f.dateTime(entity.lastRejection.at) })}>{entity.lastRejection.reason}</Alert>
      )}
      {status === 'cancelled' && entity?.cancelReason && <Alert tone="danger" className="mb-4" title={t('editor.cancelledTitle')}>{tr(entity.cancelReason)}</Alert>}
      {problems && (
        <Alert tone="warning" icon={WarningCircle} className="mb-4" title={t('quest.activationProblems')}>
          <ul className="list-disc pl-4">{problems.map((p) => <li key={p}>{t(`quest.problem.${p}`, { defaultValue: p })}</li>)}</ul>
        </Alert>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-8 pb-24">
        <div className="min-w-0">
        <form onSubmit={(e) => { e.preventDefault(); save('draft'); }} noValidate>
          <fieldset disabled={!canWrite} className="editor-sections flex min-w-0 flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <LangTabs value={lang} onChange={setLang} missing={missing} />
              <p className="text-caption1 text-label-secondary">{t('editor.uzRequired')}</p>
            </div>
            <div onInput={(e) => { if (e.target.name === 'slug') slugTouched.current = true; }}>
              <div className="flex flex-col gap-5">
                <ResourceForm resource={resource} lang={lang} entity={entity} festivals={festivals.data} />
              </div>
            </div>
            <div className="card flex flex-col gap-4 p-5">
              <CoverField entity={entity?.id ? { type: RESOURCES[resource].entityType, id: entity.id } : null} />
              {canPublish && <SponsoredToggle />}
            </div>
            {resource !== 'quests' && <PriceSection />}
            <TrustSection />
          </fieldset>
        </form>
        {resource === 'quests' && !isNew && <div className="mt-5"><QuestCheckpoints quest={entity} canWrite={canWrite} /></div>}
        </div>
        <PhonePreview resource={resource} lang={lang} entity={entity} />
      </div>

      {/* sticky footer bar (C-05) */}
      <div className="fixed bottom-0 left-[264px] right-0 z-30 flex items-center gap-3 border-t border-stroke bg-white/95 px-8 py-3 backdrop-blur">
        <div className="flex min-w-0 flex-1 items-center gap-3 text-footnote text-label-secondary">
          {isDirty ? <span className="font-semibold text-status-warning">{t('editor.unsaved')}</span> : !isNew && <span>{t('editor.allSaved')}</span>}
        </div>
        {!isNew && canPublish && !['archived'].includes(status) && (
          <Button variant="gray" icon={Archive} onClick={() => setConfirm({ kind: 'archive' })}>{t('editor.archive')}</Button>
        )}
        {!isNew && canWrite && status === 'draft' && (
          <Button variant="destructive-tinted" icon={Trash} onClick={() => setConfirm({ kind: 'delete' })}>{t('common.delete')}</Button>
        )}
        {!isNew && resource === 'festivals' && status === 'published' && canWrite && (
          <>
            <Button variant="gray" icon={FlagCheckered} onClick={() => setConfirm({ kind: 'finish' })}>{t('editor.finish')}</Button>
            <Button variant="destructive-tinted" icon={XCircle} onClick={() => setConfirm({ kind: 'cancel' })}>{t('editor.cancelFestival')}</Button>
          </>
        )}
        {!isNew && resource === 'quests' && status === 'published' && canWrite && (
          entity.isActive
            ? <Button variant="gray" icon={LightningSlash} loading={busy === 'deactivate'} onClick={() => setConfirm({ kind: 'deactivate' })}>{t('quest.deactivate')}</Button>
            : <Button variant="tinted" icon={Lightning} loading={busy === 'activate'} onClick={() => action('activate')}>{t('quest.activate')}</Button>
        )}
        {canWrite && (
          <Button variant={canSubmit || canPublishNow ? 'gray' : 'filled'} icon={FloppyDisk} loading={busy === 'draft'} disabled={Boolean(busy) && busy !== 'draft'} onClick={() => save('draft')}>
            {isNew || status === 'draft' ? t('editor.saveDraft') : t('common.save')}
          </Button>
        )}
        {canSubmit && !canPublish && (
          <Button icon={PaperPlaneTilt} loading={busy === 'submit'} disabled={Boolean(busy) && busy !== 'submit'} onClick={() => save('submit')}>{t('editor.submitReview')}</Button>
        )}
        {canSubmit && canPublish && (
          <Button variant="tinted" icon={PaperPlaneTilt} loading={busy === 'submit'} disabled={Boolean(busy) && busy !== 'submit'} onClick={() => save('submit')}>{t('editor.submitReview')}</Button>
        )}
        {canPublishNow && (
          <Button icon={CheckCircle} loading={busy === 'publish'} disabled={Boolean(busy) && busy !== 'publish'} onClick={() => save('publish')}>{t('editor.publish')}</Button>
        )}
      </div>

      <ConfirmDialog open={confirm?.kind === 'republish'} onClose={() => setConfirm(null)} onConfirm={() => confirm.run()} title={t('editor.republishTitle')} body={t('editor.republishBody')} confirmLabel={t('common.save')} destructive={false} loading={Boolean(busy)} />
      <ConfirmDialog open={confirm?.kind === 'archive'} onClose={() => setConfirm(null)} onConfirm={() => action('archive')} title={t('editor.archiveTitle')} body={t('editor.archiveBody')} confirmLabel={t('editor.archive')} loading={busy === 'archive'} />
      <ConfirmDialog open={confirm?.kind === 'delete'} onClose={() => setConfirm(null)} onConfirm={remove} title={t('editor.deleteTitle')} body={t('editor.deleteBody')} confirmLabel={t('common.delete')} loading={busy === 'delete'} />
      <ConfirmDialog open={confirm?.kind === 'finish'} onClose={() => setConfirm(null)} onConfirm={() => action('finish')} title={t('editor.finishTitle')} body={t('editor.finishBody')} confirmLabel={t('editor.finish')} destructive={false} loading={busy === 'finish'} />
      <ConfirmDialog open={confirm?.kind === 'deactivate'} onClose={() => setConfirm(null)} onConfirm={() => action('deactivate')} title={t('quest.deactivateTitle')} body={t('quest.deactivateBody')} confirmLabel={t('quest.deactivate')} loading={busy === 'deactivate'} />
      {confirm?.kind === 'cancel' && <CancelDialog open onClose={() => setConfirm(null)} loading={busy === 'cancel'} onConfirm={(reason) => action('cancel', { reason })} />}
    </FormProvider>
  );
}
