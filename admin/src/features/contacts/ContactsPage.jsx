import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Trash } from '@phosphor-icons/react';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import {
  Button, Card, IconButton, Input, Select, Skeleton, Toggle, ConfirmDialog, useToast,
} from '../../ui';
import { PageHeader } from '../../components/Shell';

const CATEGORIES = ['tourism_office', 'emergency', 'taxi', 'tour_operator', 'other'];
const EMPTY = { category: 'tourism_office', nameUz: '', nameRu: '', nameEn: '', phone: '', url: '' };

/** Foydali raqamlar — GET/POST/PATCH/DELETE /admin/contacts (contacts:manage); guests see GET /contacts. */
export default function ContactsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [removing, setRemoving] = useState(null);
  const q = useQuery({ queryKey: ['admin-contacts'], queryFn: () => api.get('/admin/contacts') });
  const done = () => qc.invalidateQueries({ queryKey: ['admin-contacts'] });
  const fail = (err) => toast.show({ type: 'error', text: errorText(err, t) });

  const create = useMutation({
    mutationFn: () => api.post('/admin/contacts', {
      category: form.category,
      name: Object.fromEntries([['uz', form.nameUz], ['ru', form.nameRu], ['en', form.nameEn]].filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()])),
      phone: form.phone.trim() || null,
      url: form.url.trim() || null,
    }),
    onSuccess: () => { setForm(EMPTY); done(); toast.show({ type: 'success', text: t('contacts.saved') }); },
    onError: fail,
  });
  const toggle = useMutation({ mutationFn: (c) => api.patch(`/admin/contacts/${c.id}`, { isActive: !c.isActive }), onSuccess: done, onError: fail });
  const remove = useMutation({ mutationFn: (c) => api.del(`/admin/contacts/${c.id}`), onSuccess: () => { setRemoving(null); done(); }, onError: fail });

  const items = q.data?.items || [];
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('nav.contacts')} subtitle={t('contacts.subtitle')} />
      <Card title={t('contacts.add')}>
        <form className="grid gap-3 md:grid-cols-3" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
          <Select label={t('contacts.category')} value={form.category} onChange={set('category')} options={CATEGORIES.map((c) => ({ value: c, label: t(`contacts.cat.${c}`) }))} />
          <Input label={`${t('contacts.name')} (UZ)`} value={form.nameUz} onChange={set('nameUz')} required />
          <Input label={`${t('contacts.name')} (RU)`} value={form.nameRu} onChange={set('nameRu')} />
          <Input label={`${t('contacts.name')} (EN)`} value={form.nameEn} onChange={set('nameEn')} />
          <Input label={t('contacts.phone')} value={form.phone} onChange={set('phone')} placeholder="+998 90 123 45 67" />
          <Input label={t('contacts.url')} value={form.url} onChange={set('url')} placeholder="https://" />
          <div className="md:col-span-3">
            <Button type="submit" icon={Plus} loading={create.isPending} disabled={!form.nameUz.trim() || (!form.phone.trim() && !form.url.trim())}>{t('contacts.add')}</Button>
          </div>
        </form>
      </Card>
      {q.isLoading ? <Skeleton className="h-40" /> : CATEGORIES.filter((c) => items.some((i) => i.category === c)).map((c) => (
        <Card key={c} title={t(`contacts.cat.${c}`)} bodyClassName="p-0">
          {items.filter((i) => i.category === c).map((i) => (
            <div key={i.id} className="flex min-h-[56px] items-center gap-4 border-t border-stroke px-5 py-2 first:border-t-0">
              <div className="min-w-0 flex-1">
                <p className="text-subhead">{i.name?.uz || i.name?.ru || i.name?.en}</p>
                <p className="text-caption1 text-label-secondary">{i.phone || i.url}</p>
              </div>
              <Toggle checked={i.isActive} onChange={() => toggle.mutate(i)} label={t('contacts.active')} />
              <IconButton icon={Trash} label={t('common.delete', { defaultValue: 'O‘chirish' })} onClick={() => setRemoving(i)} />
            </div>
          ))}
        </Card>
      ))}
      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => remove.mutate(removing)}
        loading={remove.isPending}
        title={t('contacts.removeTitle')}
        body={removing ? (removing.name?.uz || '') : ''}
        confirmLabel={t('common.delete', { defaultValue: 'O‘chirish' })}
      />
    </div>
  );
}
