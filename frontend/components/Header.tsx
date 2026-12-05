import React from 'react';
import { Menu } from 'lucide-react';
import { useApp, type AppView } from '../context/AppContext.tsx';

interface HeaderProps {
  onToggleMobileNav: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'reader', label: 'Quran' },
  { id: 'audio', label: 'Audio' },
  { id: 'prayer', label: 'Prayer' },
  { id: 'bookmarks', label: 'Bookmarks' },
];

export const Header: React.FC<HeaderProps> = ({ onToggleMobileNav }) => {
  const { view, setView, user, setAuthModalOpen } = useApp();

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-[#E5E0D5] dark:border-[#1A3329] bg-[#F8F6F0]/95 dark:bg-[#07110D]/95 backdrop-blur-sm">
      <div className="h-full px-4 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleMobileNav}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-[#10261E] transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="font-display text-2xl font-bold tracking-tight text-[#064E3B] dark:text-[#F3F0E6] whitespace-nowrap shrink-0"
          >
            Al-Bayan
          </button>
        </div>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'text-[#064E3B] dark:text-[#10B981] border-[#B45309] dark:border-[#F59E0B]'
                    : 'text-stone-600 dark:text-stone-300 border-transparent hover:text-[#141B18] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => setView('settings')}
              className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-medium hover:bg-[#065F46] transition-colors whitespace-nowrap shrink-0"
            >
              {user.name.split(' ')[0]}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-medium hover:bg-[#065F46] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
