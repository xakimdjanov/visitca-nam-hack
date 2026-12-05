import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from './api';
import { qk } from './queries';
import { addDays, todayTashkent } from './format';
import { errorText } from './errors';
import { useToast } from '../ui';
import { emitValue } from './events';

/** Which plan day (1..days) is `date`? null if outside the plan. */
export function dayOf(itinerary, date) {
  if (!itinerary) return null;
  const diff = Math.round((Date.parse(date) - Date.parse(itinerary.startDate)) / 86400000);
  return diff >= 0 && diff < itinerary.days ? diff + 1 : null;
}

/**
 * "Rejaga qo‘shish" in one tap (design.md §1.4). Creates the plan when there is none,
 * extends it by a day when the target date is right after it (max 7 days).
 */
export function useAddToPlan() {
  const qc = useQueryClient();
  const toast = useToast();
  const { t } = useTranslation();
  const [pendingId, setPendingId] = useState(null);

  async function add(item, { date = todayTashkent() } = {}) {
    const catalogType = item.type || item.catalogType;
    const catalogId = item.id || item.catalogId;
    setPendingId(catalogId);
    try {
      const current = (await qc.fetchQuery({ queryKey: qk.itinerary, queryFn: () => api.get('/itineraries/current').then((r) => r.itinerary) })) || null;
      const today = todayTashkent();
      const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
      let itinerary;
      let stopId = null;
      const planEnd = current ? addDays(current.startDate, current.days - 1) : null;
      if (!current || planEnd < today) {
        // no plan, or the old one is over -> new plan starting today
        const day = Math.min(Math.max(daysBetween(today, date) + 1, 1), 7);
        const res = await api.post('/itineraries', { days: day, startDate: today, generationMode: 'manual', stops: [{ day, catalogType, catalogId }] });
        itinerary = res.itinerary;
      } else {
        let day = dayOf(current, date);
        if (!day && date === addDays(planEnd, 1) && current.days < 7) {
          await api.patch(`/itineraries/${current.id}`, { days: current.days + 1 });
          day = current.days + 1;
        }
        if (!day) {
          toast.show({ type: 'info', text: t('plan.outOfRange') });
          return null;
        }
        const res = await api.post(`/itineraries/${current.id}/stops`, { day, catalogType, catalogId });
        itinerary = res.itinerary;
        stopId = res.stopId;
      }
      qc.setQueryData(qk.itinerary, itinerary);
      if (itinerary.dayPlans.reduce((n, d) => n + d.stops.length, 0) >= 2) emitValue('plan');
      const conflict = stopId && itinerary.conflicts?.find((c) => c.stopId === stopId);
      if (conflict) toast.show({ type: 'info', text: conflict.message });
      else toast.show({ type: 'success', text: t('plan.added', { title: item.title || item.item?.title || '' }) });
      return itinerary;
    } catch (err) {
      toast.show({ type: 'error', text: errorText(err, t) });
      return null;
    } finally {
      setPendingId(null);
    }
  }

  return { add, pendingId, tomorrow: () => addDays(todayTashkent(), 1) };
}

/**
 * Plan / planner total. Truth layer: when some prices are unknown and the known part is 0,
 * the total is unknown — never "Bepul" or "0 so‘m".
 */
export function costText(cost, f, t) {
  if (!cost || cost.min == null) return t('trust.priceUnknown');
  const max = cost.max ?? cost.min;
  if (max === 0) return cost.unknownPriceCount > 0 ? t('trust.priceUnknown') : t('price.free');
  const base = max !== cost.min ? f.moneyRange(cost.min, max) : f.money(cost.min);
  return cost.unknownPriceCount > 0 ? `≈ ${base} +` : `≈ ${base}`;
}
