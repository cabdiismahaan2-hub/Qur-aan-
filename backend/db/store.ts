import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Pool } from 'pg';
import { env } from '../config/env.ts';
import { quranCorpus } from './quranCorpus.ts';
import type {
  AdminStatsResponse,
  BookmarkRecord,
  EditionMeta,
  ErrorLogRecord,
  PrayerTimeSettingRecord,
  PublicUser,
  ReadingGoalRecord,
  ReadingHistoryRecord,
  RecentAudioPlayRecord,
  ReciterInfo,
  UserPreferencesRecord,
  UserRole,
} from '../../shared/types.ts';

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

interface ResetTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  usedAt: string | null;
}

interface StoreData {
  users: StoredUser[];
  resetTokens: ResetTokenRecord[];
  bookmarks: BookmarkRecord[];
  readingHistory: ReadingHistoryRecord[];
  readingGoals: ReadingGoalRecord[];
  preferences: UserPreferencesRecord[];
  prayerSettings: PrayerTimeSettingRecord[];
  recentAudioPlays: RecentAudioPlayRecord[];
  favoriteReciters: Array<{ userId: string; reciterId: string }>;
  errorLogs: ErrorLogRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'backend', 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

const emptyStore = (): StoreData => ({
  users: [],
  resetTokens: [],
  bookmarks: [],
  readingHistory: [],
  readingGoals: [],
  preferences: [],
  prayerSettings: [],
  recentAudioPlays: [],
  favoriteReciters: [],
  errorLogs: [],
});

export class AppStore {
  private data: StoreData;
  private pgPool: Pool | null = null;
  private storageMode: 'postgresql' | 'file-store' = 'file-store';

  constructor() {
    if (env.databaseUrl) {
      this.pgPool = new Pool({ connectionString: env.databaseUrl, max: 10 });
      this.pgPool.on('error', (err) => {
        console.error('PostgreSQL pool error:', err);
      });
      this.storageMode = 'postgresql';
    }
    this.data = this.loadFromDisk();
  }

