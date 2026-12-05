import { useTranslation } from 'react-i18next';
import { useFormat } from '../lib/format';
import { StatusPill } from '../ui';

/** Application history (events). Applicant view shows "moderator" without names. */
export function Timeline({ events }) {
  const { t } = useTranslation();
  const f = useFormat();
  if (!events?.length) return null;
  return (
    <ol className="flex flex-col">
      {events.map((e, i) => (
        <li key={`${e.at}-${i}`} className="relative flex gap-3 pb-5 last:pb-0">
          {i < events.length - 1 && <span aria-hidden className="absolute bottom-0 left-[7px] top-5 w-0.5 bg-separator" />}
          <span aria-hidden className="z-[1] mt-1 h-4 w-4 shrink-0 rounded-full border-[3px] border-bg-tertiary bg-tint-fill ring-1 ring-separator" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={e.toStatus} />
              <span className="text-caption1 text-label-secondary">{f.dateTime(e.at)} · {e.actor?.name || t(`timeline.by.${e.by}`)}</span>
            </div>
            {e.comment && <p className="mt-1.5 whitespace-pre-line rounded-md bg-bg-secondary px-3 py-2 text-footnote">{e.comment}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
