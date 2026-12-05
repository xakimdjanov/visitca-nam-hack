import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { MagnifyingGlass, Plus, PencilSimple, DotsThree, Info, Prohibit, ArrowCounterClockwise, LockOpen, EnvelopeSimple } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat } from '../../lib/format';
import { useAuth } from '../../lib/auth';
import {
  Button, Chip, DataTable, Dialog, Input, Pill, Select, StatusPill, useToast, ConfirmDialog,
} from '../../ui';
import { PageHeader } from '../../components/Shell';
import { useRegions, regionOptions } from '../content/fields';
import { features } from '../../config/features';
import { FestivalSelect } from '../festivalOps/shared';

export const ROLES = ['super_admin', 'moderator', 'regional_admin', 'gov_viewer', 'organizer', 'partner', 'guide', ...(features.festivalZones ? ['zone_operator', 'support_operator'] : [])];
const ROLE_SCOPE = {
  super_admin: 'global', moderator: 'global', gov_viewer: 'global', regional_admin: 'region', organizer: 'partner', partner: 'partner', guide: 'partner', zone_operator: 'festival', support_operator: 'festival',
};
const ROLE_TONE = { super_admin: 'tint', moderator: 'info', organizer: 'warning' };

const initials = (s) => (s || '?').replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function useStaff() {
  return useQuery({ queryKey: ['staff'], queryFn: () => api.get('/admin/staff', { limit: 100 }) });
}

/** Role + scope sheet (create or edit). Scope options are real: regions from /regions, partners from existing role scopes. */
function StaffDialog({ open, onClose, member, partnerOptions }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { show: toast } = useToast();
  const regions = useRegions();
  const role0 = member?.roles?.[0];
  const [v, setV] = useState(() => ({
    email: member?.email || '', fullName: member?.fullName || '', phone: member?.phone || '', position: member?.position || '',
    role: role0?.role || 'moderator', scopeId: role0?.scopeId || '', zoneIds: member?.zoneIds || [],
  }));
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value, ...((k === 'role' || k === 'scopeId') && { zoneIds: [] }), ...(k === 'role' && { scopeId: '' }) }));
  const zoneOp = v.role === 'zone_operator';
  const festivalZones = useQuery({ queryKey: ['ops-zones', v.scopeId], queryFn: () => api.get(`/admin/festivals/${v.scopeId}/zones`), enabled: zoneOp && Boolean(v.scopeId) });
  const toggleZone = (id) => setV((s) => ({ ...s, zoneIds: s.zoneIds.includes(id) ? s.zoneIds.filter((z) => z !== id) : [...s.zoneIds, id] }));
  const scopeType = ROLE_SCOPE[v.role];
  const roles = [{ role: v.role, ...(scopeType !== 'global' && { scopeId: v.scopeId }) }];

  const save = useMutation({
    mutationFn: async () => {
      if (!member) return api.post('/admin/staff', { email: v.email.trim(), fullName: v.fullName.trim(), phone: v.phone || undefined, position: v.position || undefined, roles, ...(zoneOp && { zoneIds: v.zoneIds }) });
      const changed = role0?.role !== v.role || (role0?.scopeId || '') !== (v.scopeId || '') || member.roles.length !== 1;
      // roles first: moving an operator to another festival resets their zones on the server
      const res = changed ? await api.put(`/admin/staff/${member.id}/roles`, { roles }) : null;
      await api.patch(`/admin/staff/${member.id}`, { fullName: v.fullName.trim(), phone: v.phone || null, position: v.position || null, ...(zoneOp && { zoneIds: v.zoneIds }) });
      return res;
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['staff'] });
      toast(member ? t('staff.saved') : (res?.invite?.emailSent ? t('staff.invited') : t('staff.createdNoEmail')));
      onClose();
    },
    onError: (e) => setErr(errorText(e, t)),
  });
  const valid = v.fullName.trim().length >= 2 && (member || v.email.includes('@')) && (scopeType === 'global' || v.scopeId);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={member ? t('staff.edit') : t('staff.add')}
      footer={<><Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button><Button loading={save.isPending} disabled={!valid} onClick={() => { setErr(null); save.mutate(); }}>{t('common.save')}</Button></>}
    >
      <div className="flex flex-col gap-4">
        {err && <p role="alert" className="rounded-sm bg-status-danger-bg px-3 py-2 text-subhead text-status-danger">{err}</p>}
        {!member && <Input label={t('staff.email')} type="email" required value={v.email} onChange={set('email')} hint={t('staff.emailHint')} />}
        <Input label={t('staff.fullName')} required value={v.fullName} onChange={set('fullName')} />
        <div className="grid grid-cols-2 gap-3">
          <Input label={t('staff.phone')} value={v.phone} onChange={set('phone')} />
          <Input label={t('staff.position')} value={v.position} onChange={set('position')} />
        </div>
        <Select label={t('staff.role')} required value={v.role} onChange={set('role')} options={ROLES.map((r) => ({ value: r, label: t(`role.${r}`) }))} />
        {scopeType === 'region' && <Select label={t('staff.scopeRegion')} required placeholder={t('common.choose')} value={v.scopeId} onChange={set('scopeId')} options={regionOptions(regions.data)} />}
        {scopeType === 'festival' && <FestivalSelect label={t('staff.scopeFestival')} value={v.scopeId} onChange={(id) => set('scopeId')({ target: { value: id || '' } })} />}
        {zoneOp && v.scopeId && (
          <fieldset>
            <legend className="field-label">{t('staff.zones')}</legend>
            {festivalZones.data?.items?.length ? (
              <div className="flex flex-wrap gap-2">
                {festivalZones.data.items.map((z) => <Chip key={z.id} selected={v.zoneIds.includes(z.id)} onClick={() => toggleZone(z.id)}>{z.name}</Chip>)}
              </div>
            ) : <p className="text-footnote text-label-secondary">{festivalZones.isLoading ? t('common.loading') : t('staff.noZones')}</p>}
          </fieldset>
        )}
        {scopeType === 'partner' && (
          <Select label={t('staff.scopePartner')} required placeholder={t('common.choose')} value={v.scopeId} onChange={set('scopeId')} options={partnerOptions}
            hint={partnerOptions.length ? undefined : t('staff.noPartners')} />
        )}
        <p className="flex items-start gap-2 text-footnote text-label-secondary"><Info size={16} className="mt-0.5 shrink-0" aria-hidden />{member ? t('staff.auditNote') : t('staff.inviteNote')}</p>
      </div>
    </Dialog>
  );
}

