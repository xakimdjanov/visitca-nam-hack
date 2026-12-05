import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { queryClient } from './lib/queryClient';
import { ensureSession } from './lib/api';
import { flushQueue } from './lib/offlineQueue';
import { onValue } from './lib/events';
import { KEYS, read } from './lib/storage';
import { useMe, useRefreshVisitor } from './lib/queries';
import { storedLocale } from './i18n';
import { ToastProvider, useToast, Spinner } from './ui';
import { AppLayout } from './components/layout';
import { LanguageSheet } from './components/sheets/LanguageSheet';
import { SavePassportSheet, shouldPromptSave } from './components/sheets/SavePassportSheet';

import { features } from './config/features';

const Onboarding = lazy(() => import('./features/onboarding/OnboardingPage'));
const Home = lazy(() => import('./features/home/HomePage'));
const Explore = lazy(() => import('./features/explore/ExplorePage'));
const Festivals = lazy(() => import('./features/festivals/FestivalsPage'));
const FestivalDetail = lazy(() => import('./features/festivals/FestivalDetailPage'));
const FestivalProgram = lazy(() => import('./features/festivals/FestivalProgramPage'));
const FestivalMap = lazy(() => import('./features/festivals/FestivalMapPage'));
const PlaceDetail = lazy(() => import('./features/places/PlaceDetailPage'));
const Contacts = lazy(() => import('./features/profile/ContactsPage'));
const Next = lazy(() => import('./features/next/NextPage'));
const Experiences = lazy(() => import('./features/experiences/ExperiencesPage'));
const ExperienceDetail = lazy(() => import('./features/experiences/ExperienceDetailPage'));
const Nature = lazy(() => import('./features/nature/NaturePage'));
const NatureDetail = lazy(() => import('./features/nature/NatureDetailPage'));
const Quests = lazy(() => import('./features/quests/QuestsPage'));
const QuestDetail = lazy(() => import('./features/quests/QuestDetailPage'));
const QuestDone = lazy(() => import('./features/quests/QuestDonePage'));
const Scan = lazy(() => import('./features/scan/ScanPage'));
const CheckpointEntry = lazy(() => import('./features/scan/CheckpointEntryPage'));
const QrEntry = lazy(() => import('./features/scan/QrEntryPage'));
const Passport = lazy(() => import('./features/passport/PassportPage'));
const Points = lazy(() => import('./features/passport/PointsPage'));
const Plan = lazy(() => import('./features/plan/PlanPage'));
const Planner = lazy(() => import('./features/plan/PlannerPage'));
const Profile = lazy(() => import('./features/profile/ProfilePage'));
const Favorites = lazy(() => import('./features/profile/FavoritesPage'));
const MyInquiries = lazy(() => import('./features/profile/MyInquiriesPage'));
const MyIncidents = lazy(() => import('./features/profile/MyIncidentsPage'));
const NotFound = lazy(() => import('./features/system/NotFoundPage'));

function SkipLink() {
  const { t } = useTranslation();
  return <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[70] focus:rounded-full focus:bg-bg-tertiary focus:px-4 focus:py-2">{t('common.skipToContent')}</a>;
}

function PageFallback() {
  return <div className="flex min-h-[60dvh] items-center justify-center text-label-secondary"><Spinner size={28} /></div>;
}

/** Direct open without onboarding -> OB-01. QR/deep links never see the slides (QR-first). */
/** Old /explore links -> the "Xarita" tab (list view unless the link asked for the map). */
function ExploreRedirect() {
  const { search } = useLocation();
  const p = new URLSearchParams(search);
  if (p.get('view') === 'map') p.delete('view');
  else p.set('view', 'list');
  const qs = p.toString();
  return <Navigate to={`/map${qs ? `?${qs}` : ''}`} replace />;
}

function HomeGate() {
  if (!read(KEYS.onboardingDone)) return <Navigate to="/onboarding" replace />;
  return <Home />;
}

function Bootstrap() {
  const { t } = useTranslation();
  const toast = useToast();
  const location = useLocation();
  const refresh = useRefreshVisitor();
  const { data: me } = useMe();
  const [langOpen, setLangOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);

  // anonymous session on first open (FRONTEND_PROMPT A1)
  useEffect(() => {
    ensureSession().catch(() => {});
  }, []);

  // OB-05: entering through a QR / deep link without a chosen language
  useEffect(() => {
    const deep = location.pathname !== '/' && !location.pathname.startsWith('/onboarding');
    if (deep && !storedLocale() && !read(KEYS.onboardingDone)) setLangOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // offline check-in queue: flush on start and whenever the connection returns
  useEffect(() => {
    const flush = async () => {
      const { sent } = await flushQueue();
      if (sent > 0) {
        toast.show({ type: 'success', text: t('offline.synced', { count: sent }) });
        refresh();
      }
    };
    if (navigator.onLine) flush();
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, [t, toast, refresh]);

  // G-32: offer saving the passport once value appears
  useEffect(() => onValue(() => {
    if (shouldPromptSave(me)) setSaveOpen(true);
  }), [me]);

  // PWA: "Yangi versiya mavjud" (G-35)
  useEffect(() => {
    if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
    import('virtual:pwa-register').then(({ registerSW }) => {
      const update = registerSW({
        onNeedRefresh() {
          toast.show({ type: 'info', text: t('system.updateAvailable'), action: { label: t('system.update'), onClick: () => update(true) }, duration: 15000 });
        },
      });
    }).catch(() => {});
  }, [t, toast]);

  return (
    <>
      <LanguageSheet open={langOpen} onClose={() => setLangOpen(false)} />
      <SavePassportSheet open={saveOpen} onClose={() => setSaveOpen(false)} />
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <SkipLink />
          <Bootstrap />
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/onboarding/*" element={<Onboarding />} />
              <Route element={<AppLayout />}>
                <Route index element={<HomeGate />} />
                <Route path="map" element={<Explore />} />
                <Route path="explore" element={<ExploreRedirect />} />
                <Route path="festivals" element={<Festivals />} />
                <Route path="calendar" element={<Navigate to="/festivals?view=calendar" replace />} />
                <Route path="festivals/:id" element={<FestivalDetail />} />
                <Route path="festivals/:id/program" element={<FestivalProgram />} />
                {features.festivalZones && <Route path="festivals/:id/map" element={<FestivalMap />} />}
                <Route path="places/:slug" element={<PlaceDetail />} />
                <Route path="next" element={<Next />} />
                <Route path="experiences" element={<Experiences />} />
                <Route path="experiences/:id" element={<ExperienceDetail />} />
                <Route path="nature" element={<Nature />} />
                <Route path="nature/:id" element={<NatureDetail />} />
                <Route path="quests" element={<Quests />} />
                <Route path="quests/:id" element={<QuestDetail />} />
                <Route path="quests/:id/done" element={<QuestDone />} />
                <Route path="scan" element={<Scan />} />
                <Route path="c/:code" element={<CheckpointEntry />} />
                <Route path="q/:code" element={<QrEntry />} />
                <Route path="passport" element={<Passport />} />
                <Route path="passport/points" element={<Points />} />
                <Route path="plan" element={<Plan />} />
                <Route path="plan/new" element={<Planner />} />
                <Route path="profile" element={<Profile />} />
                <Route path="contacts" element={<Contacts />} />
                <Route path="favorites" element={<Favorites />} />
                {features.inquiries && <Route path="inquiries" element={<MyInquiries />} />}
                {features.festivalZones && <Route path="my-reports" element={<MyIncidents />} />}
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
