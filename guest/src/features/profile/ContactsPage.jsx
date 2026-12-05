import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Phone, Globe, AddressBook } from '@phosphor-icons/react';
import { EmptyState } from '../../ui';
import { api } from '../../lib/api';
import { InlineBar, ErrorCard, ListSkeleton } from '../../components/layout';

const tel = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** Foydali raqamlar — GET /contacts: tourism office, emergency numbers, taxis, tour operators (tap to call). */
export default function ContactsPage() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ['contacts'], queryFn: () => api.get('/contacts'), staleTime: 5 * 60 * 1000 });
  const groups = q.data?.groups || [];
  return (
    <div>
      <InlineBar title={t('contacts.title')} fallback="/profile" />
      <div className="px-screen flex flex-col gap-6">
        {q.isLoading ? <ListSkeleton /> : q.isError ? <ErrorCard error={q.error} onRetry={q.refetch} /> : !groups.length ? (
          <EmptyState icon={AddressBook} title={t('contacts.empty')} />
        ) : groups.map((g) => (
          <section key={g.category} aria-labelledby={`contacts-${g.category}`}>
            <h2 id={`contacts-${g.category}`} className="mb-2 text-title3">{g.label}</h2>
            <ul className="card divide-y divide-separator">
              {g.items.map((c) => (
                <li key={c.id}>
                  <a href={c.phone ? tel(c.phone) : c.url} target={c.phone ? undefined : '_blank'} rel={c.phone ? undefined : 'noopener noreferrer'} className="flex min-h-14 items-center gap-3 px-4 py-3">
                    {c.phone ? <Phone size={22} className="shrink-0 text-tint-text" aria-hidden /> : <Globe size={22} className="shrink-0 text-tint-text" aria-hidden />}
                    <span className="min-w-0 flex-1">
                      <span className="block text-body">{c.name}</span>
                      <span className="block truncate text-footnote text-label-secondary tnum">{c.phone || c.url.replace(/^https?:\/\//, '')}</span>
                    </span>
                    <span className="text-subhead font-semibold text-tint-text">{c.phone ? t('place.call') : t('contacts.open')}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="text-footnote text-label-secondary">{t('contacts.source')}</p>
      </div>
    </div>
  );
}