function RowMenu({ member, self, onEdit }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { show: toast } = useToast();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const act = useMutation({
    mutationFn: (action) => api.post(`/admin/staff/${member.id}/${action}`),
    onSuccess: (_, action) => { qc.invalidateQueries({ queryKey: ['staff'] }); toast(t(`staff.done.${action}`)); setConfirm(false); },
    onError: (e) => toast({ text: errorText(e, t), type: 'error' }),
  });
  const items = [
    !self && member.status !== 'disabled' && { key: 'disable', icon: Prohibit, danger: true, onClick: () => setConfirm(true) },
    !self && member.status === 'disabled' && { key: 'enable', icon: ArrowCounterClockwise, onClick: () => act.mutate('enable') },
    member.lockedUntil && { key: 'unlock', icon: LockOpen, onClick: () => act.mutate('unlock') },
    member.status !== 'disabled' && { key: 'send-code', icon: EnvelopeSimple, onClick: () => act.mutate('send-code') },
  ].filter(Boolean);
  return (
    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
      <button type="button" aria-label={t('staff.edit')} onClick={onEdit} className="flex h-8 w-8 items-center justify-center rounded-full bg-fill-tertiary text-label-secondary hover:text-label-primary"><PencilSimple size={16} aria-hidden /></button>
      {items.length > 0 && (
        <div className="relative">
          <button type="button" aria-label={t('common.actions')} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex h-8 w-8 items-center justify-center rounded-full bg-fill-tertiary text-label-secondary hover:text-label-primary"><DotsThree size={18} weight="bold" aria-hidden /></button>
          {open && (
            <ul role="menu" className="absolute right-0 top-9 z-10 w-56 rounded-md border border-stroke bg-bg-primary p-1 shadow-e2" onMouseLeave={() => setOpen(false)}>
              {items.map((i) => (
                <li key={i.key}><button type="button" role="menuitem" disabled={act.isPending} onClick={() => { setOpen(false); i.onClick(); }} className={`flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-subhead hover:bg-fill-tertiary ${i.danger ? 'text-status-danger' : ''}`}><i.icon size={16} aria-hidden />{t(`staff.action.${i.key}`)}</button></li>
              ))}
            </ul>
          )}
        </div>
      )}
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => act.mutate('disable')} loading={act.isPending} title={t('staff.disableTitle', { name: member.fullName || member.email })} body={t('staff.disableBody')} confirmLabel={t('staff.action.disable')} />
    </div>
  );
}

