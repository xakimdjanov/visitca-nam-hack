import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { queryClient } from './lib/queryClient';
import { AuthProvider, useAuth } from './lib/auth';
import { ToastProvider, Spinner } from './ui';
import { Shell } from './components/Shell';


import { features } from './config/features';

const LoginPage = lazy(() => import('./features/auth/LoginPage'));
const ForgotPage = lazy(() => import('./features/auth/ForgotPage'));
const ApplyPage = lazy(() => import('./features/apply/ApplyPage'));
const ApplyStatusPage = lazy(() => import('./features/apply/ApplyStatusPage'));
const VerifyEmailPage = lazy(() => import('./features/apply/VerifyEmailPage'));
const HomePage = lazy(() => import('./features/home/HomePage'));
const AnalyticsPage = lazy(() => import('./features/analytics/AnalyticsPage'));
const ModerationPage = lazy(() => import('./features/moderation/ModerationPage'));
const ContentListPage = lazy(() => import('./features/content/ContentListPage'));
const ContentEditorPage = lazy(() => import('./features/content/ContentEditorPage'));
const QrPage = lazy(() => import('./features/qr/QrPage'));
const ApplicationsPage = lazy(() => import('./features/applications/ApplicationsPage'));
const ApplicationDetailPage = lazy(() => import('./features/applications/ApplicationDetailPage'));
const AuditPage = lazy(() => import('./features/audit/AuditPage'));
const ProfilePage = lazy(() => import('./features/profile/ProfilePage'));
const NotFoundPage = lazy(() => import('./features/system/NotFoundPage'));
const StaffPage = lazy(() => import('./features/staff/StaffPage'));
const ReportsPage = lazy(() => import('./features/reports/ReportsPage'));
const PartnersPage = lazy(() => import('./features/partners/PartnersPage'));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'));
const ContactsPage = lazy(() => import('./features/contacts/ContactsPage'));
const ComplaintsPage = lazy(() => import('./features/complaints/ComplaintsPage'));
const InquiriesPage = lazy(() => import('./features/inquiries/InquiriesPage'));
const BonusesPage = lazy(() => import('./features/bonuses/BonusesPage'));
const PartnerKpisPage = lazy(() => import('./features/partner/PartnerKpisPage'));
const RedeemPage = lazy(() => import('./features/partner/RedeemPage'));
const ControlListPage = lazy(() => import('./features/festivalOps/ControlListPage'));
const ControlPage = lazy(() => import('./features/festivalOps/ControlPage'));
const ZonesPage = lazy(() => import('./features/festivalOps/ZonesPage'));
const AlertsPage = lazy(() => import('./features/festivalOps/AlertsPage'));
const IncidentsPage = lazy(() => import('./features/festivalOps/IncidentsPage'));
const ParkingPage = lazy(() => import('./features/festivalOps/ParkingPage'));

const RESOURCES = ['locations', 'festivals', 'quests', 'experiences', 'nature'];

function PageFallback() {
  return <div className="flex min-h-[40vh] items-center justify-center text-label-secondary"><Spinner size={28} /></div>;
}

/** Console routes need a token + /me; 401 keeps the return URL (B1). */
function RequireAuth({ children }) {
  const { token, user, loading, error } = useAuth();
  const location = useLocation();
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (loading || (!user && !error)) return <PageFallback />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return children;
}

/** Permission guard for a route — hidden in the menu too (B3). */
function Can({ perm, anyPerm, children }) {
  const { can } = useAuth();
  return (perm ? can(perm) : anyPerm.some(can)) ? children : <NotFoundPage forbidden />;
}

/** Public (shell-less) pages are responsive; the console itself is desktop ≥ 1024. */
function BodyClass() {
  const { pathname } = useLocation();
  const isPublic = ['/login', '/forgot', '/apply', '/verify-email', '/redeem'].some((p) => pathname.startsWith(p));
  useEffect(() => { document.body.classList.toggle('public-page', isPublic); }, [isPublic]);
  return null;
}

function DocumentTitle() {
  const { t } = useTranslation();
  useEffect(() => { document.title = `${t('app.name')} · ${t('shell.console')}`; }, [t]);
  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <BodyClass />
            <DocumentTitle />
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/forgot" element={<ForgotPage />} />
                <Route path="/apply" element={<ApplyPage />} />
                <Route path="/apply/status" element={<ApplyStatusPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                {features.redeem && <Route path="/redeem" element={<RequireAuth><Can perm="rewards:redeem"><RedeemPage /></Can></RequireAuth>} />}
                <Route element={<RequireAuth><Shell /></RequireAuth>}>
                  <Route index element={<HomePage />} />
                  <Route path="analytics" element={<Can perm="analytics:read"><AnalyticsPage /></Can>} />
                  <Route path="moderation" element={<ModerationPage />} />
                  {RESOURCES.map((r) => (
                    <Route key={r} path={r}>
                      <Route index element={<Can perm={`${r}:read`}><ContentListPage resource={r} key={r} /></Can>} />
                      <Route path="new" element={<Can perm={`${r}:write`}><ContentEditorPage resource={r} key={`${r}-new`} /></Can>} />
                      <Route path=":id" element={<Can perm={`${r}:read`}><ContentEditorPage resource={r} key={`${r}-edit`} /></Can>} />
                    </Route>
                  ))}
                  <Route path="qr" element={<Can perm="qr:manage"><QrPage /></Can>} />
                  <Route path="applications" element={<Can perm="applications:read"><ApplicationsPage /></Can>} />
                  <Route path="applications/:id" element={<Can perm="applications:read"><ApplicationDetailPage /></Can>} />
                  <Route path="audit" element={<Can perm="audit:read"><AuditPage /></Can>} />
                  <Route path="reports" element={<Can perm="analytics:read"><ReportsPage /></Can>} />
                  <Route path="staff" element={<Can perm="staff:manage"><StaffPage /></Can>} />
                  <Route path="settings" element={<Can perm="staff:manage"><SettingsPage /></Can>} />
                  <Route path="contacts" element={<Can perm="contacts:manage"><ContactsPage /></Can>} />
                  <Route path="partners" element={<Can perm="applications:read"><PartnersPage /></Can>} />
                  <Route path="bonuses" element={<Can perm="rewards:read"><BonusesPage /></Can>} />
                  <Route path="inquiries" element={<Can perm="inquiries:read"><InquiriesPage /></Can>} />
                  <Route path="complaints" element={<Can perm="feedback:read"><ComplaintsPage /></Can>} />
                  {features.partnerKpis && <Route path="partner-kpis" element={<Can perm="partner:kpis"><PartnerKpisPage /></Can>} />}
                  {features.festivalZones && (
                    <>
                      <Route path="control" element={<Can perm="control:read"><ControlListPage /></Can>} />
                      <Route path="festivals/:id/control" element={<Can perm="control:read"><ControlPage /></Can>} />
                      <Route path="festivals/:id/zones" element={<Can perm="zones:manage"><ZonesPage /></Can>} />
                      <Route path="alerts" element={<Can perm="alerts:manage"><AlertsPage /></Can>} />
                      <Route path="incidents" element={<Can perm="incidents:read"><IncidentsPage /></Can>} />
                      <Route path="parking" element={<Can perm="parking:status"><ParkingPage /></Can>} />
                    </>
                  )}
                  <Route path="profile" element={<ProfilePage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
