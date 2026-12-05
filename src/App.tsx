import React, { useState } from 'react';
import { AppProvider, useApp } from '../frontend/context/AppContext.tsx';
import { AudioProvider } from '../frontend/context/AudioContext.tsx';
import { ErrorBoundary } from '../frontend/components/ErrorBoundary.tsx';
import { Header } from '../frontend/components/Header.tsx';
import { Sidebar } from '../frontend/components/Sidebar.tsx';
import { PersistentAudioBar } from '../frontend/components/PersistentAudioBar.tsx';
import { AuthModal } from '../frontend/components/AuthModal.tsx';
import { OfflineIndicator } from '../frontend/components/OfflineIndicator.tsx';
import { DashboardPage } from '../frontend/pages/DashboardPage.tsx';
import { QuranReaderPage } from '../frontend/pages/QuranReaderPage.tsx';
import { AudioRecitersPage } from '../frontend/pages/AudioRecitersPage.tsx';
import { PrayerQiblaPage } from '../frontend/pages/PrayerQiblaPage.tsx';
import { BookmarksGoalsPage } from '../frontend/pages/BookmarksGoalsPage.tsx';
import { SettingsProfilePage } from '../frontend/pages/SettingsProfilePage.tsx';
import { AdminDashboardPage } from '../frontend/pages/AdminDashboardPage.tsx';

const AppShell: React.FC = () => {
  const { view, serviceNotice, dismissServiceNotice } = useApp();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6F0] text-[#141B18] dark:bg-[#07110D] dark:text-[#F3F0E6]">
      <Header onToggleMobileNav={() => setMobileNavOpen((o) => !o)} />

      {serviceNotice && (
        <div
          role="alert"
          className="border-b border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/60 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-4"
        >
          <span>{serviceNotice}</span>
          <button
            type="button"
            onClick={dismissServiceNotice}
            className="font-medium underline hover:no-underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-1">
        <Sidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl mx-auto">
          {view === 'dashboard' && <DashboardPage />}
          {view === 'reader' && <QuranReaderPage />}
          {view === 'audio' && <AudioRecitersPage />}
          {view === 'prayer' && <PrayerQiblaPage />}
          {view === 'bookmarks' && <BookmarksGoalsPage />}
          {view === 'settings' && <SettingsProfilePage />}
          {view === 'admin' && <AdminDashboardPage />}
        </main>
      </div>

      <PersistentAudioBar />
      <AuthModal />
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AudioProvider>
          <AppShell />
        </AudioProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}
