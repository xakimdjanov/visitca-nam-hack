import { useTranslation } from 'react-i18next';
import { useFieldArray, useFormContext, useWatch, Controller } from 'react-hook-form';
import { z } from 'zod';
import { Plus, Trash, UploadSimple, Pulse } from '@phosphor-icons/react';
import { useRef, useState } from 'react';
import { useAuth } from '../../lib/auth';
import { features } from '../../config/features';
import { SessionStatusDialog } from '../festivalOps/SessionStatusDialog';
import { errorText } from '../../lib/errors';
import { Button, Card, Checkbox, Input, Select, IconButton } from '../../ui';
import { useToast } from '../../ui/Toast';
import {
  ENUMS, fromI18n, toI18n, numOrNull, hhmm, emptyI18n,
} from './config';
import {
  I18nField, RegionSelect, EnumSelect, NumberInput, DateTimeField, SlugField, CoordsFields, DurationFields, TriStateSelect, LocationPickerField, useMediaUpload, LocationPicker, AsyncSelect,
} from './fields';

/* ------------------------------------------------------------------ validation */
const req = 'validation.required';
const optNum = (min, max) => z.union([z.literal(''), z.coerce.number().min(min, 'validation.range').max(max ?? Number.MAX_SAFE_INTEGER, 'validation.range')]).optional().nullable();
const base = {
  name: z.object({ uz: z.string().trim().min(1, req), ru: z.string().optional(), en: z.string().optional() }),
  slug: z.string().regex(/^[a-z0-9-]{2,120}$/, 'validation.slug'),
  regionId: z.string().min(1, req),
  lat: optNum(-90, 90),
  lng: optNum(-180, 180),
  sourceUrl: z.union([z.literal(''), z.string().url('validation.url')]).optional().nullable(),
  priceMin: optNum(0),
  priceMax: optNum(0),
};
const priceOrder = (v) => v.priceStatus === 'unknown' || v.priceMin === '' || v.priceMax === '' || v.priceMin == null || v.priceMax == null || Number(v.priceMin) <= Number(v.priceMax);
const durationOrder = (v) => !v.durationMinFrom || !v.durationMinTo || Number(v.durationMinFrom) <= Number(v.durationMinTo);
const withRefines = (schema) => schema
  .passthrough()
  .refine(priceOrder, { path: ['priceMax'], message: 'validation.priceOrder' })
  .refine(durationOrder, { path: ['durationMinTo'], message: 'validation.durationOrder' });

export const SCHEMAS = {
  locations: withRefines(z.object({ ...base, category: z.string().min(1, req) })),
  festivals: withRefines(z.object({ ...base, parkingCapacity: optNum(0, 100000), walkFromCenterMin: optNum(0, 1440), walkFromCenterM: optNum(0, 200000), startAt: z.string({ required_error: req, invalid_type_error: req }).min(1, req), endAt: z.string({ required_error: req, invalid_type_error: req }).min(1, req) }))
    .refine((v) => !v.startAt || !v.endAt || v.startAt < v.endAt, { path: ['endAt'], message: 'validation.endAfterStart' }),
  quests: z.object({ ...base, theme: z.string().min(1, req), completionBonus: optNum(0, 10000), durationMin: optNum(1), distanceM: optNum(0) }).passthrough(),
  experiences: withRefines(z.object({ ...base, category: z.string().min(1, req), groupSizeMin: optNum(1), groupSizeMax: optNum(1) })),
  nature: withRefines(z.object({ ...base, category: z.string().min(1, req), difficulty: z.string().min(1, req) })),
};

/* ---------------------------------------------------------- entity <-> form */
const common = (e) => ({
  name: fromI18n(e?.name),
  summary: fromI18n(e?.summary),
  description: fromI18n(e?.description),
  slug: e?.slug || '',
  regionId: e?.regionId || '',
  coverUrl: e?.coverUrl || null,
  isSponsored: Boolean(e?.isSponsored),
  verifiedAt: e?.verifiedAt || null,
  sourceName: e?.sourceName || '',
  sourceUrl: e?.sourceUrl || '',
  priceStatus: e?.priceStatus || 'unknown',
  priceMin: e?.priceMin ?? '',
  priceMax: e?.priceMax ?? '',
  durationMinFrom: e?.durationMinFrom ?? '',
  durationMinTo: e?.durationMinTo ?? '',
  lat: e?.lat ?? '',
  lng: e?.lng ?? '',
});
const WEEK = [1, 2, 3, 4, 5, 6, 7];

