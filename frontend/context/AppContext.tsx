import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setApiErrorHandlers, setAuthToken } from '../services/apiClient.ts';
import type {
  BookmarkRecord,
  EditionMeta,
  PublicUser,
  ReadingGoalRecord,
  ReadingHistoryRecord,
  RecentAudioPlayRecord,
  ReciterInfo,
  SurahSummary,
  ThemeMode,
  UserPreferencesRecord,
} from '../../shared/types.ts';

export type AppView =
  | 'dashboard'
  | 'reader'
  | 'audio'
  | 'prayer'
  | 'bookmarks'
  | 'settings'
  | 'admin';

export interface ReaderTarget {
  mode: 'surah' | 'juz' | 'hizb' | 'page';
  value: number;
  highlightAyah?: number;
}

const DEFAULT_PREFS: UserPreferencesRecord = {
  userId: 'guest',
  theme: 'light',
  arabicFontSize: 30,
  translationFontSize: 16,
  selectedTranslations: ['en.sahih', 'so.abduh'],
  selectedTafsir: 'ar.muyassar',
  selectedReciter: 'ar.alafasy',
  showTranslation: true,
  ramadanMode: false,
  dailyReminderEnabled: true,
  dailyReminderTime: '06:00',
};

interface AppContextValue {
  view: AppView;
  setView: (view: AppView) => void;
  readerTarget: ReaderTarget;
  openReader: (target: ReaderTarget) => void;
  user: PublicUser | null;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, name: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setSession: (user: PublicUser, token: string) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  preferences: UserPreferencesRecord;
  updatePreferences: (patch: Partial<UserPreferencesRecord>) => Promise<void>;
  surahs: SurahSummary[];
  translationEditions: EditionMeta[];
  tafsirEditions: EditionMeta[];
  reciters: ReciterInfo[];
  refreshReciters: () => Promise<void>;
  bookmarks: BookmarkRecord[];
  toggleBookmark: (params: { surahNumber: number; ayahId: number; note?: string }) => Promise<void>;
  removeBookmark: (bookmarkId: string) => Promise<void>;
  lastRead: ReadingHistoryRecord | null;
  readingHistory: ReadingHistoryRecord[];
  recordReadPosition: (params: {
    surahNumber: number;
    ayahNumber: number;
    globalAyahId: number;
    page: number;
    juz: number;
  }) => Promise<void>;
  readingGoal: ReadingGoalRecord;
  updateDailyTarget: (target: number) => Promise<void>;
  logAyahsRead: (count: number) => Promise<void>;
  recentAudio: RecentAudioPlayRecord[];
  refreshUserData: () => Promise<void>;
  serviceNotice: string | null;
  dismissServiceNotice: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [view, setView] = useState<AppView>('dashboard');
  const [readerTarget, setReaderTarget] = useState<ReaderTarget>({ mode: 'surah', value: 1 });
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('albayan_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [preferences, setPreferences] = useState<UserPreferencesRecord>(DEFAULT_PREFS);
  const [surahs, setSurahs] = useState<SurahSummary[]>([]);
  const [translationEditions, setTranslationEditions] = useState<EditionMeta[]>([]);
  const [tafsirEditions, setTafsirEditions] = useState<EditionMeta[]>([]);
  const [reciters, setReciters] = useState<ReciterInfo[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [readingHistory, setReadingHistory] = useState<ReadingHistoryRecord[]>([]);
  const [lastRead, setLastRead] = useState<ReadingHistoryRecord | null>(() => {
    try {
      const saved = localStorage.getItem('albayan_last_read');
      return saved ? (JSON.parse(saved) as ReadingHistoryRecord) : null;
    } catch {
      return null;
    }
  });
  const [readingGoal, setReadingGoal] = useState<ReadingGoalRecord>({
    userId: 'guest',
    dailyAyahTarget: 20,
    ayahsReadToday: 0,
    streakDays: 0,
    totalAyahsRead: 0,
    lastReadDate: null,
  });
  const [recentAudio, setRecentAudio] = useState<RecentAudioPlayRecord[]>([]);
  const [serviceNotice, setServiceNotice] = useState<string | null>(null);

  useEffect(() => {
    setApiErrorHandlers({
      onUnauthorized: () => {
        setAuthToken(null);
        setUser(null);
        setBookmarks([]);
        setReadingHistory([]);
        setRecentAudio([]);
        setPreferences(DEFAULT_PREFS);
        setServiceNotice('Your session has expired. Please sign in again.');
        setAuthModalOpen(true);
      },
      onServiceUnavailable: (message) => {
        setServiceNotice(message || 'Database or service is temporarily unavailable.');
      },
    });
  }, []);

  // Apply dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('albayan_theme', theme);
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  // Initial public corpus metadata load
  useEffect(() => {
    Promise.all([
      api.getSurahs(),
      api.getTranslations(),
      api.getTafsirEditions(),
      api.getReciters(),
    ])
      .then(([sRes, trRes, tfRes, recRes]) => {
        setSurahs(sRes.surahs);
        setTranslationEditions(trRes.editions);
        setTafsirEditions(tfRes.editions);
        setReciters(recRes.reciters);
      })
      .catch((err) => {
        console.error('Failed to load initial Quran metadata:', err);
        setServiceNotice(err instanceof Error ? err.message : 'Unable to reach Quran API server.');
      });
  }, []);

  const refreshReciters = useCallback(async () => {
    const res = await api.getReciters();
    setReciters(res.reciters);
  }, []);

  const refreshUserData = useCallback(async () => {
    if (!user) return;
    try {
      const [prefRes, bmRes, histRes, goalRes, recAudioRes, recRes] = await Promise.all([
        api.getPreferences(),
        api.getBookmarks(),
        api.getReadingHistory(),
        api.getReadingGoal(),
        api.getRecentAudio(),
        api.getReciters(),
      ]);
      setPreferences(prefRes.preferences);
      setTheme(prefRes.preferences.theme);
      setBookmarks(bmRes.bookmarks);
      setReadingHistory(histRes.history);
      setLastRead(histRes.history[0] || null);
      setReadingGoal(goalRes.goal);
      setRecentAudio(recAudioRes.items);
      setReciters(recRes.reciters);
    } catch (err) {
      console.error('Failed to sync user data:', err);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void refreshUserData();
    }
  }, [user, refreshUserData]);

  const setSession = useCallback((nextUser: PublicUser, token: string) => {
    setAuthToken(token);
    setUser(nextUser);
    setAuthModalOpen(false);
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setSession(res.user, res.token);
  };

  const register = async (email: string, name: string, password: string) => {
    const res = await api.register({ email, name, password });
    setSession(res.user, res.token);
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore if already expired
    }
    setAuthToken(null);
    setUser(null);
    setBookmarks([]);
    setReadingHistory([]);
    setRecentAudio([]);
    setPreferences(DEFAULT_PREFS);
    if (view === 'admin') {
      setView('dashboard');
    }
  };

  const updatePreferences = async (patch: Partial<UserPreferencesRecord>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
    if (patch.theme) setTheme(patch.theme);
    if (user) {
      const res = await api.updatePreferences(patch);
      setPreferences(res.preferences);
    }
  };

  const toggleTheme = () => {
    const next: ThemeMode = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    void updatePreferences({ theme: next });
  };

  const openReader = (target: ReaderTarget) => {
    setReaderTarget(target);
    setView('reader');
  };

  const toggleBookmark = async (params: { surahNumber: number; ayahId: number; note?: string }) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const existing = bookmarks.find((b) => b.ayahId === params.ayahId);
    if (existing && params.note === undefined) {
      await api.deleteBookmark(existing.id);
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
      return;
    }
    const res = await api.saveBookmark(params);
    setBookmarks((prev) => {
      const filtered = prev.filter((b) => b.ayahId !== res.bookmark.ayahId);
      return [res.bookmark, ...filtered];
    });
  };

  const removeBookmark = async (bookmarkId: string) => {
    if (!user) return;
    await api.deleteBookmark(bookmarkId);
    setBookmarks((prev) => prev.filter((b) => b.id !== bookmarkId));
  };

  const recordReadPosition = async (params: {
    surahNumber: number;
    ayahNumber: number;
    globalAyahId: number;
    page: number;
    juz: number;
  }) => {
    const surah = surahs.find((s) => s.number === params.surahNumber);
    const localRecord: ReadingHistoryRecord = {
      id: `local-${Date.now()}`,
      userId: user?.id || 'guest',
      surahNumber: params.surahNumber,
      surahName: surah?.name || '',
      surahEnglishName: surah?.englishName || '',
      ayahNumber: params.ayahNumber,
      globalAyahId: params.globalAyahId,
      page: params.page,
      juz: params.juz,
      readAt: new Date().toISOString(),
    };
    setLastRead(localRecord);
    try {
      localStorage.setItem('albayan_last_read', JSON.stringify(localRecord));
    } catch {
      // ignore
    }
    if (user) {
      const res = await api.logReadingHistory(params);
      setLastRead(res.entry);
      setReadingHistory((prev) => [res.entry, ...prev].slice(0, 25));
    }
  };

  const updateDailyTarget = async (target: number) => {
    setReadingGoal((prev) => ({ ...prev, dailyAyahTarget: target }));
    if (user) {
      const res = await api.updateReadingGoal(target);
      setReadingGoal(res.goal);
    }
  };

  const logAyahsRead = async (count: number) => {
    if (user) {
      const res = await api.logGoalProgress(count);
      setReadingGoal(res.goal);
    } else {
      setReadingGoal((prev) => ({
        ...prev,
        ayahsReadToday: prev.ayahsReadToday + count,
        totalAyahsRead: prev.totalAyahsRead + count,
      }));
    }
  };

  return (
    <AppContext.Provider
      value={{
        view,
        setView,
        readerTarget,
        openReader,
        user,
        authModalOpen,
        setAuthModalOpen,
        login,
        register,
        logout,
        setSession,
        theme,
        toggleTheme,
        preferences,
        updatePreferences,
        surahs,
        translationEditions,
        tafsirEditions,
        reciters,
        refreshReciters,
        bookmarks,
        toggleBookmark,
        removeBookmark,
        lastRead,
        readingHistory,
        recordReadPosition,
        readingGoal,
        updateDailyTarget,
        logAyahsRead,
        recentAudio,
        refreshUserData,
        serviceNotice,
        dismissServiceNotice: () => setServiceNotice(null),
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
