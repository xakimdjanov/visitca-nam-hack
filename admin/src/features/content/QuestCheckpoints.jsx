import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, PencilSimple, Trash, QrCode } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { useTr } from '../../lib/format';
import {
  Button, Card, Dialog, ConfirmDialog, Input, Select, Checkbox, Pill, StatusPill, IconButton,
} from '../../ui';
import { useToast } from '../../ui/Toast';
import { ENUMS, toI18n, fromI18n } from './config';
import { LocationPicker } from './fields';

function CheckpointDialog({ quest, checkpoint, onClose, nextSequence }) {
  const { t } = useTranslation();
  const tr = useTr();
  const qc = useQueryClient();
  const toast = useToast();
  const [v, setV] = useState(() => ({
    locationId: checkpoint?.locationId || null,
    sequence: checkpoint?.sequence ?? nextSequence,
    points: checkpoint?.points ?? 50,
    taskType: checkpoint?.taskType || 'qr',
    hint: fromI18n(checkpoint?.hint),
    isRequired: checkpoint?.isRequired ?? true,
    isActive: checkpoint?.isActive ?? true,
  }));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const submit = async () => {
    if (!v.locationId) { setErrors({ locationId: t('validation.required') }); return; }
    setBusy(true);
    const body = {
      locationId: v.locationId, sequence: Number(v.sequence), points: Number(v.points), taskType: v.taskType, hint: toI18n(v.hint, !checkpoint), isRequired: v.isRequired, isActive: v.isActive,
    };
    if (body.hint === undefined) delete body.hint;
    try {
      if (checkpoint) await api.patch(`/admin/quests/${quest.id}/checkpoints/${checkpoint.id}`, body);
      else await api.post(`/admin/quests/${quest.id}/checkpoints`, body);
      await qc.invalidateQueries({ queryKey: ['content', 'quests', quest.id] });
      toast.show({ type: 'success', text: t('checkpoint.saved') });
      onClose();
    } catch (err) {
      setErrors(Object.fromEntries((err.details?.fields || []).map((f) => [f.field, f.message])));
      toast.show({ type: 'error', text: errorText(err, t) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={checkpoint ? t('checkpoint.edit') : t('checkpoint.add')}
      footer={<><Button variant="gray" onClick={onClose}>{t('common.cancel')}</Button><Button loading={busy} onClick={submit}>{t('common.save')}</Button></>}
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <LocationPicker value={v.locationId} onChange={set('locationId')} label={t('checkpoint.location')} required error={errors.locationId} initialLabel={checkpoint?.location ? tr(checkpoint.location.name) : undefined} />
        </div>
        <Input type="number" min={1} max={100} label={t('checkpoint.sequence')} value={v.sequence} onChange={set('sequence')} error={errors.sequence} />
        <Input type="number" min={0} max={10000} label={t('checkpoint.points')} value={v.points} onChange={set('points')} error={errors.points} />
        <Select label={t('checkpoint.taskType')} value={v.taskType} onChange={set('taskType')} options={ENUMS.taskTypes.map((k) => ({ value: k, label: t(`taskType.${k}`) }))} />
        <div className="flex flex-col justify-end gap-2 pb-1">
          <Checkbox label={t('checkpoint.required')} checked={v.isRequired} onChange={set('isRequired')} />
          <Checkbox label={t('checkpoint.active')} checked={v.isActive} onChange={set('isActive')} />
        </div>
        {['uz', 'ru', 'en'].map((l) => (
          <Input key={l} className="col-span-2" label={`${t('checkpoint.hint')} · ${l.toUpperCase()}`} value={v.hint[l]} onChange={(e) => setV((x) => ({ ...x, hint: { ...x.hint, [l]: e.target.value } }))} />
        ))}
      </div>
    </Dialog>
  );
}

/** C-07 checkpoints: CRUD + QR state per checkpoint (deletion only without check-ins). */
export function QuestCheckpoints({ quest, canWrite }) {
  const { t } = useTranslation();
  const tr = useTr();
  const qc = useQueryClient();
  const toast = useToast();
  const { can } = useAuth();
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const checkpoints = (quest.checkpoints || []).slice().sort((a, b) => a.sequence - b.sequence);
  const qr = useQuery({
    queryKey: ['qr', 'checkpoint'],
    queryFn: () => api.get('/admin/qr-tokens', { kind: 'checkpoint' }).then((r) => r.items),
    enabled: can('qr:manage'),
  });
  const qrFor = (cpId) => (qr.data || []).find((q) => q.targetId === cpId && q.state === 'active');

  const remove = async () => {
    setBusy(true);
    try {
      await api.del(`/admin/quests/${quest.id}/checkpoints/${removing.id}`);
      await qc.invalidateQueries({ queryKey: ['content', 'quests', quest.id] });
      qc.invalidateQueries({ queryKey: ['qr'] });
      toast.show({ type: 'success', text: t('checkpoint.removed') });
    } catch (err) {
      toast.show({ type: 'error', text: err.details?.reason === 'HAS_CHECK_INS' ? t('checkpoint.hasCheckIns') : errorText(err, t) });
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  };

  return (
    <Card
      title={t('checkpoint.title', { count: checkpoints.length })}
      actions={canWrite && <Button size="s" variant="gray" icon={Plus} onClick={() => setEditing('new')}>{t('checkpoint.add')}</Button>}
      bodyClassName="p-0"
    >
      {!checkpoints.length ? (
        <p className="px-5 py-6 text-subhead text-label-secondary">{t('checkpoint.empty')}</p>
      ) : (
        <table className="w-full text-subhead">
          <thead>
            <tr className="text-left text-caption1 uppercase tracking-wide text-label-secondary">
              <th scope="col" className="px-5 py-2 font-semibold">#</th>
              <th scope="col" className="py-2 font-semibold">{t('checkpoint.location')}</th>
              <th scope="col" className="py-2 font-semibold">{t('checkpoint.points')}</th>
              <th scope="col" className="py-2 font-semibold">{t('checkpoint.state')}</th>
              <th scope="col" className="py-2 font-semibold">QR</th>
              <th scope="col" className="py-2"><span className="sr-only">{t('common.actions')}</span></th>
            </tr>
          </thead>
          <tbody>
            {checkpoints.map((cp) => {
              const code = qrFor(cp.id);
              return (
                <tr key={cp.id} className="border-t border-separator">
                  <td className="tnum px-5 py-2.5 font-semibold">{cp.sequence}</td>
                  <td className="py-2.5">
                    <p className="font-medium">{tr(cp.location?.name) || '—'}</p>
                    {cp.location && cp.location.status !== 'published' && <StatusPill status={cp.location.status} className="mt-0.5" />}
                  </td>
                  <td className="tnum py-2.5">{cp.points}</td>
                  <td className="py-2.5">
                    <div className="flex flex-wrap gap-1">
                      <Pill tone={cp.isActive ? 'success' : 'neutral'} dot>{cp.isActive ? t('checkpoint.active') : t('checkpoint.inactive')}</Pill>
                      {!cp.isRequired && <Pill>{t('checkpoint.optional')}</Pill>}
                    </div>
                  </td>
                  <td className="py-2.5">
                    {code ? <span className="font-mono text-footnote">{code.shortCode}</span> : <Pill tone="warning">{t('checkpoint.noQr')}</Pill>}
                  </td>
                  <td className="py-2.5 pr-3 text-right">
                    {can('qr:manage') && <IconButton icon={QrCode} label={t('checkpoint.manageQr')} to={`/qr?targetId=${cp.id}&kind=checkpoint`} />}
                    {canWrite && <IconButton icon={PencilSimple} label={t('common.edit')} onClick={() => setEditing(cp)} />}
                    {canWrite && <IconButton icon={Trash} label={t('common.delete')} onClick={() => setRemoving(cp)} />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {editing && <CheckpointDialog quest={quest} checkpoint={editing === 'new' ? null : editing} nextSequence={(checkpoints.at(-1)?.sequence || 0) + 1} onClose={() => setEditing(null)} />}
      <ConfirmDialog open={Boolean(removing)} onClose={() => setRemoving(null)} onConfirm={remove} loading={busy} title={t('checkpoint.removeTitle')} body={t('checkpoint.removeBody')} confirmLabel={t('common.delete')} />
      {!can('qr:manage') ? null : <p className="border-t border-separator px-5 py-3 text-caption1 text-label-secondary">{t('checkpoint.qrHint')} <Link to="/qr" className="font-semibold text-tint-text">{t('nav.qr')}</Link></p>}
    </Card>
  );
}