export function toForm(resource, e) {
  const c = common(e);
  switch (resource) {
    case 'locations':
      return {
        ...c,
        category: e?.category || '',
        address: fromI18n(e?.address),
        transport: fromI18n(e?.transport),
        phone: e?.phone || '',
        hoursStatus: e?.hoursStatus || 'unknown',
        hours: WEEK.map((d) => {
          const h = e?.hours?.find((x) => x.weekday === d);
          return { weekday: d, openTime: hhmm(h?.openTime) || '09:00', closeTime: hhmm(h?.closeTime) || '18:00', isClosed: Boolean(h?.isClosed) };
        }),
        seasonalNote: fromI18n(e?.hours?.find((h) => h.seasonalNote)?.seasonalNote),
        wheelchair: e?.accessibility?.wheelchair ?? null,
        accessibilityRest: e?.accessibility || null,
        media: (e?.media || []).slice().sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).map((m) => ({ kind: m.kind || 'image', url: m.url, license: m.license || '', attribution: m.attribution || '' })),
      };
    case 'festivals':
      return {
        ...c,
        category: e?.category || '',
        locationId: e?.locationId || null,
        organizerId: e?.organizerId || null,
        startAt: e?.startAt || null,
        endAt: e?.endAt || null,
        datesAreEstimate: Boolean(e?.datesAreEstimate),
        parkingText: fromI18n(e?.parkingText),
        parkingCapacity: e?.parkingCapacity ?? '',
        parkingCapacityIsEstimate: e?.parkingCapacityIsEstimate ?? true,
        walkFromCenterMin: e?.walkFromCenterMin ?? '',
        walkFromCenterM: e?.walkFromCenterM ?? '',
        accessibilityNote: fromI18n(e?.accessibilityNote),
        sessions: (e?.sessions || []).slice().sort((a, b) => a.startAt.localeCompare(b.startAt)).map((s) => ({
          kind: s.kind || 'stage', title: fromI18n(s.title), stage: fromI18n(s.stage), locationId: s.locationId || null, startAt: s.startAt, endAt: s.endAt, status: s.status || 'scheduled',
          sid: s.id || null, // server id (B6 status menu); never sent back
        })),
      };
    case 'quests':
      return {
        ...c,
        theme: e?.theme || '',
        festivalId: e?.festivalId || '',
        rules: fromI18n(e?.rules),
        safetyNote: fromI18n(e?.safetyNote),
        durationMin: e?.durationMin ?? '',
        distanceM: e?.distanceM ?? '',
        completionBonus: e?.completionBonus ?? '',
        validFrom: e?.validFrom || null,
        validTo: e?.validTo || null,
      };
    case 'experiences':
      return {
        ...c,
        category: e?.category || '',
        locationId: e?.locationId || null,
        meetingPoint: fromI18n(e?.meetingPoint),
        languages: e?.languages || [],
        groupSizeMin: e?.groupSizeMin ?? '',
        groupSizeMax: e?.groupSizeMax ?? '',
        wheelchair: e?.accessibility?.wheelchair ?? null,
        accessibilityRest: e?.accessibility || null,
      };
    case 'nature':
      return {
        ...c,
        category: e?.category || '',
        format: e?.format || '',
        difficulty: e?.difficulty || '',
        seasonFrom: e?.seasonFrom ?? '',
        seasonTo: e?.seasonTo ?? '',
        transport: e?.transport || [],
        safety: {
          seasonalRestriction: fromI18n(e?.safetyNotes?.seasonalRestriction),
          roadCondition: fromI18n(e?.safetyNotes?.roadCondition),
          equipment: fromI18n(e?.safetyNotes?.equipment),
          weatherNote: fromI18n(e?.safetyNotes?.weather?.note),
          weatherSource: e?.safetyNotes?.weather?.source || '',
        },
        guideRequired: e?.guideRequired ?? null,
        kidsFriendly: e?.kidsFriendly ?? null,
      };
    default:
      return c;
  }
}

