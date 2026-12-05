import React from 'react';
import {
  Bookmark,
  BookOpen,
  Compass,
  Headphones,
  LayoutDashboard,
  Moon,
  Settings,
  Shield,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useApp, type AppView } from '../context/AppContext.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const SIDEBAR_LINKS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'reader', label: 'Quran Reader', icon: BookOpen },
  { id: 'audio', label: 'Audio Reciters', icon: Headphones },
  { id: 'prayer', label: 'Prayer & Qibla', icon: Compass },
  { id: 'bookmarks', label: 'Bookmarks & Goals', icon: Bookmark },
  { id: 'settings', label: 'Settings & Profile', icon: Settings },
  { id: 'admin', label: 'Admin Console', icon: Shield },
];

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const {
    view,
    setView,
    theme,
    toggleTheme,
    preferences,
    updatePreferences,
    openReader,
    surahs,
  } = useApp();

  const navigate = (next: AppView) => {
    setView(next);
    onCloseMobile();
  };

  const content = (
    <div className="flex flex-col h-full justify-between p-4 bg-[#F3EFE6] dark:bg-[#091611] border-r border-[#E5E0D5] dark:border-[#1A3329]">
      <div className="space-y-6">
        <div className="flex items-center justify-between lg:hidden">
          <span className="font-display text-xl font-bold text-[#064E3B] dark:text-[#F3F0E6]">
            Al-Bayan Quran
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="p-2 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-[#10261E]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Workspace navigation">
          {SIDEBAR_LINKS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#064E3B] text-white'
                    : 'text-stone-700 dark:text-stone-300 hover:bg-[#E8E2D4] dark:hover:bg-[#10261E]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-[#E5E0D5] dark:border-[#1A3329] space-y-3">
          <label className="block text-xs font-medium text-stone-600 dark:text-stone-400">
            Quick Jump to Surah
            <select
              aria-label="Quick Jump to Surah"
              value=""
              onChange={(e) => {
                const num = Number(e.target.value);
                if (num >= 1 && num <= 114) {
                  openReader({ mode: 'surah', value: num });
                  onCloseMobile();
                }
              }}
              className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] px-2.5 py-2 text-xs text-[#141B18] dark:text-[#F3F0E6]"
            >
              <option value="" disabled>
                Select Surah (1–114)
              </option>
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.englishName} ({s.name})
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-stone-600 dark:text-stone-400">
            Jump to Juz
            <select
              aria-label="Jump to Juz"
              value=""
              onChange={(e) => {
                const num = Number(e.target.value);
                if (num >= 1 && num <= 30) {
                  openReader({ mode: 'juz', value: num });
                  onCloseMobile();
                }
              }}
              className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] px-2.5 py-2 text-xs text-[#141B18] dark:text-[#F3F0E6]"
            >
              <option value="" disabled>
                Select Juz (1–30)
              </option>
              {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                <option key={j} value={j}>
                  Juz {j}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="pt-4 border-t border-[#E5E0D5] dark:border-[#1A3329] space-y-2">
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-[#E8E2D4] dark:hover:bg-[#10261E] transition-colors"
        >
          <span className="flex items-center gap-2">
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </span>
          <span className="text-stone-500 dark:text-stone-400">{theme === 'light' ? 'Off' : 'On'}</span>
        </button>

        <button
          type="button"
          onClick={() => void updatePreferences({ ramadanMode: !preferences.ramadanMode })}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            preferences.ramadanMode
              ? 'bg-[#B45309]/15 text-[#92400E] dark:text-[#FCD34D]'
              : 'text-stone-700 dark:text-stone-200 hover:bg-[#E8E2D4] dark:hover:bg-[#10261E]'
          }`}
        >
          <span className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5" />
            Ramadan Mode
          </span>
          <span>{preferences.ramadanMode ? 'Active' : 'Off'}</span>
        </button>

        <PWAInstallButton />
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 min-h-[calc(100vh-4rem)]">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full">{content}</div>
          <button
            type="button"
            aria-label="Close drawer backdrop"
            className="flex-1 bg-black/50"
            onClick={onCloseMobile}
          />
        </div>
      )}
    </>
  );
};
