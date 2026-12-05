import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { UploadSimple, Trash, Image as ImageIcon, CalendarCheck, MagnifyingGlass, Check } from '@phosphor-icons/react';
import { adminToken, api, buildUrl, uploadWithProgress } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useAuth } from '../../lib/auth';
import { useTr, toLocalInput, fromLocalInput } from '../../lib/format';
import { useDebounced } from '../../lib/useDebounced';
import { cn } from '../../lib/cn';
import { Button, Input, Select, Textarea, Toggle, Card } from '../../ui';
import { useToast } from '../../ui/Toast';
import { ENUMS } from './config';

/** Language tabs shared by every i18n field of the editor (uz required). */
/** Content language chips (Figma C-05): selected = tinted + check; dot filled = has text, ring = missing. */
export function LangTabs({ value, onChange, missing }) {
  const { t } = useTranslation();
  return (
    <div role="radiogroup" aria-label={t('editor.language')} className="flex gap-2">
      {ENUMS.locales.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={value === l}
          onClick={() => onChange(l)}
          className={cn('inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-subhead font-semibold transition', value === l ? 'bg-tint-bg text-tint-text' : 'bg-fill-tertiary text-label-primary hover:bg-fill-secondary')}
        >
          {value === l && <Check size={14} weight="bold" aria-hidden />}
          {l.toUpperCase()}
          <span aria-label={missing?.[l] ? t('editor.langMissing') : undefined} className={cn('h-2 w-2 rounded-full', missing?.[l] ? 'border-[1.5px] border-current' : 'bg-current')} />
        </button>
      ))}
    </div>
  );
}

/** One multilingual field bound to `${name}.${lang}`. */
export function I18nField({ name, label, lang, multiline = false, rows = 4, required = false, maxLength }) {
  const { t } = useTranslation();
  const { register, formState: { errors } } = useFormContext();
  const err = errors?.[name]?.[lang]?.message || (lang === 'uz' && errors?.[name]?.message);
  const props = {
    label: <>{label} <span className="text-caption1 font-normal text-label-tertiary">· {lang.toUpperCase()}</span></>,
    required: required && lang === 'uz',
    error: err ? t(err, { defaultValue: err }) : undefined,
    maxLength,
    lang,
    ...register(`${name}.${lang}`),
  };
  return multiline ? <Textarea rows={rows} {...props} /> : <Input {...props} />;
}

export function useRegions() {
  return useQuery({ queryKey: ['regions'], queryFn: () => api.get('/regions', null, { token: false }).then((r) => r.items), staleTime: 60 * 60_000 });
}
export function regionOptions(items) {
  if (!items) return [];
  const byParent = new Map();
  items.forEach((r) => {
    const k = r.parentId || 'root';
    if (!byParent.has(k)) byParent.set(k, []);
    byParent.get(k).push(r);
  });
  const ids = new Set(items.map((r) => r.id));
  const roots = items.filter((r) => !r.parentId || !ids.has(r.parentId));
  const out = [];
  const walk = (r, depth) => {
    out.push({ value: r.id, label: `${'— '.repeat(depth)}${r.name}` });
    (byParent.get(r.id) || []).sort((a, b) => String(a.name).localeCompare(String(b.name))).forEach((c) => walk(c, depth + 1));
  };
  roots.forEach((r) => walk(r, 0));
  return out;
}

/** Controlled select — options load async, so the value must be re-applied once they arrive. */
export function AsyncSelect({ name, label, options, required, loading }) {
  const { t } = useTranslation();
  const { control, formState: { errors } } = useFormContext();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Select
          label={label}
          required={required}
          placeholder={loading ? t('common.loading') : required ? t('common.choose') : t('common.notSet')}
          options={options}
          value={field.value || ''}
          onChange={(e) => field.onChange(e.target.value)}
          onBlur={field.onBlur}
          error={errors?.[name]?.message && t(errors[name].message)}
        />
      )}
    />
  );
}

export function RegionSelect({ name = 'regionId', required = true }) {
  const { t } = useTranslation();
  const regions = useRegions();
  return <AsyncSelect name={name} label={t('editor.region')} required={required} loading={regions.isLoading} options={regionOptions(regions.data)} />;
}

