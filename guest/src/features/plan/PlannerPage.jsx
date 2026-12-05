import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Sparkle, WarningCircle, Info, FloppyDisk, ArrowCounterClockwise, PaperPlaneRight, Robot } from '@phosphor-icons/react';
import { Button, Chip, Input, Segmented, Stepper, useToast } from '../../ui';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat, todayTashkent } from '../../lib/format';
import { INTEREST_KEYS, getPrefs } from '../../lib/prefs';
import { qk, selectedRegion } from '../../lib/queries';
import { emitValue } from '../../lib/events';
import { InlineBar, ErrorCard } from '../../components/layout';
import { CoverArt } from '../../components/cards';
import { TravelText, PriceText } from '../../components/truth';
import { Link } from 'react-router';
import { hrefOf } from '../../components/meta';
import { costText } from '../../lib/plan';

/** Same mapping as the backend's toItineraryInput (planner.service). */
const toItinerary = (plan) => ({
  days: plan.params.days,
  startDate: plan.startDate,
  generationMode: plan.generationMode === 'llm' ? 'llm' : 'rule',
  params: plan.params,
  stops: plan.days.flatMap((d) => d.stops.map((s, i) => ({
    day: d.day,
    startAt: s.startAt,
    durationMin: s.duration.minutes,
    durationIsEstimate: s.duration.isEstimate,
    catalogType: s.catalogType,
    catalogId: s.catalogId,
    sortOrder: i,
  }))),
});

const MAX_MESSAGES = 11; // backend accepts 12; the next user message must still fit

/**
 * G-29 · Shaxsiy reja. Default: AI (Google Gemini on the server) asks 1-2 questions, then plans
 * from published catalog items only. "Qo‘lda" keeps the rule-based form. Same plan view and save for both.
 */
export default function PlannerPage() {
  const { t } = useTranslation();
  const [mode, setMode] = useState('ai');
  const [result, setResult] = useState(null); // { plan, message }
  return (
    <div>
      <InlineBar title={t('planner.title')} fallback="/plan" />
      <div className="px-screen flex flex-col gap-6">
        {result ? (
          <PlanResult plan={result.plan} message={result.message} onReset={() => setResult(null)} />
        ) : (
          <>
            <Segmented className="w-full" label={t('planner.mode')} value={mode} onChange={setMode}
              options={[{ value: 'ai', label: t('planner.ai.tab') }, { value: 'rule', label: t('planner.manualTab') }]} />
            {mode === 'ai'
              ? <AiChat onPlan={(res) => setResult({ plan: res.plan, message: res.message })} onManual={() => setMode('rule')} />
              : <RuleForm onPlan={(plan) => setResult({ plan, message: null })} />}
          </>
        )}
      </div>
    </div>
  );
}

