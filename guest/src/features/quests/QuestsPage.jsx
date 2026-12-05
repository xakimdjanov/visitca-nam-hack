import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Flag, QrCode } from '@phosphor-icons/react';
import { Chip, ChipRow, EmptyState, IconButton } from '../../ui';
import { useQuests } from '../../lib/queries';
import { api } from '../../lib/api';
import { LargeTitle, ErrorCard, ListSkeleton } from '../../components/layout';
import { QuestCard } from '../../components/cards';
import { QUEST_THEMES } from '../../components/meta';
import { useSeo } from '../../lib/seo';

/** G-17 · Questlar — active first, theme chips. */
export default function QuestsPage() {
  const { t } = useTranslation();
  useSeo({ title: t('tabs.quest') });
  const [theme, setTheme] = useState(null);
  const { data, isLoading, isError, error, refetch } = useQuests(theme);
  const items = data?.items || [];
  const active = items.filter((q) => q.progress?.status === 'active' || q.progress?.status === 'paused');
  const rest = items.filter((q) => !active.includes(q));
  const archive = useQuery({ queryKey: ['quests', 'archived'], queryFn: () => api.get('/quests', { archived: 1 }), staleTime: 10 * 60_000 });
  const archived = archive.data?.items || [];

  const chips = (
    <ChipRow label={t('quests.themes')}>
      <Chip selected={!theme} onClick={() => setTheme(null)}>{t('common.all')}</Chip>
      {QUEST_THEMES.map((k) => <Chip key={k} selected={theme === k} onClick={() => setTheme(theme === k ? null : k)}>{t(`quests.themeNames.${k}`)}</Chip>)}
    </ChipRow>
  );

  return (
    <div>
      <LargeTitle title={t('tabs.quest')} actions={<IconButton icon={QrCode} label={t('scan.title')} to="/scan" />} />
      <div className="px-screen flex flex-col gap-5">
        {active.length > 0 && (
          <section aria-labelledby="qa-title" className="flex flex-col gap-3">
            <h2 id="qa-title" className="text-title3">{t('quests.mine')}</h2>
            {active.map((q) => <QuestCard key={q.id} quest={q} />)}
          </section>
        )}
        {chips}
        {isLoading && !data ? <ListSkeleton rows={3} /> : isError && !data ? <ErrorCard error={error} onRetry={refetch} /> : items.length === 0 ? (
          <EmptyState icon={Flag} tone="quest" title={t('quests.emptyTitle')} body={t('quests.emptyBody')} />
        ) : rest.length > 0 && (
          <section aria-labelledby="qr-title" className="flex flex-col gap-3">
            <h2 id="qr-title" className="text-title3">{t('quests.all')} · <span className="tnum">{rest.length}</span></h2>
            {rest.map((q) => <QuestCard key={q.id} quest={q} />)}
          </section>
        )}
        {archived.length > 0 && (
          <section aria-labelledby="qarch-title" className="flex flex-col gap-3">
            <h2 id="qarch-title" className="text-title3">{t('quests.archive')} · <span className="tnum">{archived.length}</span></h2>
            <p className="-mt-2 text-footnote text-label-secondary">{t('quests.archiveHint')}</p>
            {archived.map((q) => <QuestCard key={q.id} quest={q} className="opacity-80" />)}
          </section>
        )}
      </div>
    </div>
  );
}