export function EnumSelect({ name, label, enumKey, prefix, required, placeholder }) {
  const { t } = useTranslation();
  const { register, formState: { errors } } = useFormContext();
  return (
    <Select
      label={label}
      required={required}
      placeholder={placeholder ?? (required ? t('common.choose') : t('common.notSet'))}
      options={ENUMS[enumKey].map((v) => ({ value: v, label: t(`${prefix}.${v}`, { defaultValue: v }) }))}
      error={errors?.[name]?.message && t(errors[name].message)}
      {...register(name)}
    />
  );
}

export function NumberInput({ name, label, min = 0, hint, suffix }) {
  const { t } = useTranslation();
  const { register, formState: { errors } } = useFormContext();
  return <Input type="number" inputMode="numeric" min={min} label={suffix ? `${label} (${suffix})` : label} hint={hint} error={errors?.[name]?.message && t(errors[name].message)} {...register(name)} />;
}

/** <input datetime-local> in Asia/Tashkent; form value is ISO or null. */
export function DateTimeField({ name, label, required }) {
  const { t } = useTranslation();
  const { control, formState: { errors } } = useFormContext();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Input
          type="datetime-local"
          label={label}
          required={required}
          hint={t('editor.tashkentTime')}
          value={toLocalInput(field.value)}
          onChange={(e) => field.onChange(fromLocalInput(e.target.value))}
          onBlur={field.onBlur}
          error={errors?.[name]?.message && t(errors[name].message)}
        />
      )}
    />
  );
}

export function SlugField({ prefix }) {
  const { t } = useTranslation();
  const { register, formState: { errors } } = useFormContext();
  return (
    <Input
      label={t('editor.slug')}
      required
      hint={t('editor.slugHint', { prefix })}
      inputClassName="font-mono text-footnote"
      error={errors?.slug?.message && t(errors.slug.message)}
      {...register('slug')}
    />
  );
}

/** Truth layer: verification date + source; price status decides whether numbers are shown (§2). */
export function TrustSection() {
  const { t } = useTranslation();
  const { setValue } = useFormContext();
  return (
    <Card title={t('editor.trust')}>
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2 flex items-end gap-2">
          <div className="flex-1"><DateTimeField name="verifiedAt" label={t('editor.verifiedAt')} /></div>
          <Button variant="gray" icon={CalendarCheck} onClick={() => setValue('verifiedAt', new Date().toISOString(), { shouldDirty: true })} className="mb-5">{t('editor.verifiedNow')}</Button>
        </div>
        <SourceFields />
      </div>
    </Card>
  );
}
function SourceFields() {
  const { t } = useTranslation();
  const { register } = useFormContext();
  return (
    <>
      <Input label={t('editor.sourceName')} maxLength={255} {...register('sourceName')} />
      <Input label={t('editor.sourceUrl')} type="url" placeholder="https://" maxLength={500} {...register('sourceUrl')} />
    </>
  );
}

export function PriceSection() {
  const { t } = useTranslation();
  const { register, control, formState: { errors } } = useFormContext();
  const status = useWatch({ control, name: 'priceStatus' });
  const unknown = status === 'unknown';
  return (
    <Card title={t('editor.price')}>
      <div className="grid grid-cols-3 gap-4">
        <EnumSelect name="priceStatus" label={t('editor.priceStatus')} enumKey="priceStatus" prefix="priceStatus" required />
        <Input type="number" min={0} label={t('editor.priceMin')} disabled={unknown} error={errors?.priceMin?.message && t(errors.priceMin.message)} {...register('priceMin')} />
        <Input type="number" min={0} label={t('editor.priceMax')} disabled={unknown} error={errors?.priceMax?.message && t(errors.priceMax.message)} {...register('priceMax')} />
      </div>
      <p className="mt-2 text-caption1 text-label-secondary">{unknown ? t('editor.priceUnknownHint') : t('editor.priceHint')}</p>
    </Card>
  );
}

export function DurationFields() {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-4">
      <NumberInput name="durationMinFrom" label={t('editor.durationFrom')} min={1} suffix={t('common.minutesShort')} />
      <NumberInput name="durationMinTo" label={t('editor.durationTo')} min={1} suffix={t('common.minutesShort')} />
    </div>
  );
}

