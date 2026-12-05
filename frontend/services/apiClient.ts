import type {
  AdminStatsResponse,
  AyahItem,
  BookmarkRecord,
  EditionMeta,
  ErrorLogRecord,
  PrayerTimeSettingRecord,
  PrayerTimesResponse,
  PublicUser,
  ReadingGoalRecord,
  ReadingHistoryRecord,
  RecentAudioPlayRecord,
  ReciterInfo,
  SurahSummary,
  UserPreferencesRecord,
} from '../../shared/types.ts';

let memoryToken: string | null = null;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface ApiErrorHandlers {
  onUnauthorized?: () => void;
  onServiceUnavailable?: (message: string) => void;
}

let errorHandlers: ApiErrorHandlers = {};

export function setApiErrorHandlers(handlers: ApiErrorHandlers) {
  errorHandlers = handlers;
}

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(path, {
    ...init,
    headers,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = payload?.error || `Request failed with status ${res.status}`;
    if (res.status === 401 && memoryToken && !path.startsWith('/api/auth/login')) {
      errorHandlers.onUnauthorized?.();
    }
    if (res.status === 503) {
      errorHandlers.onServiceUnavailable?.(message);
    }
    throw new ApiError(res.status, message);
  }
  return payload as T;
}

export const api = {
  // Auth
  register: (body: { email: string; name: string; password: string }) =>
    apiFetch<{ user: PublicUser; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    apiFetch<{ user: PublicUser; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logout: () => apiFetch<{ message: string }>('/api/auth/logout', { method: 'POST' }),
  requestPasswordReset: (email: string) =>
    apiFetch<{ message: string; resetToken?: string }>('/api/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  confirmPasswordReset: (token: string, newPassword: string) =>
    apiFetch<{ message: string }>('/api/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),
  me: () => apiFetch<{ user: PublicUser }>('/api/auth/me'),

  // Users & Preferences
  updateProfile: (name: string) =>
    apiFetch<{ user: PublicUser }>('/api/users/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiFetch<{ message: string; token?: string }>('/api/users/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  getPreferences: () => apiFetch<{ preferences: UserPreferencesRecord }>('/api/users/preferences'),
  updatePreferences: (patch: Partial<UserPreferencesRecord>) =>
    apiFetch<{ preferences: UserPreferencesRecord }>('/api/users/preferences', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  // Quran
  getSurahs: (q?: string, revelation?: string) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (revelation) params.set('revelation', revelation);
    const qs = params.toString();
    return apiFetch<{ total: number; surahs: SurahSummary[]; attribution: string }>(
      `/api/surahs${qs ? `?${qs}` : ''}`,
    );
  },
  getSurahDetail: (number: number, translations: string[], tafsir?: string) => {
    const params = new URLSearchParams();
    if (translations.length > 0) params.set('translations', translations.join(','));
    if (tafsir) params.set('tafsir', tafsir);
    return apiFetch<{ surah: SurahSummary; ayahs: AyahItem[] }>(
      `/api/surahs/${number}?${params.toString()}`,
    );
  },
  getJuz: (juzNumber: number, translations: string[], tafsir?: string) => {
    const params = new URLSearchParams();
    if (translations.length > 0) params.set('translations', translations.join(','));
    if (tafsir) params.set('tafsir', tafsir);
    return apiFetch<{ juzNumber: number; count: number; ayahs: AyahItem[] }>(
      `/api/surahs/juz/${juzNumber}?${params.toString()}`,
    );
  },
  getHizb: (hizbNumber: number, translations: string[], tafsir?: string) => {
    const params = new URLSearchParams();
    if (translations.length > 0) params.set('translations', translations.join(','));
    if (tafsir) params.set('tafsir', tafsir);
    return apiFetch<{ hizbNumber: number; count: number; ayahs: AyahItem[] }>(
      `/api/surahs/hizb/${hizbNumber}?${params.toString()}`,
    );
  },
  getPage: (pageNumber: number, translations: string[], tafsir?: string) => {
    const params = new URLSearchParams();
    if (translations.length > 0) params.set('translations', translations.join(','));
    if (tafsir) params.set('tafsir', tafsir);
    return apiFetch<{ pageNumber: number; count: number; ayahs: AyahItem[] }>(
      `/api/surahs/page/${pageNumber}?${params.toString()}`,
    );
  },
  getDailyAyah: () => apiFetch<{ date: string; surah: SurahSummary; ayah: AyahItem }>('/api/ayahs/daily'),
  searchAyahs: (q: string, edition = 'en.sahih', page = 1) =>
    apiFetch<{
      query: string;
      pagination: { page: number; limit: number; total: number; totalPages: number };
      results: AyahItem[];
    }>(`/api/ayahs/search?q=${encodeURIComponent(q)}&edition=${encodeURIComponent(edition)}&page=${page}`),

  // Translations & Tafsir
  getTranslations: () => apiFetch<{ editions: EditionMeta[] }>('/api/translations'),
  getTafsirEditions: () => apiFetch<{ editions: EditionMeta[] }>('/api/tafsir'),
  searchTafsir: (q: string, editionId = 'ar.muyassar') =>
    apiFetch<{
      results: Array<{
        ayahId: number;
        surahNumber: number;
        surahName: string;
        surahEnglishName: string;
        numberInSurah: number;
        textUthmani: string;
        tafsirText: string;
      }>;
    }>(`/api/tafsir/search?q=${encodeURIComponent(q)}&editionId=${encodeURIComponent(editionId)}`),

  // Reciters & Audio
  getReciters: () => apiFetch<{ reciters: ReciterInfo[] }>('/api/reciters'),
  toggleFavoriteReciter: (id: string) =>
    apiFetch<{ reciterId: string; isFavorite: boolean }>(`/api/reciters/${encodeURIComponent(id)}/favorite`, {
      method: 'POST',
    }),
  getSurahAudio: (surahNumber: number, reciterId: string) =>
    apiFetch<{
      surah: SurahSummary;
      reciter: ReciterInfo;
      surahDownloadUrl: string | null;
      ayahTracks: Array<{ ayahId: number; numberInSurah: number; audioUrl: string }>;
    }>(`/api/audio/surah/${surahNumber}?reciterId=${encodeURIComponent(reciterId)}`),
  getRecentAudio: () => apiFetch<{ items: RecentAudioPlayRecord[] }>('/api/audio/recent'),
  logRecentAudio: (body: { reciterId: string; surahNumber: number; ayahNumber: number }) =>
    apiFetch<{ item: RecentAudioPlayRecord }>('/api/audio/recent', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Bookmarks, History & Goals
  getBookmarks: () => apiFetch<{ bookmarks: BookmarkRecord[] }>('/api/bookmarks'),
  saveBookmark: (body: { surahNumber: number; ayahId: number; note?: string | null; colorTag?: string }) =>
    apiFetch<{ bookmark: BookmarkRecord }>('/api/bookmarks', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteBookmark: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/bookmarks/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getReadingHistory: () => apiFetch<{ history: ReadingHistoryRecord[] }>('/api/reading-history'),
  getLastRead: () => apiFetch<{ lastRead: ReadingHistoryRecord | null }>('/api/reading-history/last'),
  logReadingHistory: (body: {
    surahNumber: number;
    ayahNumber: number;
    globalAyahId: number;
    page: number;
    juz: number;
  }) =>
    apiFetch<{ entry: ReadingHistoryRecord }>('/api/reading-history', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getReadingGoal: () => apiFetch<{ goal: ReadingGoalRecord }>('/api/reading-goals'),
  updateReadingGoal: (dailyAyahTarget: number) =>
    apiFetch<{ goal: ReadingGoalRecord }>('/api/reading-goals', {
      method: 'PUT',
      body: JSON.stringify({ dailyAyahTarget }),
    }),
  logGoalProgress: (ayahsCompleted: number) =>
    apiFetch<{ goal: ReadingGoalRecord }>('/api/reading-goals/log', {
      method: 'POST',
      body: JSON.stringify({ ayahsCompleted }),
    }),

  // Prayer Times & Qibla
  getPrayerTimes: (params: {
    lat: number;
    lng: number;
    city: string;
    country: string;
    method: string;
    madhab: string;
    hijriAdjustment?: number;
  }) => {
    const qs = new URLSearchParams({
      lat: String(params.lat),
      lng: String(params.lng),
      city: params.city,
      country: params.country,
      method: params.method,
      madhab: params.madhab,
      hijriAdjustment: String(params.hijriAdjustment || 0),
    });
    return apiFetch<PrayerTimesResponse>(`/api/prayer-times?${qs.toString()}`);
  },
  getPrayerSettings: () => apiFetch<{ settings: PrayerTimeSettingRecord }>('/api/prayer-times/settings'),
  updatePrayerSettings: (body: Omit<PrayerTimeSettingRecord, 'userId'>) =>
    apiFetch<{ settings: PrayerTimeSettingRecord }>('/api/prayer-times/settings', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  getQibla: (lat: number, lng: number) =>
    apiFetch<{ latitude: number; longitude: number; qiblaDirectionDegrees: number }>(
      `/api/qibla?lat=${lat}&lng=${lng}`,
    ),

  // Admin
  getAdminStatus: () =>
    apiFetch<{ adminClaimed: boolean; passcodeRequired: boolean; passcodeConfigured?: boolean }>(
      '/api/admin/status',
    ),
  claimAdmin: (body: { email: string; name: string; password: string; passcode: string }) =>
    apiFetch<{ user: PublicUser; token: string }>('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getAdminStats: () => apiFetch<{ stats: AdminStatsResponse }>('/api/admin/stats'),
  getAdminUsers: () => apiFetch<{ users: PublicUser[] }>('/api/admin/users'),
  updateAdminUser: (id: string, patch: { role?: 'USER' | 'ADMIN'; isActive?: boolean }) =>
    apiFetch<{ user: PublicUser }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  getAdminTranslations: () => apiFetch<{ editions: EditionMeta[] }>('/api/admin/translations'),
  toggleAdminTranslation: (id: string, isActive: boolean) =>
    apiFetch<{ edition: EditionMeta }>(`/api/admin/translations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  getAdminTafsir: () => apiFetch<{ editions: EditionMeta[] }>('/api/admin/tafsir'),
  toggleAdminTafsir: (id: string, isActive: boolean) =>
    apiFetch<{ edition: EditionMeta }>(`/api/admin/tafsir/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  getAdminReciters: () => apiFetch<{ reciters: ReciterInfo[] }>('/api/admin/reciters'),
  toggleAdminReciter: (id: string, isActive: boolean) =>
    apiFetch<{ reciter: ReciterInfo }>(`/api/admin/reciters/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  getAdminErrors: () => apiFetch<{ errors: ErrorLogRecord[] }>('/api/admin/errors'),
};
