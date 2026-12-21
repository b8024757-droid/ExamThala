import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { PublicBootstrapProvider } from '@/contexts/PublicBootstrapContext';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { PublicLayout } from '@/layouts/PublicLayout';
import { AdminLayout } from '@/layouts/AdminLayout';

// Public Pages (23 primary templates + fallback)
const HomePage = lazy(() => import('@/pages/public/HomePage'));
const ExamDirectoryPage = lazy(() => import('@/pages/public/ExamDirectoryPage'));
const ExamDetailsPage = lazy(() => import('@/pages/public/ExamDetailsPage'));
const NotificationsPage = lazy(() => import('@/pages/public/NotificationsPage'));
const NotificationDetailsPage = lazy(() => import('@/pages/public/NotificationDetailsPage'));
const SearchResultsPage = lazy(() => import('@/pages/public/SearchResultsPage'));
const ExamCalendarPage = lazy(() => import('@/pages/public/ExamCalendarPage'));
const SyllabusPage = lazy(() => import('@/pages/public/SyllabusPage'));
const StudyResourceLibraryPage = lazy(() => import('@/pages/public/StudyResourceLibraryPage'));
const StudyResourceDetailsPage = lazy(() => import('@/pages/public/StudyResourceDetailsPage'));
const PreparationRoadmapsPage = lazy(() => import('@/pages/public/PreparationRoadmapsPage'));
const PreparationStrategiesPage = lazy(() => import('@/pages/public/PreparationStrategiesPage'));
const MockTestDirectoryPage = lazy(() => import('@/pages/public/MockTestDirectoryPage'));
const MockTestInstructionsPage = lazy(() => import('@/pages/public/MockTestInstructionsPage'));
const MockTestAttemptPage = lazy(() => import('@/pages/public/MockTestAttemptPage'));
const MockTestResultsPage = lazy(() => import('@/pages/public/MockTestResultsPage'));
const CurrentAffairsPage = lazy(() => import('@/pages/public/CurrentAffairsPage'));
const CurrentAffairsDetailsPage = lazy(() => import('@/pages/public/CurrentAffairsDetailsPage'));
const AboutPage = lazy(() => import('@/pages/public/AboutPage'));
const ContactPage = lazy(() => import('@/pages/public/ContactPage'));
const FaqPage = lazy(() => import('@/pages/public/FaqPage'));
const PrivacyPolicyPage = lazy(() => import('@/pages/public/PrivacyPolicyPage'));
const TermsDisclaimerPage = lazy(() => import('@/pages/public/TermsDisclaimerPage'));
const NotFoundPage = lazy(() => import('@/pages/public/NotFoundPage'));

// Admin Pages (20 primary templates)
const AdminLoginPage = lazy(() => import('@/pages/admin/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminDashboardPage'));
const ExamManagementPage = lazy(() => import('@/pages/admin/ExamManagementPage'));
const NotificationManagementPage = lazy(() => import('@/pages/admin/NotificationManagementPage'));
const CategoryManagementPage = lazy(() => import('@/pages/admin/CategoryManagementPage'));
const RecruitingBodyManagementPage = lazy(() => import('@/pages/admin/RecruitingBodyManagementPage'));
const SyllabusManagementPage = lazy(() => import('@/pages/admin/SyllabusManagementPage'));
const StudyResourceManagementPage = lazy(() => import('@/pages/admin/StudyResourceManagementPage'));
const RoadmapManagementPage = lazy(() => import('@/pages/admin/RoadmapManagementPage'));
const StrategyCutoffManagementPage = lazy(() => import('@/pages/admin/StrategyCutoffManagementPage'));
const CurrentAffairsManagementPage = lazy(() => import('@/pages/admin/CurrentAffairsManagementPage'));
const MockTestManagementPage = lazy(() => import('@/pages/admin/MockTestManagementPage'));
const QuestionBankPdfImportPage = lazy(() => import('@/pages/admin/QuestionBankPdfImportPage'));
const MockTestAnalyticsPage = lazy(() => import('@/pages/admin/MockTestAnalyticsPage'));
const ContentReviewApprovalPage = lazy(() => import('@/pages/admin/ContentReviewApprovalPage'));
const UserRoleManagementPage = lazy(() => import('@/pages/admin/UserRoleManagementPage'));
const AuditLogsPage = lazy(() => import('@/pages/admin/AuditLogsPage'));
const SeoManagementPage = lazy(() => import('@/pages/admin/SeoManagementPage'));
const AdvertisementManagementPage = lazy(() => import('@/pages/admin/AdvertisementManagementPage'));
const WebsiteSettingsPage = lazy(() => import('@/pages/admin/WebsiteSettingsPage'));

