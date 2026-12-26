import { lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSite } from './contexts/SiteContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SiteProvider } from './contexts/SiteContext';
import { ToastProvider } from './components/ui';
import PublicLayout from './components/PublicLayout';
import AdminLayout from './components/AdminLayout';
import PortalLayout from './components/PortalLayout';
import BootScreen from './components/BootScreen';
import Home from './pages/public/Home';
import { Profile, CmsPage, Academic, People, SearchPage, NotFound } from './pages/public/CorePages';
import OsisPage from './pages/public/OsisPage';
import { News, NewsDetail } from './pages/public/NewsPages';
import { Gallery, GalleryDetail } from './pages/public/GalleryPages';
import { InfoHub, Announcements, Services, Faq, Links, Live, Downloads, Ppid } from './pages/public/InfoPages';
import { Complaints, Guestbook, Ppdb, Contact } from './pages/public/ServiceForms';
import { KalenderAkademik, Alumni, LostFound } from './pages/public/ExtraPages';
import PrivacyPage from './pages/public/PrivacyPage';
import { LibraryPage, BookDetail } from './pages/public/LibraryPages';
import { Mading, MadingSubmit, WorkDetail } from './pages/public/MadingPages';
import { Login, ForgotPassword, ResetPassword } from './pages/auth/AuthPages';
// Admin & portal modules are code-split so the public site stays light.
const ResourcePage = lazy(() => import('./pages/admin/ResourcePage'));
const ProfileContentAdmin = lazy(() => import('./pages/admin/ProfileContentAdmin'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const AnalyticsPage = lazy(() => import('./pages/admin/AnalyticsPage'));
const MediaManager = lazy(() => import('./pages/admin/MediaManager'));
const NavigationBuilder = lazy(() => import('./pages/admin/NavigationBuilder'));
const UsersAdmin = lazy(() => import('./pages/admin/UsersAdmin'));
const RolesAdmin = lazy(() => import('./pages/admin/RolesAdmin'));
const SettingsAdmin = lazy(() => import('./pages/admin/SettingsAdmin'));
const AuditLogPage = lazy(() => import('./pages/admin/AuditLogPage'));
const ComplaintsAdmin = lazy(() => import('./pages/admin/ComplaintsAdmin'));
const MadingAdmin = lazy(() => import('./pages/admin/MadingAdmin'));
const LibraryCirculation = lazy(() => import('./pages/admin/LibraryCirculation'));
const NotificationsAdmin = lazy(() => import('./pages/admin/NotificationsAdmin'));
const AnnouncementManager = lazy(() => import('./pages/admin/AnnouncementManager'));
const HomeSettings = lazy(() => import('./pages/admin/HomeSettings'));
const Reviews = lazy(() => import('./pages/public/Reviews'));
const ReviewsAdmin = lazy(() => import('./pages/admin/ReviewsAdmin'));
const Guide = lazy(() => import('./pages/admin/Guide'));
const BackupAdmin = lazy(() => import('./pages/admin/BackupAdmin'));
const PpdbAdmin = lazy(() => import('./pages/admin/PpdbAdmin'));
const OsisAdmin = lazy(() => import('./pages/admin/OsisAdmin'));
const CommentsAdmin = lazy(() => import('./pages/admin/CommentsAdmin'));
const PortalHome = lazy(() => import('./pages/portal/PortalHome'));

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mist">
        <span className="text-sm text-muted">Memuat sesi…</span>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

/** Verifikasi Google Search Console dari Pengaturan Situs (tanpa menyentuh kode). */
function GoogleVerification() {
  const { settings } = useSite();
  useEffect(() => {
    const code = (settings.google_site_verification || '').trim();
    if (!code) return;
    let el = document.querySelector('meta[name="google-site-verification"]');
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('name', 'google-site-verification');
      document.head.appendChild(el);
    }
    // Nilai boleh kode penuh atau hanya konten meta-nya.
    el.setAttribute('content', code.includes('content=') ? (code.match(/content=["']([^"']+)["']/) || [])[1] || code : code);
  }, [settings.google_site_verification]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SiteProvider>
          <GoogleVerification />
          <BootScreen />
          <ToastProvider>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/profil" element={<Profile />} />
                <Route path="/halaman/:slug" element={<CmsPage />} />
                <Route path="/akademik" element={<Academic />} />
                <Route path="/osis" element={<OsisPage />} />
                <Route path="/warga-sekolah" element={<People />} />
                <Route path="/berita" element={<News />} />
                <Route path="/berita/:slug" element={<NewsDetail />} />
                <Route path="/galeri" element={<Gallery />} />
                <Route path="/galeri/:slug" element={<GalleryDetail />} />
                <Route path="/informasi" element={<InfoHub />} />
                <Route path="/informasi/pengumuman" element={<Announcements />} />
                <Route path="/informasi/pengaduan" element={<Complaints />} />
                <Route path="/informasi/layanan" element={<Services />} />
                <Route path="/informasi/faq" element={<Faq />} />
                <Route path="/informasi/buku-tamu" element={<Guestbook />} />
                <Route path="/informasi/ppid" element={<Ppid />} />
                <Route path="/informasi/download" element={<Downloads />} />
                <Route path="/informasi/tautan" element={<Links />} />
                <Route path="/informasi/live" element={<Live />} />
                <Route path="/kalender" element={<KalenderAkademik />} />
                <Route path="/alumni" element={<Alumni />} />
                <Route path="/barang-hilang" element={<LostFound />} />
                <Route path="/spmb" element={<Ppdb />} />
                <Route path="/perpustakaan" element={<LibraryPage />} />
                <Route path="/perpustakaan/:id" element={<BookDetail />} />
                <Route path="/mading" element={<Mading />} />
                <Route path="/mading/kirim" element={<MadingSubmit />} />
                <Route path="/mading/karya/:slug" element={<WorkDetail />} />
                <Route path="/cari" element={<SearchPage />} />
                <Route path="/ulasan" element={<Reviews />} />
                <Route path="/kontak" element={<Contact />} />
                <Route path="/kebijakan-privasi" element={<PrivacyPage />} />
                <Route path="*" element={<NotFound />} />
              </Route>

              <Route path="/login" element={<Login />} />
              <Route path="/lupa-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              <Route path="/admin" element={<RequireAuth><AdminLayout /></RequireAuth>}>
                <Route index element={<Dashboard />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="modules" element={<ResourcePage resource="module_status" />} />
                <Route path="notifications" element={<NotificationsAdmin />} />
                <Route path="ulasan" element={<ReviewsAdmin />} />
                <Route path="panduan" element={<Guide />} />
                <Route path="backup" element={<BackupAdmin />} />
                <Route path="osis" element={<OsisAdmin />} />
                <Route path="cms/pages" element={<ResourcePage resource="pages" />} />
                <Route path="cms/news" element={<ResourcePage resource="news" />} />
                <Route path="cms/comments" element={<CommentsAdmin />} />
                <Route path="cms/news-categories" element={<ResourcePage resource="news_categories" />} />
                <Route path="cms/home" element={<HomeSettings />} />
                <Route path="cms/hero-slides" element={<ResourcePage resource="hero_slides" />} />
                <Route path="cms/osis-candidates" element={<ResourcePage resource="osis_candidates" />} />
                <Route path="cms/osis-officials" element={<ResourcePage resource="osis_officials" />} />
                <Route path="cms/videos" element={<ResourcePage resource="videos" />} />
                <Route path="cms/posters" element={<ResourcePage resource="posters" />} />
                <Route path="cms/banners" element={<AnnouncementManager />} />
                <Route path="cms/announcements" element={<ResourcePage resource="announcements" />} />
                <Route path="cms/agendas" element={<ResourcePage resource="agendas" />} />
                <Route path="cms/galleries" element={<ResourcePage resource="galleries" />} />
                <Route path="cms/gallery-items" element={<ResourcePage resource="gallery_items" />} />
                <Route path="cms/documents" element={<ResourcePage resource="documents" />} />
                <Route path="cms/links" element={<ResourcePage resource="links" />} />
                <Route path="cms/faqs" element={<ResourcePage resource="faqs" />} />
                <Route path="cms/services" element={<ResourcePage resource="services" />} />
                <Route path="cms/navigation" element={<NavigationBuilder />} />
                <Route path="cms/profile" element={<ProfileContentAdmin />} />
                <Route path="people" element={<ResourcePage resource="teachers" />} />
                <Route path="people/alumni" element={<ResourcePage resource="alumni" />} />
                <Route path="media" element={<MediaManager />} />
                <Route path="services/complaints" element={<ComplaintsAdmin />} />
                <Route path="services/guestbook" element={<ResourcePage resource="guestbook_entries" />} />
                <Route path="services/mading" element={<MadingAdmin />} />
                <Route path="services/ppid" element={<ResourcePage resource="public_information" />} />
                <Route path="services/info-requests" element={<ResourcePage resource="information_requests" />} />
                <Route path="services/contact" element={<ResourcePage resource="contact_messages" />} />
                <Route path="services/live" element={<ResourcePage resource="livestreams" />} />
                <Route path="services/letters" element={<ResourcePage resource="letter_requests" />} />
                <Route path="services/surveys" element={<ResourcePage resource="satisfaction_surveys" />} />
                <Route path="admissions" element={<PpdbAdmin />} />
                <Route path="academics/years" element={<ResourcePage resource="academic_years" />} />
                <Route path="academics/classes" element={<ResourcePage resource="classes" />} />
                <Route path="academics/subjects" element={<ResourcePage resource="subjects" />} />
                <Route path="academics/schedules" element={<ResourcePage resource="schedules" />} />
                <Route path="academics/students" element={<ResourcePage resource="students" />} />
                <Route path="academics/guardians" element={<ResourcePage resource="guardian_students" />} />
                <Route path="academics/points" element={<ResourcePage resource="student_points" />} />
                <Route path="academics/permissions" element={<ResourcePage resource="permission_requests" />} />
                <Route path="library/books" element={<ResourcePage resource="books" />} />
                <Route path="library/categories" element={<ResourcePage resource="book_categories" />} />
                <Route path="library/circulation" element={<LibraryCirculation />} />
                <Route path="library/reservations" element={<ResourcePage resource="reservations" />} />
                <Route path="library/digital" element={<ResourcePage resource="book_digital" />} />
                <Route path="operations/letters-in" element={<ResourcePage resource="incoming_letters" />} />
                <Route path="operations/letters-out" element={<ResourcePage resource="outgoing_letters" />} />
                <Route path="operations/meetings" element={<ResourcePage resource="meetings" />} />
                <Route path="operations/assets" element={<ResourcePage resource="assets" />} />
                <Route path="operations/bookings" element={<ResourcePage resource="facility_bookings" />} />
                <Route path="operations/found-items" element={<ResourcePage resource="found_items" />} />
                <Route path="users" element={<UsersAdmin />} />
                <Route path="roles" element={<RolesAdmin />} />
                <Route path="settings" element={<SettingsAdmin />} />
                <Route path="audit" element={<AuditLogPage />} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Route>

              <Route path="/portal" element={<RequireAuth><PortalLayout /></RequireAuth>}>
                <Route index element={<PortalHome />} />
              </Route>
            </Routes>
          </ToastProvider>
        </SiteProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