/** Form -> request body. Only fields the backend schema knows (unknown fields are rejected). */
export function toPayload(resource, v, { isNew, canPublish, scopeId, sessionsDirty = true }) {
  const i = (x) => toI18n(x, isNew);
  const unknownPrice = v.priceStatus === 'unknown';
  const body = {
    name: i(v.name),
    summary: i(v.summary),
    description: i(v.description),
    slug: v.slug.trim(),
    regionId: v.regionId,
    coverUrl: v.coverUrl || null,
    verifiedAt: v.verifiedAt || null,
    sourceName: v.sourceName?.trim() || null,
    sourceUrl: v.sourceUrl?.trim() || null,
    lat: numOrNull(v.lat),
    lng: numOrNull(v.lng),
    ...(canPublish && { isSponsored: Boolean(v.isSponsored) }),
  };
  const price = { priceStatus: v.priceStatus, priceMin: unknownPrice ? null : numOrNull(v.priceMin), priceMax: unknownPrice ? null : numOrNull(v.priceMax) };
  const duration = { durationMinFrom: numOrNull(v.durationMinFrom), durationMinTo: numOrNull(v.durationMinTo) };
  const accessibility = (rest, wheelchair) => {
    const obj = { ...(rest || {}) };
    if (wheelchair == null) delete obj.wheelchair; else obj.wheelchair = wheelchair;
    return Object.keys(obj).length ? obj : null;
  };
  let out;
  switch (resource) {
    case 'locations': {
      const note = toI18n(v.seasonalNote, true);
      out = {
        ...body,
        ...price,
        ...duration,
        category: v.category,
        address: i(v.address),
        transport: i(v.transport),
        phone: v.phone?.trim() || null,
        hoursStatus: v.hoursStatus,
        hours: v.hoursStatus === 'known'
          ? v.hours.map((h) => ({ weekday: h.weekday, isClosed: h.isClosed, openTime: h.isClosed ? null : h.openTime, closeTime: h.isClosed ? null : h.closeTime, ...(note && { seasonalNote: note }) }))
          : [],
        accessibility: accessibility(v.accessibilityRest, v.wheelchair),
        media: v.media.filter((m) => m.url).map((m, idx) => ({ kind: m.kind || 'image', url: m.url, license: m.license.trim(), attribution: m.attribution.trim(), sortOrder: idx })),
      };
      break;
    }
    case 'festivals':
      out = {
        ...body,
        ...price,
        category: v.category || undefined,
        locationId: v.locationId || null,
        ...(isNew && scopeId && { organizerId: scopeId }),
        startAt: v.startAt,
        endAt: v.endAt,
        datesAreEstimate: Boolean(v.datesAreEstimate),
        parkingText: i(v.parkingText),
        parkingCapacity: numOrNull(v.parkingCapacity),
        parkingCapacityIsEstimate: Boolean(v.parkingCapacityIsEstimate),
        walkFromCenterMin: numOrNull(v.walkFromCenterMin),
        walkFromCenterM: numOrNull(v.walkFromCenterM),
        accessibilityNote: i(v.accessibilityNote),
        // The backend replaces every session on save (new ids, no "postponed", no reason) — send them only when edited,
        // so statuses set from the "Holat" menu survive saving other fields.
        sessions: isNew || sessionsDirty ? v.sessions.map((s) => ({
          kind: s.kind, title: toI18n(s.title, true) || { uz: '' }, stage: toI18n(s.stage, true) || null, locationId: s.locationId || null, startAt: s.startAt, endAt: s.endAt, status: s.status === 'postponed' ? 'changed' : s.status,
        })) : undefined,
      };
      break;
    case 'quests':
      out = {
        ...body,
        theme: v.theme,
        festivalId: v.festivalId || null,
        rules: i(v.rules),
        safetyNote: i(v.safetyNote),
        durationMin: numOrNull(v.durationMin),
        distanceM: numOrNull(v.distanceM),
        ...(v.completionBonus !== '' && v.completionBonus != null && { completionBonus: Number(v.completionBonus) }),
        validFrom: v.validFrom || null,
        validTo: v.validTo || null,
      };
      delete out.lat;
      delete out.lng;
      break;
    case 'experiences':
      out = {
        ...body,
        ...price,
        ...duration,
        category: v.category,
        locationId: v.locationId || null,
        ...(isNew && scopeId && { partnerId: scopeId }),
        meetingPoint: i(v.meetingPoint),
        languages: v.languages,
        groupSizeMin: numOrNull(v.groupSizeMin),
        groupSizeMax: numOrNull(v.groupSizeMax),
        accessibility: accessibility(v.accessibilityRest, v.wheelchair),
      };
      break;
    case 'nature': {
      const s = v.safety;
      const weatherNote = toI18n(s.weatherNote, true);
      const safetyNotes = {
        ...(toI18n(s.seasonalRestriction, true) && { seasonalRestriction: toI18n(s.seasonalRestriction, true) }),
        ...(toI18n(s.roadCondition, true) && { roadCondition: toI18n(s.roadCondition, true) }),
        ...(toI18n(s.equipment, true) && { equipment: toI18n(s.equipment, true) }),
        ...((weatherNote || s.weatherSource) && { weather: { ...(weatherNote && { note: weatherNote }), ...(s.weatherSource && { source: s.weatherSource.trim() }), updatedAt: new Date().toISOString() } }),
      };
      out = {
        ...body,
        ...price,
        ...duration,
        category: v.category,
        ...(isNew && scopeId && { partnerId: scopeId }),
        format: v.format || undefined,
        difficulty: v.difficulty,
        seasonFrom: numOrNull(v.seasonFrom),
        seasonTo: numOrNull(v.seasonTo),
        transport: v.transport,
        safetyNotes,
        guideRequired: v.guideRequired,
        kidsFriendly: v.kidsFriendly,
      };
      break;
    }
    default:
      out = body;
  }
  Object.keys(out).forEach((k) => out[k] === undefined && delete out[k]);
  return out;
}