/** Chat with the AI planner: the whole conversation is sent each turn (the backend is stateless). */
function AiChat({ onPlan, onManual }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [date, setDate] = useState(todayTashkent());
  const [messages, setMessages] = useState([]);
  const [options, setOptions] = useState([]);
  const [text, setText] = useState('');
  const [fallback, setFallback] = useState(null); // AI could not answer -> rule-based plan; the guest decides
  const endRef = useRef(null);

  const ask = useMutation({
    mutationFn: (history) => api.post('/planner/chat', { messages: history, date, region: selectedRegion()?.slug }),
    onSuccess: (res, history) => {
      // Fallback text stays out of the history: it is not an AI turn and would count as a question.
      if (res.type === 'plan' && res.fallback) { setFallback(res); return; }
      setFallback(null);
      setMessages([...history, { role: 'assistant', text: res.message }]);
      setOptions(res.type === 'question' ? res.options || [] : []);
      if (res.type === 'plan') onPlan(res);
    },
    onError: (err) => toast.show({ type: 'error', text: errorText(err, t) }),
  });
  useEffect(() => { endRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' }); }, [messages, ask.isPending]);

  const full = messages.length >= MAX_MESSAGES;
  const send = (value) => {
    const v = String(value || '').trim().slice(0, 1000);
    if (!v || ask.isPending || full) return;
    const history = [...messages, { role: 'user', text: v }];
    setFallback(null);
    setMessages(history);
    setOptions([]);
    setText('');
    ask.mutate(history);
  };

  return (
    <div className="flex flex-col gap-4">
      <Input type="date" label={t('planner.date')} value={date} min={todayTashkent()} onChange={(e) => setDate(e.target.value)} disabled={messages.length > 0} />
      <ol className="flex flex-col gap-2" aria-live="polite">
        <Bubble role="assistant" text={t('planner.ai.greeting')} />
        {messages.map((m, i) => <Bubble key={i} role={m.role} text={m.text} />)}
        {ask.isPending && <Bubble role="assistant" text={t('planner.ai.thinking')} pending />}
      </ol>
      {fallback && !ask.isPending && (
        <div role="status" className="flex flex-col gap-3 rounded-md bg-status-warning-bg p-3">
          <p className="flex gap-2 text-subhead text-status-warning"><WarningCircle size={18} className="mt-0.5 shrink-0" aria-hidden />{fallback.message}</p>
          <div className="flex gap-2">
            <Button className="flex-1" icon={ArrowCounterClockwise} onClick={() => ask.mutate(messages)}>{t('planner.ai.retry')}</Button>
            <Button className="flex-1" variant="gray" onClick={() => onPlan(fallback)}>{t('planner.ai.showReady')}</Button>
          </div>
        </div>
      )}
      {!ask.isPending && !fallback && (
        <div className="flex flex-wrap gap-2">
          {(messages.length ? options : [t('planner.ai.starter1'), t('planner.ai.starter2')]).map((o) => <Chip key={o} onClick={() => send(o)}>{o}</Chip>)}
          {messages.length > 0 && <Chip onClick={() => send(t('planner.ai.justPlan'))}>{t('planner.ai.justPlan')}</Chip>}
        </div>
      )}
      {ask.isError && (
        <Button block variant="plain" onClick={onManual}>{t('planner.ai.useManual')}</Button>
      )}
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <div className="min-w-0 flex-1">
          <Input aria-label={t('planner.ai.inputLabel')} placeholder={t('planner.ai.placeholder')} value={text} maxLength={1000}
            disabled={ask.isPending || full} onChange={(e) => setText(e.target.value)} />
        </div>
        <Button type="submit" iconOnly size="l" className="h-[52px] w-[52px] shrink-0 rounded-full p-0" icon={PaperPlaneRight} loading={ask.isPending} disabled={!text.trim() || full} aria-label={t('planner.ai.send')} />
      </form>
      {full && <Button block variant="plain" icon={ArrowCounterClockwise} onClick={() => { setMessages([]); setOptions([]); }}>{t('planner.ai.restart')}</Button>}
      <p className="text-caption1 text-label-secondary">{t('planner.ai.note')}</p>
      <div ref={endRef} />
    </div>
  );
}

function Bubble({ role, text, pending = false }) {
  const mine = role === 'user';
  return (
    <li className={`flex gap-2 ${mine ? 'justify-end' : ''}`}>
      {!mine && <Robot size={22} className="mt-1 shrink-0 text-tint-text" aria-hidden />}
      <p className={`max-w-[85%] whitespace-pre-line rounded-lg px-3 py-2 text-subhead ${mine ? 'bg-tint-fill text-on-tint' : 'card'} ${pending ? 'animate-pulse text-label-secondary' : ''}`}>{text}</p>
    </li>
  );
}

/** Rule-based form (generationMode "rule"). */
function RuleForm({ onPlan }) {
  const { t } = useTranslation();
  const toast = useToast();
  const prefs = getPrefs() || {};
  const [form, setForm] = useState({
    days: 1, date: todayTashkent(), budget: 'mid', interests: prefs.interests || [], party: prefs.party || 1, transport: 'walk',
  });
  const set = (patch) => setForm((x) => ({ ...x, ...patch }));
  const toggle = (k) => set({ interests: form.interests.includes(k) ? form.interests.filter((i) => i !== k) : [...form.interests, k] });

  const generate = useMutation({
    mutationFn: () => api.post('/planner', { ...form, region: selectedRegion()?.slug }),
    onSuccess: (plan) => onPlan(plan),
    onError: (err) => toast.show({ type: 'error', text: errorText(err, t) }),
  });

  return (
    <>
      <p className="text-subhead text-label-secondary">{t('planner.intro')}</p>
      <div>
        <p className="mb-2 text-headline">{t('planner.days')}</p>
        <Segmented className="w-full" label={t('planner.days')} value={form.days} onChange={(v) => set({ days: v })} options={[1, 2, 3].map((n) => ({ value: n, label: t('plan.daysCount', { count: n }) }))} />
      </div>
      <Input type="date" label={t('planner.date')} value={form.date} min={todayTashkent()} onChange={(e) => set({ date: e.target.value })} />
      <fieldset>
        <legend className="mb-2 text-headline">{t('personalize.interests')}</legend>
        <div className="flex flex-wrap gap-2">{INTEREST_KEYS.map((k) => <Chip key={k} selected={form.interests.includes(k)} onClick={() => toggle(k)}>{t(`interest.${k}`)}</Chip>)}</div>
      </fieldset>
      <div>
        <p className="mb-2 text-headline">{t('planner.budget')}</p>
        <Segmented className="w-full" label={t('planner.budget')} value={form.budget} onChange={(v) => set({ budget: v })} options={['low', 'mid', 'high'].map((b) => ({ value: b, label: t(`planner.budgetOptions.${b}`) }))} />
      </div>
      <div>
        <p className="mb-2 text-headline">{t('planner.transport')}</p>
        <Segmented className="w-full" label={t('planner.transport')} value={form.transport} onChange={(v) => set({ transport: v })} options={['walk', 'taxi', 'public', 'car'].map((m) => ({ value: m, label: t(`planner.transportOptions.${m}`) }))} />
      </div>
      <div className="flex items-center justify-between">
        <p className="text-headline">{t('planner.party')}</p>
        <Stepper value={form.party} onChange={(v) => set({ party: v })} min={1} max={50} label={t('planner.party')} />
      </div>
      <Button block size="l" icon={Sparkle} loading={generate.isPending} onClick={() => generate.mutate()}>{t('planner.generate')}</Button>
      {generate.isError && <ErrorCard error={generate.error} onRetry={() => generate.mutate()} />}
    </>
  );
}

/** Plan view shared by the AI and the rule planner: honest budget, warnings, save. */
function PlanResult({ plan, message, onReset }) {
  const { t } = useTranslation();
  const f = useFormat();
  const toast = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: () => api.post('/itineraries', toItinerary(plan)),
    onSuccess: (res) => {
      qc.setQueryData(qk.itinerary, res.itinerary);
      emitValue('plan');
      toast.show({ type: 'success', text: t('planner.saved') });
      navigate('/plan', { replace: true });
    },
    onError: (err) => toast.show({ type: 'error', text: errorText(err, t) }),
  });

  return (
    <>
      {message && <ol className="flex flex-col gap-2"><Bubble role="assistant" text={message} /></ol>}
      <div className="flex gap-2 rounded-md bg-status-info-bg p-3 text-footnote text-status-info">
        <Info size={18} className="shrink-0" aria-hidden />
        <span><b>{plan.label}</b>{plan.disclaimer ? ` · ${plan.disclaimer}` : ''}</span>
      </div>
      {plan.days.map((d) => (
        <section key={d.day} aria-labelledby={`pd-${d.day}`} className="flex flex-col gap-2">
          <h2 id={`pd-${d.day}`} className="text-title3">{t('plan.dayN', { n: d.day })} · {f.date(d.date, { weekday: true })}</h2>
          {d.stops.length === 0 && <p className="card p-4 text-subhead text-label-secondary">{t('planner.dayEmpty')}</p>}
          <ol className="flex flex-col gap-1.5">
            {d.stops.map((s) => (
              <li key={`${s.catalogType}-${s.catalogId}`} className="flex flex-col gap-1">
                {s.travelFromPrevious && <p className="pl-[68px] text-caption1 text-label-secondary"><TravelText travel={s.travelFromPrevious} /></p>}
                <Link to={hrefOf(s.item)} className="card flex items-center gap-3 p-3">
                  <CoverArt item={s.item} className="h-14 w-14 shrink-0" rounded="rounded-md" iconSize={24} sizes="56px" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-headline">{s.item.title}</span>
                    <span className="block text-footnote text-label-secondary tnum">{f.time(s.startAt)}–{f.time(s.endAt)} · ≈ {f.duration(s.duration.minutes)} · <PriceText price={s.item.price} /></span>
                    {s.warnings?.length > 0 && <span className="mt-0.5 flex items-center gap-1 text-caption1 text-status-warning"><WarningCircle size={14} aria-hidden />{s.warnings.map((w) => t(`planner.warnings.${w}`, { defaultValue: w })).join(' · ')}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <div className="card p-4">
        <p className="text-footnote text-label-secondary">{t('planner.budgetTotal')}</p>
        <p className="text-title2 tnum">
          {costText(plan.budget, f, t)}
        </p>
        {plan.budget.unknownPriceCount > 0 && <p className="mt-1 text-footnote text-label-secondary">{t('plan.unknownPrices', { count: plan.budget.unknownPriceCount })}</p>}
      </div>
      {plan.warnings?.length > 0 && (
        <ul className="flex flex-col gap-2">
          {plan.warnings.map((w, i) => (
            <li key={`${w.code}-${i}`} className="flex gap-2 rounded-md bg-status-warning-bg p-3 text-footnote text-status-warning">
              <WarningCircle size={18} className="shrink-0" aria-hidden />
              {w.day ? `${t('plan.dayN', { n: w.day })}: ` : ''}{t(`planner.warnings.${w.code}`, { defaultValue: w.code })}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-2">
        <Button block size="l" icon={FloppyDisk} loading={save.isPending} disabled={!plan.days.some((d) => d.stops.length)} onClick={() => save.mutate()}>{t('planner.save')}</Button>
        <Button block variant="plain" icon={ArrowCounterClockwise} onClick={onReset}>{t('planner.change')}</Button>
      </div>
    </>
  );
}