export function CoordsFields() {
  const { t } = useTranslation();
  const { register, formState: { errors } } = useFormContext();
  return (
    <div className="grid grid-cols-2 gap-4">
      <Input type="number" step="any" label={t('editor.lat')} placeholder="41.0011" error={errors?.lat?.message && t(errors.lat.message)} {...register('lat')} />
      <Input type="number" step="any" label={t('editor.lng')} placeholder="71.6683" error={errors?.lng?.message && t(errors.lng.message)} {...register('lng')} />
      <p className="col-span-2 -mt-2 text-caption1 text-label-secondary">{t('editor.coordsHint')}</p>
    </div>
  );
}

/** isSponsored — only for *:publish holders (B4); isDemo is never shown. */
export function SponsoredToggle() {
  const { t } = useTranslation();
  const { control } = useFormContext();
  return (
    <Controller
      control={control}
      name="isSponsored"
      render={({ field }) => (
        <div className="flex items-center justify-between gap-4 rounded-md bg-bg-secondary px-4 py-3">
          <div>
            <p className="text-subhead font-semibold">{t('editor.sponsored')}</p>
            <p className="text-caption1 text-label-secondary">{t('editor.sponsoredHint')}</p>
          </div>
          <Toggle checked={field.value} onChange={field.onChange} label={t('editor.sponsored')} />
        </div>
      )}
    />
  );
}

/**
 * Image / video upload: POST /admin/media (multipart). The API streams the file to S3 and checks
 * its real type and size, so the bucket needs no CORS. Returns the public URL. JPG / PNG / WebP ≤ 10 MB.
 */