/* ------------------------------------------------------------------ sections */
function TextSection({ lang, extra }) {
  const { t } = useTranslation();
  return (
    <Card title={t('editor.texts')}>
      <div className="flex flex-col gap-4">
        <I18nField name="name" label={t('editor.name')} lang={lang} required maxLength={200} />
        <I18nField name="summary" label={t('editor.summary')} lang={lang} multiline rows={2} maxLength={300} />
        <I18nField name="description" label={t('editor.description')} lang={lang} multiline rows={6} />
        {extra}
      </div>
    </Card>
  );
}

function HoursGrid() {
  const { t } = useTranslation();
  const { control, register } = useFormContext();
  const status = useWatch({ control, name: 'hoursStatus' });
  const hours = useWatch({ control, name: 'hours' });
  const days = t('weekdays', { returnObjects: true });
  return (
    <div className="flex flex-col gap-3">
      <Controller
        control={control}
        name="hoursStatus"
        render={({ field }) => (
          <Select label={t('editor.hoursStatus')} value={field.value} onChange={field.onChange} options={[{ value: 'unknown', label: t('hoursStatus.unknown') }, { value: 'known', label: t('hoursStatus.known') }]} />
        )}
      />
      {status === 'known' ? (
        <table className="w-full text-subhead">
          <caption className="sr-only">{t('editor.hours')}</caption>
          <thead>
            <tr className="text-left text-caption1 text-label-secondary">
              <th scope="col" className="py-1 font-semibold">{t('editor.day')}</th>
              <th scope="col" className="py-1 font-semibold">{t('editor.open')}</th>
              <th scope="col" className="py-1 font-semibold">{t('editor.close')}</th>
              <th scope="col" className="py-1 font-semibold">{t('editor.closedDay')}</th>
            </tr>
          </thead>
          <tbody>
            {WEEK.map((d, idx) => (
              <tr key={d} className="border-t border-separator">
                <th scope="row" className="py-1.5 pr-3 text-left font-medium">{days[idx]}</th>
                <td className="py-1.5 pr-3"><input type="time" className="field-input min-h-9 w-32" disabled={hours?.[idx]?.isClosed} aria-label={`${days[idx]} — ${t('editor.open')}`} {...register(`hours.${idx}.openTime`)} /></td>
                <td className="py-1.5 pr-3"><input type="time" className="field-input min-h-9 w-32" disabled={hours?.[idx]?.isClosed} aria-label={`${days[idx]} — ${t('editor.close')}`} {...register(`hours.${idx}.closeTime`)} /></td>
                <td className="py-1.5"><Checkbox label={<span className="sr-only">{`${days[idx]} — ${t('editor.closedDay')}`}</span>} {...register(`hours.${idx}.isClosed`)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="rounded-md bg-status-warning-bg px-3 py-2 text-footnote text-status-warning">{t('editor.hoursUnknownHint')}</p>
      )}
    </div>
  );
}

function MediaList({ entity }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { control, register, formState: { errors } } = useFormContext();
  const { fields, append, remove, move } = useFieldArray({ control, name: 'media' });
  const { upload, progress } = useMediaUpload();
  const input = useRef(null);
  const onFile = async (file) => {
    if (!file) return;
    try {
      const url = await upload(file, entity);
      append({ kind: 'image', url, license: '', attribution: '' });
    } catch (err) {
      toast.show({ type: 'error', text: errorText(err, t) });
    }
  };
  return (
    <Card title={t('editor.gallery')} actions={(
      <>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
        <Button size="s" variant="gray" icon={UploadSimple} loading={progress != null} onClick={() => input.current?.click()} disabled={fields.length >= 20}>{t('media.upload')}</Button>
      </>
    )}
    >
      {!fields.length && <p className="text-subhead text-label-secondary">{t('editor.galleryEmpty')}</p>}
      <ul className="flex flex-col gap-3">
        {fields.map((f, idx) => (
          <li key={f.id} className="flex gap-3 rounded-md border border-separator p-3">
            <img src={f.url} alt="" className="h-20 w-28 shrink-0 rounded object-cover" />
            <div className="grid flex-1 grid-cols-2 gap-3">
              <Input label={t('editor.license')} required placeholder="CC BY 4.0" error={errors?.media?.[idx]?.license && t('validation.required')} {...register(`media.${idx}.license`, { required: true })} />
              <Input label={t('editor.attribution')} required placeholder={t('editor.attributionPh')} error={errors?.media?.[idx]?.attribution && t('validation.required')} {...register(`media.${idx}.attribution`, { required: true })} />
            </div>
            <div className="flex flex-col">
              <IconButton icon={Trash} label={t('common.remove')} onClick={() => remove(idx)} />
              {idx > 0 && <button type="button" className="text-caption1 text-tint-text" onClick={() => move(idx, idx - 1)}>{t('common.up')}</button>}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** G-08 practical block (guest "Transport va parking"); empty = unknown, the guest app hides it. */
function PracticalCard({ lang }) {
  const { t } = useTranslation();
  const { control } = useFormContext();
  return (
    <Card title={t('editor.practical')}>
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2"><I18nField name="parkingText" label={t('editor.parkingText')} lang={lang} maxLength={300} /></div>
        <NumberInput name="parkingCapacity" label={t('editor.parkingCapacity')} />
        <Controller control={control} name="parkingCapacityIsEstimate" render={({ field }) => <Checkbox className="self-end pb-2" checked={Boolean(field.value)} onChange={(e) => field.onChange(e.target.checked)} label={t('editor.isEstimate')} />} />
        <NumberInput name="walkFromCenterMin" label={t('editor.walkFromCenterMin')} />
        <NumberInput name="walkFromCenterM" label={t('editor.walkFromCenterM')} />
        <div className="col-span-2"><I18nField name="accessibilityNote" label={t('editor.accessibilityNote')} lang={lang} multiline rows={2} maxLength={500} /></div>
      </div>
    </Card>
  );
}

function SessionsEditor({ lang }) {
  const { t } = useTranslation();
  const { can } = useAuth();
  const { control, register, getValues, setValue, formState: { errors } } = useFormContext();
  const { fields, append, remove } = useFieldArray({ control, name: 'sessions' });
  const startAt = useWatch({ control, name: 'startAt' });
  const [statusFor, setStatusFor] = useState(null); // index
  const statusMenu = features.festivalZones && can('sessions:status');
  const applyStatus = (idx, dto) => {
    // mirror the server without marking the form dirty
    setValue(`sessions.${idx}.status`, dto.status, { shouldDirty: false });
    setValue(`sessions.${idx}.startAt`, dto.startAt, { shouldDirty: false });
    setValue(`sessions.${idx}.endAt`, dto.endAt, { shouldDirty: false });
  };
  return (
    <Card
      title={t('editor.sessions', { count: fields.length })}
      actions={<Button size="s" variant="gray" icon={Plus} onClick={() => append({ kind: 'stage', title: emptyI18n(), stage: emptyI18n(), locationId: null, startAt: startAt || new Date().toISOString(), endAt: startAt || new Date().toISOString(), status: 'scheduled' })}>{t('editor.addSession')}</Button>}
    >
      {!fields.length && <p className="text-subhead text-label-secondary">{t('editor.sessionsEmpty')}</p>}
      <ol className="flex flex-col gap-3">
        {fields.map((f, idx) => (
          <li key={f.id} className="rounded-md border border-separator p-3">
            <div className="grid grid-cols-6 gap-3">
              <Input className="col-span-3" label={<>{t('editor.sessionTitle')} <span className="text-caption1 font-normal text-label-tertiary">· {lang.toUpperCase()}</span></>} required={lang === 'uz'} error={errors?.sessions?.[idx]?.title?.uz && t('validation.required')} {...register(`sessions.${idx}.title.${lang}`, lang === 'uz' ? { required: true } : undefined)} />
              <Input className="col-span-3" label={<>{t('editor.stage')} <span className="text-caption1 font-normal text-label-tertiary">· {lang.toUpperCase()}</span></>} {...register(`sessions.${idx}.stage.${lang}`)} />
              <Select className="col-span-2" label={t('editor.sessionKind')} options={ENUMS.sessionKinds.map((k) => ({ value: k, label: t(`sessionKind.${k}`) }))} {...register(`sessions.${idx}.kind`)} />
              <div className="col-span-2"><DateTimeField name={`sessions.${idx}.startAt`} label={t('editor.start')} required /></div>
              <div className="col-span-2"><DateTimeField name={`sessions.${idx}.endAt`} label={t('editor.end')} required /></div>
              <Select className="col-span-2" label={t('editor.sessionStatus')} options={[...ENUMS.sessionStatus.map((k) => ({ value: k, label: t(`sessionStatus.${k}`) })), { value: 'postponed', label: t('fops.session.postponed'), disabled: true }]} {...register(`sessions.${idx}.status`)} />
              <div className="col-span-3">
                <Controller control={control} name={`sessions.${idx}.locationId`} render={({ field }) => <LocationPicker value={field.value} onChange={field.onChange} label={t('editor.sessionLocation')} />} />
              </div>
              <div className="col-span-1 flex flex-col items-end justify-end gap-2">
                {statusMenu && getValues(`sessions.${idx}.sid`) && <Button variant="tinted" size="s" icon={Pulse} onClick={() => setStatusFor(idx)}>{t('fops.session.menu')}</Button>}
                <Button variant="destructive-tinted" size="s" icon={Trash} onClick={() => remove(idx)}>{t('common.remove')}</Button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      {statusFor != null && (
        <SessionStatusDialog
          open
          session={getValues(`sessions.${statusFor}`)}
          onClose={() => setStatusFor(null)}
          onSaved={(dto) => applyStatus(statusFor, dto)}
        />
      )}
    </Card>
  );
}

function CheckboxGroup({ name, values, labelPrefix, legend }) {
  const { t } = useTranslation();
  const { control } = useFormContext();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <fieldset>
          <legend className="field-label">{legend}</legend>
          <div className="flex flex-wrap gap-4">
            {values.map((v) => (
              <Checkbox
                key={v}
                label={t(`${labelPrefix}.${v}`, { defaultValue: v })}
                checked={field.value.includes(v)}
                onChange={(e) => field.onChange(e.target.checked ? [...field.value, v] : field.value.filter((x) => x !== v))}
              />
            ))}
          </div>
        </fieldset>
      )}
    />
  );
}

function MonthSelect({ name, label }) {
  const { t } = useTranslation();
  const { register } = useFormContext();
  const months = t('months', { returnObjects: true });
  return <Select label={label} placeholder={t('common.notSet')} options={months.map((m, idx) => ({ value: String(idx + 1), label: m }))} {...register(name)} />;
}

function BasicsCard({ resource, categoryField = 'category', categoryEnum, categoryPrefix, categoryRequired = true, children }) {
  const { t } = useTranslation();
  return (
    <Card title={t('editor.basics')}>
      <div className="grid grid-cols-2 gap-4">
        <RegionSelect />
        <EnumSelect name={categoryField} label={t(categoryField === 'theme' ? 'editor.theme' : 'editor.category')} enumKey={categoryEnum} prefix={categoryPrefix} required={categoryRequired} />
        <div className="col-span-2"><SlugField prefix={resource} /></div>
        {children}
      </div>
    </Card>
  );
}

/** Editor body per resource; `lang` comes from the shared UZ/RU/EN tabs. */
export function ResourceForm({ resource, lang, entity, festivals }) {
  const { t } = useTranslation();
  const mediaEntity = entity?.id ? { type: { locations: 'location', festivals: 'festival', quests: 'quest', experiences: 'experience', nature: 'nature' }[resource], id: entity.id } : null;
  const { register, control } = useFormContext();
  switch (resource) {
    case 'locations':
      return (
        <>
          <BasicsCard resource={resource} categoryEnum="locationCategories" categoryPrefix="category" />
          <TextSection lang={lang} extra={(
            <>
              <I18nField name="address" label={t('editor.address')} lang={lang} />
              <I18nField name="transport" label={t('editor.transport')} lang={lang} />
              <Input label={t('editor.phone')} placeholder="+998 90 123 45 67" {...register('phone')} />
            </>
          )}
          />
          <Card title={t('editor.placeAndTime')}>
            <div className="flex flex-col gap-4">
              <CoordsFields />
              <DurationFields />
              <HoursGrid />
              <I18nField name="seasonalNote" label={t('editor.seasonalNote')} lang={lang} />
              <TriStateSelect name="wheelchair" label={t('editor.wheelchair')} />
            </div>
          </Card>
          <MediaList entity={mediaEntity} />
        </>
      );
    case 'festivals':
      return (
        <>
          <BasicsCard resource={resource} categoryEnum="festivalCategories" categoryPrefix="festivalCategory" categoryRequired={false}>
            <DateTimeField name="startAt" label={t('editor.start')} required />
            <DateTimeField name="endAt" label={t('editor.end')} required />
            <div className="col-span-2"><Controller control={control} name="datesAreEstimate" render={({ field }) => <Checkbox checked={Boolean(field.value)} onChange={(e) => field.onChange(e.target.checked)} label={t('editor.datesEstimate')} />} /></div>
            <div className="col-span-2"><LocationPickerField name="locationId" label={t('editor.venue')} /></div>
          </BasicsCard>
          <TextSection lang={lang} />
          <PracticalCard lang={lang} />
          <SessionsEditor lang={lang} />
        </>
      );
    case 'quests':
      return (
        <>
          <BasicsCard resource={resource} categoryField="theme" categoryEnum="questThemes" categoryPrefix="questTheme">
            <AsyncSelect name="festivalId" label={t('editor.festival')} options={(festivals || []).map((f) => ({ value: f.id, label: f.label }))} />
            <NumberInput name="completionBonus" label={t('editor.completionBonus')} hint={t('editor.completionBonusHint')} />
            <NumberInput name="durationMin" label={t('editor.questDuration')} min={1} suffix={t('common.minutesShort')} />
            <NumberInput name="distanceM" label={t('editor.distance')} suffix={t('common.metersShort')} />
            <DateTimeField name="validFrom" label={t('editor.validFrom')} />
            <DateTimeField name="validTo" label={t('editor.validTo')} />
          </BasicsCard>
          <TextSection lang={lang} extra={(
            <>
              <I18nField name="rules" label={t('editor.rules')} lang={lang} multiline rows={3} />
              <I18nField name="safetyNote" label={t('editor.safetyNote')} lang={lang} multiline rows={2} />
              <p className="-mt-2 text-caption1 text-label-secondary">{t('editor.safetyNoteHint')}</p>
            </>
          )}
          />
        </>
      );
    case 'experiences':
      return (
        <>
          <BasicsCard resource={resource} categoryEnum="experienceCategories" categoryPrefix="experienceCategory">
            <div className="col-span-2"><LocationPickerField name="locationId" label={t('editor.location')} /></div>
          </BasicsCard>
          <TextSection lang={lang} extra={<I18nField name="meetingPoint" label={t('editor.meetingPoint')} lang={lang} />} />
          <Card title={t('editor.format')}>
            <div className="flex flex-col gap-4">
              <CheckboxGroup name="languages" values={ENUMS.locales} labelPrefix="localeName" legend={t('editor.languages')} />
              <div className="grid grid-cols-2 gap-4">
                <NumberInput name="groupSizeMin" label={t('editor.groupMin')} min={1} />
                <NumberInput name="groupSizeMax" label={t('editor.groupMax')} min={1} />
              </div>
              <DurationFields />
              <CoordsFields />
              <TriStateSelect name="wheelchair" label={t('editor.wheelchair')} />
            </div>
          </Card>
        </>
      );
    case 'nature':
      return (
        <>
          <BasicsCard resource={resource} categoryEnum="natureCategories" categoryPrefix="natureCategory">
            <EnumSelect name="difficulty" label={t('editor.difficulty')} enumKey="difficulty" prefix="difficulty" required />
            <EnumSelect name="format" label={t('editor.natureFormat')} enumKey="natureFormats" prefix="natureFormat" />
            <MonthSelect name="seasonFrom" label={t('editor.seasonFrom')} />
            <MonthSelect name="seasonTo" label={t('editor.seasonTo')} />
          </BasicsCard>
          <TextSection lang={lang} />
          <Card title={t('editor.safety')}>
            <div className="flex flex-col gap-4">
              <p className="rounded-md bg-status-info-bg px-3 py-2 text-footnote text-status-info">{t('editor.safetyRequired')}</p>
              <I18nField name="safety.seasonalRestriction" label={t('editor.seasonalRestriction')} lang={lang} multiline rows={2} />
              <I18nField name="safety.roadCondition" label={t('editor.roadCondition')} lang={lang} multiline rows={2} />
              <I18nField name="safety.equipment" label={t('editor.equipment')} lang={lang} multiline rows={2} />
              <I18nField name="safety.weatherNote" label={t('editor.weatherNote')} lang={lang} />
              <Input label={t('editor.weatherSource')} maxLength={255} {...register('safety.weatherSource')} />
              <div className="grid grid-cols-2 gap-4">
                <TriStateSelect name="guideRequired" label={t('editor.guideRequired')} />
                <TriStateSelect name="kidsFriendly" label={t('editor.kidsFriendly')} />
              </div>
              <CheckboxGroup name="transport" values={ENUMS.transportModes} labelPrefix="transport" legend={t('editor.transportModes')} />
            </div>
          </Card>
          <Card title={t('editor.placeAndTime')}>
            <div className="flex flex-col gap-4">
              <CoordsFields />
              <DurationFields />
            </div>
          </Card>
        </>
      );
    default:
      return null;
  }
}