  private loadFromDisk(): StoreData {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as Partial<StoreData>;
        return { ...emptyStore(), ...parsed };
      }
    } catch (err) {
      console.error('Failed to load store.json, starting fresh:', err);
    }
    return emptyStore();
  }

  private persist(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
      fs.renameSync(tmp, STORE_PATH);
    } catch (err) {
      console.error('Failed to persist store:', err);
    }
  }

  getMode(): 'postgresql' | 'file-store' {
    return this.storageMode;
  }

  toPublicUser(u: StoredUser): PublicUser {
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt,
    };
  }

  hasAdmin(): boolean {
    return this.data.users.some((u) => u.role === 'ADMIN');
  }

  findUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.data.users.find((u) => u.email === normalized);
  }

  findUserById(id: string): StoredUser | undefined {
    return this.data.users.find((u) => u.id === id);
  }

  createUser(params: { email: string; name: string; passwordHash: string; role?: UserRole }): StoredUser {
    const user: StoredUser = {
      id: crypto.randomUUID(),
      email: params.email.trim().toLowerCase(),
      name: params.name.trim(),
      passwordHash: params.passwordHash,
      role: params.role || 'USER',
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    this.data.users.push(user);
    this.getOrCreatePreferences(user.id);
    this.getOrCreateGoal(user.id);
    this.getOrCreatePrayerSettings(user.id);
    this.persist();
    return user;
  }

  updateUser(id: string, patch: Partial<Pick<StoredUser, 'name' | 'passwordHash' | 'role' | 'isActive'>>): StoredUser | null {
    const user = this.findUserById(id);
    if (!user) return null;
    if (patch.name !== undefined) user.name = patch.name;
    if (patch.passwordHash !== undefined) user.passwordHash = patch.passwordHash;
    if (patch.role !== undefined) user.role = patch.role;
    if (patch.isActive !== undefined) user.isActive = patch.isActive;
    this.persist();
    return user;
  }

  listUsers(): PublicUser[] {
    return this.data.users.map((u) => this.toPublicUser(u));
  }

  createResetToken(userId: string, tokenHash: string, expiresAt: string): void {
    this.data.resetTokens.push({
      id: crypto.randomUUID(),
      userId,
      tokenHash,
      expiresAt,
      usedAt: null,
    });
    this.persist();
  }

  consumeResetToken(tokenHash: string): string | null {
    const now = Date.now();
    const record = this.data.resetTokens.find(
      (t) => t.tokenHash === tokenHash && !t.usedAt && new Date(t.expiresAt).getTime() > now,
    );
    if (!record) return null;
    record.usedAt = new Date().toISOString();
    this.persist();
    return record.userId;
  }

  getOrCreatePreferences(userId: string): UserPreferencesRecord {
    let prefs = this.data.preferences.find((p) => p.userId === userId);
    if (!prefs) {
      prefs = {
        userId,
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
      this.data.preferences.push(prefs);
      this.persist();
    }
    return prefs;
  }

  updatePreferences(userId: string, patch: Partial<Omit<UserPreferencesRecord, 'userId'>>): UserPreferencesRecord {
    const prefs = this.getOrCreatePreferences(userId);
    Object.assign(prefs, patch);
    this.persist();
    return prefs;
  }

  getOrCreateGoal(userId: string): ReadingGoalRecord {
    let goal = this.data.readingGoals.find((g) => g.userId === userId);
    if (!goal) {
      goal = {
        userId,
        dailyAyahTarget: 20,
        ayahsReadToday: 0,
        streakDays: 0,
        totalAyahsRead: 0,
        lastReadDate: null,
      };
      this.data.readingGoals.push(goal);
      this.persist();
    }
    const today = new Date().toISOString().slice(0, 10);
    if (goal.lastReadDate && goal.lastReadDate !== today) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      if (goal.lastReadDate !== yesterday) {
        goal.streakDays = 0;
      }
      goal.ayahsReadToday = 0;
    }
    return goal;
  }

  updateGoalTarget(userId: string, dailyAyahTarget: number): ReadingGoalRecord {
    const goal = this.getOrCreateGoal(userId);
    goal.dailyAyahTarget = dailyAyahTarget;
    this.persist();
    return goal;
  }

  logGoalProgress(userId: string, ayahsCompleted: number): ReadingGoalRecord {
    const goal = this.getOrCreateGoal(userId);
    const today = new Date().toISOString().slice(0, 10);
    if (goal.lastReadDate !== today) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      goal.streakDays = goal.lastReadDate === yesterday ? goal.streakDays + 1 : 1;
      goal.ayahsReadToday = 0;
      goal.lastReadDate = today;
    }
    goal.ayahsReadToday += ayahsCompleted;
    goal.totalAyahsRead += ayahsCompleted;
    this.persist();
    return goal;
  }

  getOrCreatePrayerSettings(userId: string): PrayerTimeSettingRecord {
    let setting = this.data.prayerSettings.find((s) => s.userId === userId);
    if (!setting) {
      setting = {
        userId,
        city: 'Mecca',
        country: 'Saudi Arabia',
        latitude: 21.4225,
        longitude: 39.8262,
        calculationMethod: 'UmmAlQura',
        madhab: 'Shafi',
        hijriAdjustment: 0,
      };
      this.data.prayerSettings.push(setting);
      this.persist();
    }
    return setting;
  }

  updatePrayerSettings(userId: string, patch: Partial<Omit<PrayerTimeSettingRecord, 'userId'>>): PrayerTimeSettingRecord {
    const setting = this.getOrCreatePrayerSettings(userId);
    Object.assign(setting, patch);
    this.persist();
    return setting;
  }

  listBookmarks(userId: string): BookmarkRecord[] {
    return this.data.bookmarks
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  upsertBookmark(params: {
    userId: string;
    surahNumber: number;
    ayahId: number;
    note?: string | null;
    colorTag?: string;
  }): BookmarkRecord {
    const ayah = quranCorpus.ayahById.get(params.ayahId);
    const surah = quranCorpus.surahMap.get(params.surahNumber);
    if (!ayah || !surah || ayah.surahNumber !== params.surahNumber) {
      throw new Error('Invalid Surah or Ayah reference');
    }

    const existing = this.data.bookmarks.find(
      (b) => b.userId === params.userId && b.ayahId === params.ayahId,
    );
    if (existing) {
      existing.note = params.note ?? existing.note;
      existing.colorTag = params.colorTag ?? existing.colorTag;
      this.persist();
      return existing;
    }

    const record: BookmarkRecord = {
      id: crypto.randomUUID(),
      userId: params.userId,
      surahNumber: params.surahNumber,
      ayahId: params.ayahId,
      numberInSurah: ayah.numberInSurah,
      surahName: surah.name,
      surahEnglishName: surah.englishName,
      textUthmani: ayah.textUthmani,
      note: params.note ?? null,
      colorTag: params.colorTag || 'emerald',
      createdAt: new Date().toISOString(),
    };
    this.data.bookmarks.push(record);
    this.persist();
    return record;
  }

  deleteBookmark(userId: string, bookmarkId: string): boolean {
    const idx = this.data.bookmarks.findIndex((b) => b.id === bookmarkId && b.userId === userId);
    if (idx === -1) return false;
    this.data.bookmarks.splice(idx, 1);
    this.persist();
    return true;
  }

  listReadingHistory(userId: string, limit = 25): ReadingHistoryRecord[] {
    return this.data.readingHistory
      .filter((h) => h.userId === userId)
      .sort((a, b) => b.readAt.localeCompare(a.readAt))
      .slice(0, limit);
  }

  addReadingHistory(params: {
    userId: string;
    surahNumber: number;
    ayahNumber: number;
    globalAyahId: number;
    page: number;
    juz: number;
  }): ReadingHistoryRecord {
    const surah = quranCorpus.surahMap.get(params.surahNumber);
    const entry: ReadingHistoryRecord = {
      id: crypto.randomUUID(),
      userId: params.userId,
      surahNumber: params.surahNumber,
      surahName: surah?.name || '',
      surahEnglishName: surah?.englishName || '',
      ayahNumber: params.ayahNumber,
      globalAyahId: params.globalAyahId,
      page: params.page,
      juz: params.juz,
      readAt: new Date().toISOString(),
    };
    this.data.readingHistory.unshift(entry);
    // Keep last 200 entries per user
    const userHistory = this.data.readingHistory.filter((h) => h.userId === params.userId);
    if (userHistory.length > 200) {
      const oldestId = userHistory[userHistory.length - 1].id;
      const removeIdx = this.data.readingHistory.findIndex((h) => h.id === oldestId);
      if (removeIdx !== -1) this.data.readingHistory.splice(removeIdx, 1);
    }
    this.persist();
    return entry;
  }

  listRecentAudio(userId: string, limit = 15): RecentAudioPlayRecord[] {
    return this.data.recentAudioPlays
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.playedAt.localeCompare(a.playedAt))
      .slice(0, limit);
  }

  addRecentAudio(params: { userId: string; reciterId: string; surahNumber: number; ayahNumber: number }): RecentAudioPlayRecord {
    const reciter = quranCorpus.reciters.find((r) => r.id === params.reciterId);
    const surah = quranCorpus.surahMap.get(params.surahNumber);
    const entry: RecentAudioPlayRecord = {
      id: crypto.randomUUID(),
      userId: params.userId,
      reciterId: params.reciterId,
      reciterName: reciter?.name || params.reciterId,
      surahNumber: params.surahNumber,
      surahEnglishName: surah?.englishName || `Surah ${params.surahNumber}`,
      ayahNumber: params.ayahNumber,
      playedAt: new Date().toISOString(),
    };
    this.data.recentAudioPlays.unshift(entry);
    this.data.recentAudioPlays = this.data.recentAudioPlays.slice(0, 300);
    this.persist();
    return entry;
  }

  getFavoriteReciterIds(userId: string): string[] {
    return this.data.favoriteReciters.filter((f) => f.userId === userId).map((f) => f.reciterId);
  }

  toggleFavoriteReciter(userId: string, reciterId: string): boolean {
    const idx = this.data.favoriteReciters.findIndex(
      (f) => f.userId === userId && f.reciterId === reciterId,
    );
    if (idx !== -1) {
      this.data.favoriteReciters.splice(idx, 1);
      this.persist();
      return false;
    }
    this.data.favoriteReciters.push({ userId, reciterId });
    this.persist();
    return true;
  }

  recordError(entry: Omit<ErrorLogRecord, 'id' | 'createdAt'>): void {
    this.data.errorLogs.unshift({
      id: crypto.randomUUID(),
      ...entry,
      createdAt: new Date().toISOString(),
    });
    this.data.errorLogs = this.data.errorLogs.slice(0, 100);
    this.persist();
  }

  listErrorLogs(): ErrorLogRecord[] {
    return this.data.errorLogs;
  }

  getAdminStats(): AdminStatsResponse {
    return {
      totalUsers: this.data.users.length,
      activeUsers: this.data.users.filter((u) => u.isActive).length,
      totalBookmarks: this.data.bookmarks.length,
      totalReadingLogs: this.data.readingHistory.length,
      activeTranslations: quranCorpus.translationEditions.filter((t) => t.isActive).length,
      activeTafsirSources: quranCorpus.tafsirEditions.filter((t) => t.isActive).length,
      activeReciters: quranCorpus.reciters.filter((r) => r.isActive).length,
      recentErrorCount: this.data.errorLogs.length,
      storageMode: this.storageMode,
    };
  }

  addOrUpdateTranslationEdition(ed: EditionMeta): EditionMeta {
    const idx = quranCorpus.translationEditions.findIndex((t) => t.id === ed.id);
    if (idx !== -1) {
      quranCorpus.translationEditions[idx] = { ...quranCorpus.translationEditions[idx], ...ed };
      return quranCorpus.translationEditions[idx];
    }
    quranCorpus.translationEditions.push(ed);
    return ed;
  }

  addOrUpdateTafsirEdition(ed: EditionMeta): EditionMeta {
    const idx = quranCorpus.tafsirEditions.findIndex((t) => t.id === ed.id);
    if (idx !== -1) {
      quranCorpus.tafsirEditions[idx] = { ...quranCorpus.tafsirEditions[idx], ...ed };
      return quranCorpus.tafsirEditions[idx];
    }
    quranCorpus.tafsirEditions.push(ed);
    return ed;
  }

  addOrUpdateReciter(reciter: ReciterInfo): ReciterInfo {
    const idx = quranCorpus.reciters.findIndex((r) => r.id === reciter.id);
    if (idx !== -1) {
      quranCorpus.reciters[idx] = { ...quranCorpus.reciters[idx], ...reciter };
      return quranCorpus.reciters[idx];
    }
    quranCorpus.reciters.push(reciter);
    return reciter;
  }

  async checkDatabaseHealth(): Promise<boolean> {
    if (!this.pgPool) return true;
    try {
      await this.pgPool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }
}

export const store = new AppStore();