function RouteLoader() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center p-8 text-sm font-medium text-on-surface-variant">
      Loading view...
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <PublicBootstrapProvider>
          <ErrorBoundary>
          <BrowserRouter>
            <Suspense fallback={<RouteLoader />}>
              <Routes>
                {/* Distraction-free Active CBT Attempt Route (no public header/footer/ads) */}
                <Route
                  path="/mock-tests/:slug/attempt"
                  element={<MockTestAttemptPage />}
                />

                {/* Public Website Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/exams" element={<ExamDirectoryPage />} />
                  <Route path="/exams/:slug" element={<ExamDetailsPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route
                    path="/notifications/:slug"
                    element={<NotificationDetailsPage />}
                  />
                  <Route path="/search" element={<SearchResultsPage />} />
                  <Route path="/exam-calendar" element={<ExamCalendarPage />} />
                  <Route path="/syllabus" element={<SyllabusPage />} />
                  <Route
                    path="/study-resources"
                    element={<StudyResourceLibraryPage />}
                  />
                  <Route
                    path="/study-resources/:slug"
                    element={<StudyResourceDetailsPage />}
                  />
                  <Route
                    path="/preparation-roadmaps"
                    element={<PreparationRoadmapsPage />}
                  />
                  <Route
                    path="/preparation-strategies"
                    element={<PreparationStrategiesPage />}
                  />
                  <Route path="/mock-tests" element={<MockTestDirectoryPage />} />
                  <Route
                    path="/mock-tests/:slug"
                    element={<MockTestInstructionsPage />}
                  />
                  <Route
                    path="/mock-tests/:slug/results"
                    element={<MockTestResultsPage />}
                  />
                  <Route
                    path="/current-affairs"
                    element={<CurrentAffairsPage />}
                  />
                  <Route
                    path="/current-affairs/:slug"
                    element={<CurrentAffairsDetailsPage />}
                  />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/faq" element={<FaqPage />} />
                  <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                  <Route
                    path="/terms-and-disclaimer"
                    element={<TermsDisclaimerPage />}
                  />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>

                {/* Standalone Admin Demo Login */}
                <Route path="/admin/login" element={<AdminLoginPage />} />

                {/* Admin Console Routes (20 primary pages total incl. login) */}
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminDashboardPage />} />
                  <Route path="exams" element={<ExamManagementPage />} />
                  <Route
                    path="notifications"
                    element={<NotificationManagementPage />}
                  />
                  <Route path="categories" element={<CategoryManagementPage />} />
                  <Route
                    path="recruiting-bodies"
                    element={<RecruitingBodyManagementPage />}
                  />
                  <Route path="syllabus" element={<SyllabusManagementPage />} />
                  <Route
                    path="study-resources"
                    element={<StudyResourceManagementPage />}
                  />
                  <Route path="roadmaps" element={<RoadmapManagementPage />} />
                  <Route
                    path="strategies"
                    element={<StrategyCutoffManagementPage />}
                  />
                  <Route
                    path="current-affairs"
                    element={<CurrentAffairsManagementPage />}
                  />
                  <Route path="mock-tests" element={<MockTestManagementPage />} />
                  <Route
                    path="question-bank"
                    element={<QuestionBankPdfImportPage />}
                  />
                  <Route
                    path="mock-test-analytics"
                    element={<MockTestAnalyticsPage />}
                  />
                  <Route
                    path="approvals"
                    element={<ContentReviewApprovalPage />}
                  />
                  <Route path="users" element={<UserRoleManagementPage />} />
                  <Route path="audit-logs" element={<AuditLogsPage />} />
                  <Route path="seo" element={<SeoManagementPage />} />
                  <Route
                    path="advertisements"
                    element={<AdvertisementManagementPage />}
                  />
                  <Route path="settings" element={<WebsiteSettingsPage />} />
                </Route>
              </Routes>
            </Suspense>
          </BrowserRouter>
          <Toaster position="bottom-right" richColors closeButton />
          </ErrorBoundary>
        </PublicBootstrapProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
