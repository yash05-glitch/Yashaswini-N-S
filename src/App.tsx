import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider } from './context/AuthContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { HomePage } from './components/HomePage.tsx';
import { AboutPage, ContactPage } from './components/AboutAndContactPages.tsx';
import { FindLabsPage } from './components/FindLabsPage.tsx';
import { LabDetailsPage } from './components/LabDetailsPage.tsx';
import { ServicesPage } from './components/ServicesPage.tsx';
import { BookAppointmentPage, BookingConfirmationPage } from './components/BookingPages.tsx';
import { TrackSamplePage } from './components/TrackSamplePage.tsx';
import { MyReportsPage, SoilHealthCardPage } from './components/ReportsAndHealthCard.tsx';
import { AIAssistantPage } from './components/AIAssistantPage.tsx';
import { AuthPage } from './components/AuthPage.tsx';
import { FarmerWorkspace } from './components/FarmerWorkspace.tsx';
import { LabAdminWorkspace } from './components/LabAdminWorkspace.tsx';
import { SuperAdminWorkspace } from './components/SuperAdminWorkspace.tsx';
import { Appointment, PageId } from './types/soilcare.ts';

const VALID_PAGES: Set<PageId> = new Set([
  'home',
  'about',
  'labs',
  'lab-details',
  'services',
  'book',
  'booking-confirmation',
  'track',
  'farmer-dashboard',
  'my-appointments',
  'my-reports',
  'health-card',
  'ai-assistant',
  'farmer-profile',
  'lab-dashboard',
  'lab-services',
  'lab-appointments',
  'lab-upload-report',
  'super-admin',
  'contact',
  'auth',
]);

function readLocationRoute(): { page: PageId; params: Record<string, string> } {
  const search = new URLSearchParams(window.location.search);
  const rawPage = (search.get('page') || 'home') as PageId;
  const page: PageId = VALID_PAGES.has(rawPage) ? rawPage : 'home';
  const params: Record<string, string> = {};
  search.forEach((value, key) => {
    if (key !== 'page') params[key] = value;
  });
  return { page, params };
}

function AppShell() {
  const initial = readLocationRoute();
  const [currentPage, setCurrentPage] = useState<PageId>(initial.page);
  const [pageParams, setPageParams] = useState<Record<string, string>>(initial.params);
  const [bookingConfirmation, setBookingConfirmation] = useState<{
    appointment: Appointment;
    sampleCode: string;
    labName: string;
    supabaseSync?: { synced: boolean; code?: string; error?: string };
  } | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const next = readLocationRoute();
      setCurrentPage(next.page);
      setPageParams(next.params);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((page: PageId, params?: Record<string, string>) => {
    const nextParams = params || {};
    setCurrentPage(page);
    setPageParams(nextParams);

    const qs = new URLSearchParams();
    if (page !== 'home') {
      qs.set('page', page);
    }
    Object.entries(nextParams).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const nextUrl = qs.toString() ? `/?${qs.toString()}` : '/';
    window.history.pushState({}, '', nextUrl);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const renderPage = () => {
    switch (currentPage) {
      case 'home':
        return <HomePage onNavigate={navigate} />;
      case 'about':
        return <AboutPage onNavigate={navigate} />;
      case 'labs':
        return <FindLabsPage initialQuery={pageParams.q} onNavigate={navigate} />;
      case 'lab-details':
        return <LabDetailsPage labId={Number(pageParams.labId) || 1} onNavigate={navigate} />;
      case 'services':
        return <ServicesPage onNavigate={navigate} />;
      case 'book':
        return (
          <BookAppointmentPage
            initialLabId={pageParams.labId}
            initialServiceId={pageParams.serviceId}
            onNavigate={navigate}
            onBookingConfirmed={(payload) => {
              setBookingConfirmation(payload);
              navigate('booking-confirmation');
            }}
          />
        );
      case 'booking-confirmation':
        return <BookingConfirmationPage confirmation={bookingConfirmation} onNavigate={navigate} />;
      case 'track':
        return <TrackSamplePage initialCode={pageParams.code} onNavigate={navigate} />;
      case 'farmer-dashboard':
      case 'my-appointments':
      case 'farmer-profile':
        return <FarmerWorkspace activeView={currentPage} onNavigate={navigate} />;
      case 'my-reports':
        return <MyReportsPage onNavigate={navigate} />;
      case 'health-card':
        return <SoilHealthCardPage reportCode={pageParams.code} onNavigate={navigate} />;
      case 'ai-assistant':
        return <AIAssistantPage initialReportCode={pageParams.reportCode} />;
      case 'lab-dashboard':
      case 'lab-services':
      case 'lab-appointments':
      case 'lab-upload-report':
        return <LabAdminWorkspace activeView={currentPage} onNavigate={navigate} />;
      case 'super-admin':
        return <SuperAdminWorkspace onNavigate={navigate} />;
      case 'contact':
        return <ContactPage initialLabId={pageParams.labId} />;
      case 'auth':
        return <AuthPage onNavigate={navigate} />;
      default:
        return <HomePage onNavigate={navigate} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8EF] text-[#244333]">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm no-print">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <Navbar currentPage={currentPage} onNavigate={navigate} />
      <main className="flex-1">{renderPage()}</main>
      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
