/**
 * App.tsx — updated
 * ✅ FIX 3: <ScrollToTop /> added (smooth scroll on every route change)
 * ✅ FIX 4: ProfilePage wired at /dashboard/profile
 * ✅ FIX 5: UserManagementPage wired at /dashboard/users
 */

import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/hooks/useAuth';
import { LanguageProvider } from '@/hooks/useLanguage';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { ScrollToTop } from '@/components/ScrollToTop'; // ← FIX 3

import { PublicLayout } from '@/components/layout/PublicLayout';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { CmsPage } from '@/components/CmsPage';

import EventsPage from '@/pages/EventsPage';
import EventDetailPage from '@/pages/EventDetailPage';
import ContactPage from '@/pages/ContactPage';
import HomePage from '@/pages/HomePage';
import SchoolPage from '@/pages/about/SchoolPage';
import LeaderPage from '@/pages/about/LeaderPage';
import DormitoryPage from '@/pages/about/DormitoryPage';
import CurriculumOverviewPage from '@/pages/curriculum/OverviewPage';
import KindergartenPage from '@/pages/curriculum/KindergartenPage';
import ElementaryPage from '@/pages/curriculum/ElementaryPage';
import SecondaryPage from '@/pages/curriculum/SecondaryPage';
import HighSchoolPage from '@/pages/curriculum/HighSchoolPage';
import AdmissionsPage from '@/pages/AdmissionsPage';
import SupportPage from '@/pages/SupportPage';

// Blog pages
import BlogListPage from '@/pages/blog/BlogListPage';
import BlogDetailPage from '@/pages/blog/BlogDetailPage';

import LoginPage from '@/pages/dashboard/LoginPage';
import DashboardOverviewPage from '@/pages/dashboard/OverviewPage';
import UserManagementPage from '@/pages/dashboard/UserManagementPage'; // ← FIX 5
import ProfilePage from '@/pages/dashboard/ProfilePage';               // ← FIX 4

import PagesListPage from '@/cms/admin/pages/PagesListPage';
import PageBuilderPage from '@/cms/admin/pages/PageBuilderPage';
import EventsListPage from '@/cms/admin/pages/EventsListPage';
import EventEditPage from '@/cms/admin/pages/EventEditPage';
import MediaLibraryPage from '@/cms/admin/pages/MediaLibraryPage';

// Admin blog pages
import AdminBlogListPage from '@/pages/admin/blog/AdminBlogListPage';
import AdminBlogCreatePage from '@/pages/admin/blog/AdminBlogCreatePage';
import AdminBlogEditPage from '@/pages/admin/blog/AdminBlogEditPage';

// Admin leaders & fees
import AdminLeadersPage from '@/pages/admin/leaders/AdminLeadersPage';
import AdminFeesPage from '@/pages/admin/fees/AdminFeesPage';

function NotFoundPage() {
  return (
    <div className="container-page py-32 text-center">
      <p className="eyebrow text-brand-700">404</p>
      <h1 className="mt-3 font-display text-4xl font-bold text-ink-900">Page not found</h1>
      <p className="mt-3 text-ink-500">The page you're looking for doesn't exist or has been moved.</p>
      <a href="/" className="btn-primary mt-8 inline-flex">Back to homepage</a>
    </div>
  );
}

function LegacyEnglishRedirect() {
  const { pathname, search, hash } = useLocation();
  const destination = pathname.replace(/^\/en(?=\/|$)/, '') || '/';

  return <Navigate to={`${destination}${search}${hash}`} replace />;
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            style: { borderRadius: '12px', background: '#0f172a', color: '#fff' },
            success: { iconTheme: { primary: '#22c55e', secondary: '#fff' } },
          }}
        />

        {/* ✅ FIX 3: Must be inside Router (BrowserRouter wraps App in main.tsx) */}
        <ScrollToTop />

        <Routes>
          <Route path="/en/*" element={<LegacyEnglishRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          <Route element={<PublicLayout />}>
            <Route index element={<CmsPage pageKey="home" fallback={<HomePage />} />} />
            <Route path="about">
              <Route index element={<Navigate to="/about/school" replace />} />
              <Route path="school" element={<CmsPage pageKey="about/school" fallback={<SchoolPage />} />} />
              <Route path="leader" element={<CmsPage pageKey="about/leader" fallback={<LeaderPage />} />} />
              <Route path="dormitory" element={<CmsPage pageKey="about/dormitory" fallback={<DormitoryPage />} />} />
            </Route>
            <Route path="curriculum">
              <Route index element={<CmsPage pageKey="curriculum" fallback={<CurriculumOverviewPage />} />} />
              <Route path="kindergarten" element={<CmsPage pageKey="curriculum/kindergarten" fallback={<KindergartenPage />} />} />
              <Route path="elementary" element={<CmsPage pageKey="curriculum/elementary" fallback={<ElementaryPage />} />} />
              <Route path="secondary" element={<CmsPage pageKey="curriculum/secondary" fallback={<SecondaryPage />} />} />
              <Route path="high-school" element={<CmsPage pageKey="curriculum/high-school" fallback={<HighSchoolPage />} />} />
            </Route>
            <Route path="admissions" element={<CmsPage pageKey="admissions" fallback={<AdmissionsPage />} />} />
            <Route path="events" element={<CmsPage pageKey="events" fallback={<EventsPage />} />} />
            <Route path="events/:slug" element={<EventDetailPage />} />
            <Route path="blog" element={<BlogListPage />} />
            <Route path="blog/:slug" element={<BlogDetailPage />} />
            <Route path="contact" element={<CmsPage pageKey="contact" fallback={<ContactPage />} />} />
            <Route path="support" element={<CmsPage pageKey="support" fallback={<SupportPage />} />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardOverviewPage />} />
            <Route path="pages" element={<PagesListPage />} />
            <Route path="pages/:pageKey" element={<PageBuilderPage />} />
            <Route path="events" element={<EventsListPage />} />
            <Route path="events/new" element={<EventEditPage />} />
            <Route path="events/:id" element={<EventEditPage />} />
            <Route path="media" element={<MediaLibraryPage />} />
            <Route path="blog" element={<AdminBlogListPage />} />
            <Route path="blog/new" element={<AdminBlogCreatePage />} />
            <Route path="blog/edit/:id" element={<AdminBlogEditPage />} />

            {/* Leaders & Fees management */}
            <Route path="leaders" element={<AdminLeadersPage />} />
            <Route path="fees" element={<AdminFeesPage />} />

            {/* ✅ FIX 5: Real user management */}
            <Route path="users" element={<UserManagementPage />} />

            {/* ✅ FIX 4: Profile edit page */}
            <Route path="profile" element={<ProfilePage />} />

            <Route path="settings" element={<DashboardOverviewPage />} />

            <Route path="homepage"   element={<Navigate to="/dashboard/pages/home"       replace />} />
            <Route path="about"      element={<Navigate to="/dashboard/pages"             replace />} />
            <Route path="curriculum" element={<Navigate to="/dashboard/pages"             replace />} />
            <Route path="news"       element={<Navigate to="/dashboard/events"            replace />} />
            <Route path="gallery"    element={<Navigate to="/dashboard/media"             replace />} />
            <Route path="admissions" element={<Navigate to="/dashboard/pages/admissions"  replace />} />
            <Route path="contact"    element={<Navigate to="/dashboard/pages/contact"     replace />} />
            <Route path="support"    element={<Navigate to="/dashboard/pages/support"     replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </LanguageProvider>
  );
}