/** C-14 · Foydalanuvchilar va rollar — /admin/staff (super admin only). */
export default function StaffPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const { user: me } = useAuth();
  const { data, isLoading, error, refetch } = useStaff();
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const [dialog, setDialog] = useState(null); // null | 'new' | member
  const all = useMemo(() => data?.items || [], [data]);
  const roleCount = (r) => all.filter((s) => s.roles.some((x) => x.role === r)).length;
  const rolesInUse = ROLES.filter((r) => roleCount(r) > 0);
  const needle = q.trim().toLowerCase();
  const items = all.filter((s) => (!role || s.roles.some((x) => x.role === role))
    && (!needle || (s.fullName || '').toLowerCase().includes(needle) || s.email.includes(needle)));
  const partnerOptions = useMemo(() => {
    const m = new Map();
    all.forEach((s) => s.roles.forEach((r) => { if (r.scopeType === 'partner' && r.scopeId) m.set(r.scopeId, r.scopeName || r.scopeId); }));
    return [...m].map(([value, label]) => ({ value, label }));
  }, [all]);

  const scopeText = (r) => (r.scopeType === 'global' ? t('staff.scopeGlobal') : `${t(`staff.scopeType.${r.scopeType}`)}: ${r.scopeName || '—'}`);
  const columns = [
    {
      id: 'user', header: t('staff.user'), accessorFn: (r) => r.fullName || r.email,
      cell: ({ row: { original: s } }) => (
        <div className="flex items-center gap-3">
          <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tint-bg text-caption1 font-semibold text-tint-text">{initials(s.fullName || s.email)}</span>
          <div className="min-w-0"><p className="truncate font-semibold">{s.fullName || '—'}</p><p className="truncate text-caption1 text-label-secondary">{s.email}</p></div>
        </div>
      ),
    },
    { id: 'role', header: t('staff.role'), enableSorting: false, cell: ({ row }) => <div className="flex flex-wrap gap-1">{row.original.roles.map((r) => <Pill key={`${r.role}${r.scopeId}`} tone={ROLE_TONE[r.role] || 'neutral'}>{t(`role.${r.role}`)}</Pill>)}</div> },
    { id: 'scope', header: t('staff.scope'), enableSorting: false, cell: ({ row }) => <div className="space-y-0.5">{row.original.roles.map((r) => <p key={`${r.role}${r.scopeId}`}>{scopeText(r)}</p>)}</div> },
    { id: 'last', header: t('staff.lastLogin'), accessorFn: (r) => r.lastLoginAt || '', cell: ({ getValue }) => <span className="tnum whitespace-nowrap">{getValue() ? f.relative(getValue()) : t('staff.never')}</span> },
    {
      id: 'status', header: t('table.status'), accessorKey: 'status',
      cell: ({ row: { original: s } }) => <div className="flex flex-wrap gap-1"><StatusPill status={s.status} />{s.lockedUntil && <Pill tone="danger">{t('staff.locked')}</Pill>}</div>,
    },
    { id: 'actions', header: t('staff.actions'), enableSorting: false, meta: { width: 110 }, cell: ({ row }) => <RowMenu member={row.original} self={row.original.id === me?.id} onEdit={() => setDialog(row.original)} /> },
  ];

  return (
    <>
      <PageHeader
        title={t('staff.title')}
        subtitle={data ? t('staff.subtitle', { count: data.total ?? all.length, roles: rolesInUse.length }) : undefined}
        actions={<Button size="l" icon={Plus} onClick={() => setDialog('new')}>{t('staff.add')}</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative w-64">
          <span className="sr-only">{t('common.search')}</span>
          <MagnifyingGlass size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-label-secondary" aria-hidden />
          <input type="search" className="search-input pl-9" placeholder={t('staff.searchPh')} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <Chip selected={!role} onClick={() => setRole('')} count={data ? all.length : undefined}>{t('common.all')}</Chip>
        {rolesInUse.map((r) => <Chip key={r} selected={role === r} onClick={() => setRole(role === r ? '' : r)} count={roleCount(r)}>{t(`role.${r}`)}</Chip>)}
      </div>
      <DataTable columns={columns} data={items} loading={isLoading} error={error && errorText(error, t)} onRetry={refetch} emptyTitle={t('staff.empty')} />
      <p className="mt-4 flex items-center gap-2 text-footnote text-label-secondary"><Info size={16} aria-hidden />{t('staff.footNote')}</p>
      {dialog && <StaffDialog open onClose={() => setDialog(null)} member={dialog === 'new' ? null : dialog} partnerOptions={partnerOptions} />}
    </>
  );
}