export function useMediaUpload() {
  const { i18n } = useTranslation();
  const [progress, setProgress] = useState(null);
  const upload = async (file, entity) => {
    const form = new FormData();
    if (entity?.id) {
      form.append('entityType', entity.type);
      form.append('entityId', entity.id);
    }
    form.append('file', file); // text fields first, file last
    setProgress(0);
    try {
      const media = await uploadWithProgress(buildUrl('/admin/media'), {
        body: form, headers: { Authorization: `Bearer ${adminToken.get()}`, 'Accept-Language': i18n.language }, onProgress: setProgress,
      });
      return media.url;
    } finally {
      setProgress(null);
    }
  };
  return { upload, progress };
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export function CoverField({ entity }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { control, setValue } = useFormContext();
  const url = useWatch({ control, name: 'coverUrl' });
  const { upload, progress } = useMediaUpload();
  const input = useRef(null);
  const onFile = async (file) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) { toast.show({ type: 'error', text: t('media.badType') }); return; }
    if (file.size > 10 * 1024 * 1024) { toast.show({ type: 'error', text: t('media.tooBig') }); return; }
    try {
      const result = await upload(file, entity);
      setValue('coverUrl', result, { shouldDirty: true });
    } catch (err) {
      toast.show({ type: 'error', text: errorText(err, t) });
    }
  };
  return (
    <div>
      <p className="field-label">{t('editor.cover')}</p>
      <div className="flex items-center gap-4">
        <div className="flex h-24 w-36 shrink-0 items-center justify-center overflow-hidden rounded-md bg-fill-tertiary">
          {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <ImageIcon size={28} className="text-label-tertiary" aria-hidden />}
        </div>
        <div className="flex flex-col gap-2">
          <input ref={input} type="file" accept={IMAGE_TYPES.join(',')} className="sr-only" tabIndex={-1} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
          <Button variant="gray" size="s" icon={UploadSimple} loading={progress != null} onClick={() => input.current?.click()}>{url ? t('media.replace') : t('media.upload')}</Button>
          {progress != null && <progress max={100} value={progress} className="h-1.5 w-36 accent-[var(--tint-fill)]" aria-label={t('media.uploading')} />}
          {url && progress == null && <Button variant="plain" size="s" icon={Trash} onClick={() => setValue('coverUrl', null, { shouldDirty: true })}>{t('common.remove')}</Button>}
          <p className="text-caption1 text-label-secondary">{t('media.rules')}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Location picker. Console users with locations:read search /admin/locations;
 * others (organizer, partner) fall back to the public catalog (published places only).
 */
export function LocationPicker({ value, onChange, label, required, error, initialLabel }) {
  const { t } = useTranslation();
  const tr = useTr();
  const { can } = useAuth();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const term = useDebounced(q, 300);
  const admin = can('locations:read');
  const results = useQuery({
    queryKey: ['locationPicker', admin, term],
    queryFn: async () => {
      if (admin) {
        const r = await api.get('/admin/locations', { q: term || undefined, limit: 20 });
        return r.items.map((l) => ({ id: l.id, title: tr(l.name), sub: l.slug, status: l.status }));
      }
      const r = await api.get('/catalog', { type: 'place', q: term || undefined, limit: 20 }, { token: false });
      return r.items.map((l) => ({ id: l.id, title: l.title, sub: l.region?.name }));
    },
    enabled: open,
  });
  const selected = useMemo(() => results.data?.find((r) => r.id === value), [results.data, value]);
  const shown = selected?.title || initialLabel || (value ? value.slice(0, 8) : '');
  return (
    <div className="relative">
      <p className="field-label">{label}{required && <span className="text-status-danger"> *</span>}</p>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-invalid={error ? 'true' : undefined} className="field-input flex items-center justify-between text-left">
        <span className={cn('truncate', !value && 'text-label-tertiary')}>{value ? shown : t('common.choose')}</span>
        <MagnifyingGlass size={16} className="text-label-secondary" aria-hidden />
      </button>
      {error && <p role="alert" className="mt-1 text-caption1 text-status-danger">{error}</p>}
      {open && (
        <div className="absolute z-20 mt-1 w-full rounded-md border border-separator bg-bg-tertiary p-2 shadow-e3">
          <input autoFocus className="field-input mb-2" placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('common.search')} />
          <ul className="max-h-60 overflow-y-auto" role="listbox">
            {!required && value && (
              <li><button type="button" className="w-full rounded px-2 py-1.5 text-left text-subhead text-label-secondary hover:bg-fill-tertiary" onClick={() => { onChange(null); setOpen(false); }}>{t('common.notSet')}</button></li>
            )}
            {(results.data || []).map((r) => (
              <li key={r.id} role="option" aria-selected={r.id === value}>
                <button type="button" className={cn('flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left hover:bg-fill-tertiary', r.id === value && 'bg-tint-bg')} onClick={() => { onChange(r.id, r); setOpen(false); }}>
                  <span className="min-w-0"><span className="block truncate text-subhead">{r.title}</span>{r.sub && <span className="block truncate text-caption1 text-label-secondary">{r.sub}</span>}</span>
                  {r.status && r.status !== 'published' && <span className="shrink-0 text-caption2 text-status-warning">{t(`status.${r.status}`)}</span>}
                </button>
              </li>
            ))}
            {results.isLoading && <li className="px-2 py-1.5 text-subhead text-label-secondary">{t('common.loading')}</li>}
            {results.data && !results.data.length && <li className="px-2 py-1.5 text-subhead text-label-secondary">{t('table.empty')}</li>}
          </ul>
          {!admin && <p className="mt-2 border-t border-separator pt-2 text-caption1 text-label-secondary">{t('editor.publicPlacesOnly')}</p>}
        </div>
      )}
    </div>
  );
}

export function LocationPickerField({ name, label, required }) {
  const { t } = useTranslation();
  const { control, formState: { errors } } = useFormContext();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => <LocationPicker value={field.value} onChange={(v) => field.onChange(v)} label={label} required={required} error={errors?.[name]?.message && t(errors[name].message)} />}
    />
  );
}

/** Tri-state boolean (yes / no / unknown) — unknown stays null, never guessed. */
export function TriStateSelect({ name, label }) {
  const { t } = useTranslation();
  const { control } = useFormContext();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Select
          label={label}
          value={field.value === true ? 'yes' : field.value === false ? 'no' : ''}
          onChange={(e) => field.onChange(e.target.value === 'yes' ? true : e.target.value === 'no' ? false : null)}
          options={[{ value: '', label: t('common.unknown') }, { value: 'yes', label: t('common.yes') }, { value: 'no', label: t('common.no') }]}
        />
      )}
    />
  );
}

export function useUnsavedWarning(dirty) {
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);
}
