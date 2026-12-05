export type UserRole = 'USER' | 'ADMIN';
export type ThemeMode = 'light' | 'dark';
export type RevelationType = 'Meccan' | 'Medinan';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface SurahSummary {
  number: number;
  name: string;
  englishName: string;
  englishMeaning: string;
  revelationType: RevelationType;
  ayahCount: number;
  startPage: number;
  startJuz: number;
}

export interface AyahItem {
  id: number; // Global ayah number 1..6236
  surahNumber: number;
  surahName?: string;
  surahEnglishName?: string;
  numberInSurah: number;
  textUthmani: string;
  juz: number;
  manzil: number;
  page: number;
  ruku: number;
  hizbQuarter: number;
  sajda: boolean;
  translations?: Record<string, string>;
  tafsir?: {
    editionId: string;
    editionName: string;
    author: string;
    text: string;
  } | null;
}

export interface EditionMeta {
  id: string;
  language: string;
  languageName: string;
  name: string;
  author: string;
  source: string;
  isActive: boolean;
}

export interface ReciterInfo {
  id: string;
  name: string;
  arabicName: string;
  style: string;
  bitrate: number;
  audioBaseUrl: string;
  surahAudioBaseUrl: string | null;
  surahAudioSupported: boolean;
  sourceAttribution: string;
  isActive: boolean;
  isFavorite?: boolean;
}

export interface BookmarkRecord {
  id: string;
  userId: string;
  surahNumber: number;
  ayahId: number;
  numberInSurah: number;
  surahName: string;
  surahEnglishName: string;
  textUthmani: string;
  note: string | null;
  colorTag: string;
  createdAt: string;
}

export interface ReadingHistoryRecord {
  id: string;
  userId: string;
  surahNumber: number;
  surahName: string;
  surahEnglishName: string;
  ayahNumber: number;
  globalAyahId: number;
  page: number;
  juz: number;
  readAt: string;
}

export interface ReadingGoalRecord {
  userId: string;
  dailyAyahTarget: number;
  ayahsReadToday: number;
  streakDays: number;
  totalAyahsRead: number;
  lastReadDate: string | null;
}

export interface UserPreferencesRecord {
  userId: string;
  theme: ThemeMode;
  arabicFontSize: number;
  translationFontSize: number;
  selectedTranslations: string[];
  selectedTafsir: string;
  selectedReciter: string;
  showTranslation: boolean;
  ramadanMode: boolean;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string;
}

export interface PrayerTimeSettingRecord {
  userId: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  calculationMethod: string;
  madhab: 'Shafi' | 'Hanafi';
  hijriAdjustment: number;
}

export interface PrayerTimesResponse {
  date: string;
  hijri: {
    formatted: string;
    day: string;
    month: string;
    year: string;
  };
  location: {
    city: string;
    country: string;
    latitude: number;
    longitude: number;
  };
  calculationMethod: string;
  madhab: string;
  times: {
    fajr: string;
    sunrise: string;
    dhuhr: string;
    asr: string;
    maghrib: string;
    isha: string;
  };
  nextPrayer: {
    name: string;
    time: string;
  } | null;
  qiblaDirectionDegrees: number;
}

export interface RecentAudioPlayRecord {
  id: string;
  userId: string;
  reciterId: string;
  reciterName: string;
  surahNumber: number;
  surahEnglishName: string;
  ayahNumber: number;
  playedAt: string;
}

export interface AdminStatsResponse {
  totalUsers: number;
  activeUsers: number;
  totalBookmarks: number;
  totalReadingLogs: number;
  activeTranslations: number;
  activeTafsirSources: number;
  activeReciters: number;
  recentErrorCount: number;
  storageMode: 'postgresql' | 'dev-fallback';
}

export interface ErrorLogRecord {
  id: string;
  method: string;
  path: string;
  status: number;
  message: string;
  userId: string | null;
  createdAt: string;
}
