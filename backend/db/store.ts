import crypto from 'crypto';
import { Prisma, type PrismaClient } from '@prisma/client';
import { env } from '../config/env.ts';
import { getPrismaClient } from './prisma.ts';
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
  ThemeMode,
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
  tokenVersion: number;
  createdAt: string;
}

export interface SecurityEventInput {
  eventType: string;
  actorUserId?: string | null;
  ipAddress?: string | null;
  details?: string | null;
}

export interface SecurityEventRecord {
  id: string;
  eventType: string;
  actorUserId: string | null;
  ipAddress: string | null;
  details: string | null;
  createdAt: string;
}

export type ClaimAdminResult =
  | { status: 'created'; user: StoredUser }
  | { status: 'already_claimed' }
  | { status: 'email_exists' };

export interface IDatabaseStore {
  getMode(): 'postgresql' | 'dev-fallback';
  toPublicUser(u: StoredUser): PublicUser;
  hasAdmin(): Promise<boolean>;
  claimInitialAdmin(params: {
    email: string;
    name: string;
    passwordHash: string;
    ipAddress?: string | null;
  }): Promise<ClaimAdminResult>;
  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserById(id: string): Promise<StoredUser | null>;
  createUser(params: {
    email: string;
    name: string;
    passwordHash: string;
    role?: UserRole;
  }): Promise<StoredUser>;
  updateUser(
    id: string,
    patch: {
      name?: string;
      passwordHash?: string;
      role?: UserRole;
      isActive?: boolean;
      incrementTokenVersion?: boolean;
    },
  ): Promise<StoredUser | null>;
  listUsers(limit?: number, offset?: number): Promise<PublicUser[]>;

  revokeToken(jti: string, userId: string, expiresAt: Date): Promise<void>;
  isTokenRevoked(jti: string): Promise<boolean>;

  createResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  consumeResetTokenAndUpdatePassword(
    tokenHash: string,
    newPasswordHash: string,
  ): Promise<{ userId: string } | null>;

  logSecurityEvent(event: SecurityEventInput): Promise<void>;
  listSecurityEvents(limit?: number): Promise<SecurityEventRecord[]>;

  getOrCreatePreferences(userId: string): Promise<UserPreferencesRecord>;
  updatePreferences(
    userId: string,
    patch: Partial<Omit<UserPreferencesRecord, 'userId'>>,
  ): Promise<UserPreferencesRecord>;

  getOrCreateGoal(userId: string): Promise<ReadingGoalRecord>;
  updateGoalTarget(userId: string, dailyAyahTarget: number): Promise<ReadingGoalRecord>;
  logGoalProgress(userId: string, ayahsCompleted: number): Promise<ReadingGoalRecord>;

  getOrCreatePrayerSettings(userId: string): Promise<PrayerTimeSettingRecord>;
  updatePrayerSettings(
    userId: string,
    patch: Partial<Omit<PrayerTimeSettingRecord, 'userId'>>,
  ): Promise<PrayerTimeSettingRecord>;

  listBookmarks(userId: string): Promise<BookmarkRecord[]>;
  upsertBookmark(params: {
    userId: string;
    surahNumber: number;
    ayahId: number;
    note?: string | null;
    colorTag?: string;
  }): Promise<BookmarkRecord>;
  deleteBookmark(userId: string, bookmarkId: string): Promise<boolean>;

  listReadingHistory(userId: string, limit?: number): Promise<ReadingHistoryRecord[]>;
  addReadingHistory(params: {
    userId: string;
    surahNumber: number;
    ayahNumber: number;
    globalAyahId: number;
    page: number;
    juz: number;
  }): Promise<ReadingHistoryRecord>;

  listRecentAudio(userId: string, limit?: number): Promise<RecentAudioPlayRecord[]>;
  addRecentAudio(params: {
    userId: string;
    reciterId: string;
    surahNumber: number;
    ayahNumber: number;
  }): Promise<RecentAudioPlayRecord>;

  getFavoriteReciterIds(userId: string): Promise<string[]>;
  toggleFavoriteReciter(userId: string, reciterId: string): Promise<boolean>;

  recordError(entry: Omit<ErrorLogRecord, 'id' | 'createdAt'>): Promise<void>;
  listErrorLogs(limit?: number): Promise<ErrorLogRecord[]>;

  getAdminStats(): Promise<AdminStatsResponse>;

  listTranslationEditions(): Promise<EditionMeta[]>;
  upsertTranslationEdition(ed: EditionMeta): Promise<EditionMeta>;
  patchTranslationEdition(
    id: string,
    patch: { isActive?: boolean; name?: string },
  ): Promise<EditionMeta | null>;

  listTafsirEditions(): Promise<EditionMeta[]>;
  upsertTafsirEdition(ed: EditionMeta): Promise<EditionMeta>;
  patchTafsirEdition(
    id: string,
    patch: { isActive?: boolean; name?: string },
  ): Promise<EditionMeta | null>;

  listReciters(): Promise<ReciterInfo[]>;
  upsertReciter(reciter: ReciterInfo): Promise<ReciterInfo>;
  patchReciter(
    id: string,
    patch: { isActive?: boolean; bitrate?: number },
  ): Promise<ReciterInfo | null>;

  ensureReferenceCatalogSeeded(): Promise<void>;
  checkDatabaseHealth(): Promise<{ healthy: boolean; mode: 'postgresql' | 'dev-fallback' }>;
}

const DEFAULT_PREFS = (userId: string): UserPreferencesRecord => ({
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
});

const DEFAULT_PRAYER_SETTINGS = (userId: string): PrayerTimeSettingRecord => ({
  userId,
  city: 'Mecca',
  country: 'Saudi Arabia',
  latitude: 21.4225,
  longitude: 39.8262,
  calculationMethod: 'UmmAlQura',
  madhab: 'Shafi',
  hijriAdjustment: 0,
});

function toPublicUserRecord(u: StoredUser): PublicUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    isActive: u.isActive,
    createdAt: u.createdAt,
  };
}

function mapPrismaUser(u: {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: 'USER' | 'ADMIN';
  isActive: boolean;
  tokenVersion: number;
  createdAt: Date;
}): StoredUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    passwordHash: u.passwordHash,
    role: u.role,
    isActive: u.isActive,
    tokenVersion: u.tokenVersion,
    createdAt: u.createdAt.toISOString(),
  };
}

function formatDateDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export class PrismaDatabaseStore implements IDatabaseStore {
  private prisma: PrismaClient;
  private catalogSeedPromise: Promise<void> | null = null;

  constructor(prismaClient?: PrismaClient) {
    this.prisma = prismaClient ?? getPrismaClient();
  }

  getMode(): 'postgresql' {
    return 'postgresql';
  }

  toPublicUser(u: StoredUser): PublicUser {
    return toPublicUserRecord(u);
  }

  async ensureReferenceCatalogSeeded(): Promise<void> {
    if (this.catalogSeedPromise) return this.catalogSeedPromise;

    this.catalogSeedPromise = (async () => {
      const surahCount = await this.prisma.surah.count();
      if (surahCount < quranCorpus.surahs.length) {
        await this.prisma.surah.createMany({
          data: quranCorpus.surahs.map((s) => ({
            id: s.number,
            number: s.number,
            name: s.name,
            englishName: s.englishName,
            englishMeaning: s.englishMeaning,
            revelationType: s.revelationType,
            ayahCount: s.ayahCount,
            startPage: s.startPage,
            startJuz: s.startJuz,
          })),
          skipDuplicates: true,
        });
      }

      const ayahCount = await this.prisma.ayah.count();
      if (ayahCount < quranCorpus.ayahs.length) {
        const chunkSize = 1000;
        for (let i = 0; i < quranCorpus.ayahs.length; i += chunkSize) {
          const batch = quranCorpus.ayahs.slice(i, i + chunkSize);
          await this.prisma.ayah.createMany({
            data: batch.map((a) => ({
              id: a.id,
              surahNumber: a.surahNumber,
              numberInSurah: a.numberInSurah,
              textUthmani: a.textUthmani,
              juz: a.juz,
              manzil: a.manzil,
              page: a.page,
              ruku: a.ruku,
              hizbQuarter: a.hizbQuarter,
              sajda: a.sajda,
            })),
            skipDuplicates: true,
          });
        }
      }

      await this.prisma.translationEdition.createMany({
        data: quranCorpus.translationEditions.map((e) => ({
          id: e.id,
          language: e.language,
          languageName: e.languageName,
          name: e.name,
          author: e.author,
          source: e.source,
          isActive: e.isActive,
        })),
        skipDuplicates: true,
      });

      await this.prisma.tafsirEdition.createMany({
        data: quranCorpus.tafsirEditions.map((e) => ({
          id: e.id,
          language: e.language,
          languageName: e.languageName,
          name: e.name,
          author: e.author,
          source: e.source,
          isActive: e.isActive,
        })),
        skipDuplicates: true,
      });

      await this.prisma.reciter.createMany({
        data: quranCorpus.reciters.map((r) => ({
          id: r.id,
          name: r.name,
          arabicName: r.arabicName,
          style: r.style,
          bitrate: r.bitrate,
          audioBaseUrl: r.audioBaseUrl,
          surahAudioBaseUrl: r.surahAudioBaseUrl,
          surahAudioSupported: r.surahAudioSupported,
          sourceAttribution: r.sourceAttribution,
          isActive: r.isActive,
        })),
        skipDuplicates: true,
      });
    })().catch((err) => {
      this.catalogSeedPromise = null;
      throw err;
    });

    return this.catalogSeedPromise;
  }

  async hasAdmin(): Promise<boolean> {
    const count = await this.prisma.user.count({ where: { role: 'ADMIN' } });
    return count > 0;
  }

  async claimInitialAdmin(params: {
    email: string;
    name: string;
    passwordHash: string;
    ipAddress?: string | null;
  }): Promise<ClaimAdminResult> {
    const normalizedEmail = params.email.trim().toLowerCase();
    const cleanName = params.name.trim();

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const adminCount = await tx.user.count({ where: { role: 'ADMIN' } });
            if (adminCount > 0) {
              return { status: 'already_claimed' as const };
            }

            const existingEmail = await tx.user.findUnique({ where: { email: normalizedEmail } });
            if (existingEmail) {
              return { status: 'email_exists' as const };
            }

            const created = await tx.user.create({
              data: {
                email: normalizedEmail,
                name: cleanName,
                passwordHash: params.passwordHash,
                role: 'ADMIN',
                isActive: true,
                tokenVersion: 1,
                preferences: { create: {} },
                readingGoal: { create: {} },
                prayerTimeSetting: { create: {} },
              },
            });

            await tx.securityEvent.create({
              data: {
                eventType: 'ADMIN_CLAIMED',
                actorUserId: created.id,
                ipAddress: params.ipAddress ?? null,
                details: 'Initial administrator account provisioned',
              },
            });

            return { status: 'created' as const, user: mapPrismaUser(created) };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2034' &&
          attempt < 2
        ) {
          continue;
        }
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002'
        ) {
          return { status: 'email_exists' };
        }
        throw err;
      }
    }
    return { status: 'already_claimed' };
  }

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const normalized = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    return user ? mapPrismaUser(user) : null;
  }

  async findUserById(id: string): Promise<StoredUser | null> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    return user ? mapPrismaUser(user) : null;
  }

  async createUser(params: {
    email: string;
    name: string;
    passwordHash: string;
    role?: UserRole;
  }): Promise<StoredUser> {
    const created = await this.prisma.user.create({
      data: {
        email: params.email.trim().toLowerCase(),
        name: params.name.trim(),
        passwordHash: params.passwordHash,
        role: params.role || 'USER',
        isActive: true,
        tokenVersion: 1,
        preferences: { create: {} },
        readingGoal: { create: {} },
        prayerTimeSetting: { create: {} },
      },
    });
    return mapPrismaUser(created);
  }

  async updateUser(
    id: string,
    patch: {
      name?: string;
      passwordHash?: string;
      role?: UserRole;
      isActive?: boolean;
      incrementTokenVersion?: boolean;
    },
  ): Promise<StoredUser | null> {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) return null;

    const shouldBumpTokenVersion =
      patch.incrementTokenVersion === true ||
      patch.passwordHash !== undefined ||
      patch.role !== undefined ||
      (patch.isActive !== undefined && patch.isActive === false);

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.passwordHash !== undefined ? { passwordHash: patch.passwordHash } : {}),
        ...(patch.role !== undefined ? { role: patch.role } : {}),
        ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
        ...(shouldBumpTokenVersion ? { tokenVersion: { increment: 1 } } : {}),
      },
    });
    return mapPrismaUser(updated);
  }

  async listUsers(limit = 100, offset = 0): Promise<PublicUser[]> {
    const safeLimit = Math.min(200, Math.max(1, limit));
    const safeOffset = Math.max(0, offset);
    const rows = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: safeLimit,
      skip: safeOffset,
    });
    return rows.map((u) => toPublicUserRecord(mapPrismaUser(u)));
  }

  async revokeToken(jti: string, userId: string, expiresAt: Date): Promise<void> {
    await this.prisma.revokedToken.upsert({
      where: { jti },
      update: { expiresAt },
      create: { jti, userId, expiresAt },
    });
    // Best-effort cleanup of already-expired revocations
    await this.prisma.revokedToken.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
  }

  async isTokenRevoked(jti: string): Promise<boolean> {
    const found = await this.prisma.revokedToken.findUnique({
      where: { jti },
      select: { jti: true },
    });
    return Boolean(found);
  }

  async createResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.passwordResetToken.create({
        data: {
          userId,
          tokenHash,
          expiresAt,
        },
      });
    });
  }

  async consumeResetTokenAndUpdatePassword(
    tokenHash: string,
    newPasswordHash: string,
  ): Promise<{ userId: string } | null> {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
      });
      if (!record || record.usedAt !== null || record.expiresAt <= now) {
        return null;
      }

      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) {
        return null;
      }

      await tx.user.update({
        where: { id: record.userId },
        data: {
          passwordHash: newPasswordHash,
          tokenVersion: { increment: 1 },
        },
      });

      await tx.securityEvent.create({
        data: {
          eventType: 'PASSWORD_RESET_COMPLETED',
          actorUserId: record.userId,
          details: 'Password reset token consumed and prior sessions invalidated',
        },
      });

      return { userId: record.userId };
    });
  }

  async logSecurityEvent(event: SecurityEventInput): Promise<void> {
    await this.prisma.securityEvent.create({
      data: {
        eventType: event.eventType,
        actorUserId: event.actorUserId ?? null,
        ipAddress: event.ipAddress ?? null,
        details: event.details ?? null,
      },
    });
  }

  async listSecurityEvents(limit = 50): Promise<SecurityEventRecord[]> {
    const safeLimit = Math.min(200, Math.max(1, limit));
    const rows = await this.prisma.securityEvent.findMany({
      orderBy: { createdAt: 'desc' },
      take: safeLimit,
    });
    return rows.map((r) => ({
      id: r.id,
      eventType: r.eventType,
      actorUserId: r.actorUserId,
      ipAddress: r.ipAddress,
      details: r.details,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async getOrCreatePreferences(userId: string): Promise<UserPreferencesRecord> {
    const prefs = await this.prisma.userPreference.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
    return {
      userId: prefs.userId,
      theme: prefs.theme as ThemeMode,
      arabicFontSize: prefs.arabicFontSize,
      translationFontSize: prefs.translationFontSize,
      selectedTranslations: prefs.selectedTranslations,
      selectedTafsir: prefs.selectedTafsir,
      selectedReciter: prefs.selectedReciter,
      showTranslation: prefs.showTranslation,
      ramadanMode: prefs.ramadanMode,
      dailyReminderEnabled: prefs.dailyReminderEnabled,
      dailyReminderTime: prefs.dailyReminderTime,
    };
  }

  async updatePreferences(
    userId: string,
    patch: Partial<Omit<UserPreferencesRecord, 'userId'>>,
  ): Promise<UserPreferencesRecord> {
    const data: Prisma.UserPreferenceUpdateInput = {};
    if (patch.theme !== undefined) data.theme = patch.theme;
    if (patch.arabicFontSize !== undefined) data.arabicFontSize = patch.arabicFontSize;
    if (patch.translationFontSize !== undefined) data.translationFontSize = patch.translationFontSize;
    if (patch.selectedTranslations !== undefined) data.selectedTranslations = patch.selectedTranslations;
    if (patch.selectedTafsir !== undefined) data.selectedTafsir = patch.selectedTafsir;
    if (patch.selectedReciter !== undefined) data.selectedReciter = patch.selectedReciter;
    if (patch.showTranslation !== undefined) data.showTranslation = patch.showTranslation;
    if (patch.ramadanMode !== undefined) data.ramadanMode = patch.ramadanMode;
    if (patch.dailyReminderEnabled !== undefined) data.dailyReminderEnabled = patch.dailyReminderEnabled;
    if (patch.dailyReminderTime !== undefined) data.dailyReminderTime = patch.dailyReminderTime;

    const updated = await this.prisma.userPreference.upsert({
      where: { userId },
      update: data,
      create: {
        userId,
        theme: patch.theme ?? 'light',
        arabicFontSize: patch.arabicFontSize ?? 30,
        translationFontSize: patch.translationFontSize ?? 16,
        selectedTranslations: patch.selectedTranslations ?? ['en.sahih', 'so.abduh'],
        selectedTafsir: patch.selectedTafsir ?? 'ar.muyassar',
        selectedReciter: patch.selectedReciter ?? 'ar.alafasy',
        showTranslation: patch.showTranslation ?? true,
        ramadanMode: patch.ramadanMode ?? false,
        dailyReminderEnabled: patch.dailyReminderEnabled ?? true,
        dailyReminderTime: patch.dailyReminderTime ?? '06:00',
      },
    });
    return {
      userId: updated.userId,
      theme: updated.theme as ThemeMode,
      arabicFontSize: updated.arabicFontSize,
      translationFontSize: updated.translationFontSize,
      selectedTranslations: updated.selectedTranslations,
      selectedTafsir: updated.selectedTafsir,
      selectedReciter: updated.selectedReciter,
      showTranslation: updated.showTranslation,
      ramadanMode: updated.ramadanMode,
      dailyReminderEnabled: updated.dailyReminderEnabled,
      dailyReminderTime: updated.dailyReminderTime,
    };
  }

  async getOrCreateGoal(userId: string): Promise<ReadingGoalRecord> {
    const today = formatDateDay(new Date());
    const yesterday = formatDateDay(new Date(Date.now() - 86400000));

    return this.prisma.$transaction(async (tx) => {
      let goal = await tx.readingGoal.upsert({
        where: { userId },
        update: {},
        create: { userId },
      });

      if (goal.lastReadDate && goal.lastReadDate !== today) {
        const nextStreak = goal.lastReadDate === yesterday ? goal.streakDays : 0;
        if (goal.ayahsReadToday !== 0 || goal.streakDays !== nextStreak) {
          goal = await tx.readingGoal.update({
            where: { userId },
            data: {
              ayahsReadToday: 0,
              streakDays: nextStreak,
            },
          });
        }
      }

      return {
        userId: goal.userId,
        dailyAyahTarget: goal.dailyAyahTarget,
        ayahsReadToday: goal.ayahsReadToday,
        streakDays: goal.streakDays,
        totalAyahsRead: goal.totalAyahsRead,
        lastReadDate: goal.lastReadDate,
      };
    });
  }

  async updateGoalTarget(userId: string, dailyAyahTarget: number): Promise<ReadingGoalRecord> {
    await this.getOrCreateGoal(userId);
    const updated = await this.prisma.readingGoal.update({
      where: { userId },
      data: { dailyAyahTarget },
    });
    return {
      userId: updated.userId,
      dailyAyahTarget: updated.dailyAyahTarget,
      ayahsReadToday: updated.ayahsReadToday,
      streakDays: updated.streakDays,
      totalAyahsRead: updated.totalAyahsRead,
      lastReadDate: updated.lastReadDate,
    };
  }

  async logGoalProgress(userId: string, ayahsCompleted: number): Promise<ReadingGoalRecord> {
    const today = formatDateDay(new Date());
    const yesterday = formatDateDay(new Date(Date.now() - 86400000));

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.readingGoal.upsert({
        where: { userId },
        update: {},
        create: { userId },
      });

      const isNewDay = current.lastReadDate !== today;
      const nextStreak = isNewDay
        ? current.lastReadDate === yesterday
          ? current.streakDays + 1
          : 1
        : current.streakDays;

      const updated = await tx.readingGoal.update({
        where: { userId },
        data: {
          lastReadDate: today,
          streakDays: nextStreak,
          ayahsReadToday: isNewDay ? ayahsCompleted : { increment: ayahsCompleted },
          totalAyahsRead: { increment: ayahsCompleted },
        },
      });

      return {
        userId: updated.userId,
        dailyAyahTarget: updated.dailyAyahTarget,
        ayahsReadToday: updated.ayahsReadToday,
        streakDays: updated.streakDays,
        totalAyahsRead: updated.totalAyahsRead,
        lastReadDate: updated.lastReadDate,
      };
    });
  }

  async getOrCreatePrayerSettings(userId: string): Promise<PrayerTimeSettingRecord> {
    const setting = await this.prisma.prayerTimeSetting.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
    return {
      userId: setting.userId,
      city: setting.city,
      country: setting.country,
      latitude: setting.latitude,
      longitude: setting.longitude,
      calculationMethod: setting.calculationMethod,
      madhab: setting.madhab === 'Hanafi' ? 'Hanafi' : 'Shafi',
      hijriAdjustment: setting.hijriAdjustment,
    };
  }

  async updatePrayerSettings(
    userId: string,
    patch: Partial<Omit<PrayerTimeSettingRecord, 'userId'>>,
  ): Promise<PrayerTimeSettingRecord> {
    const setting = await this.prisma.prayerTimeSetting.upsert({
      where: { userId },
      update: {
        ...(patch.city !== undefined ? { city: patch.city } : {}),
        ...(patch.country !== undefined ? { country: patch.country } : {}),
        ...(patch.latitude !== undefined ? { latitude: patch.latitude } : {}),
        ...(patch.longitude !== undefined ? { longitude: patch.longitude } : {}),
        ...(patch.calculationMethod !== undefined ? { calculationMethod: patch.calculationMethod } : {}),
        ...(patch.madhab !== undefined ? { madhab: patch.madhab } : {}),
        ...(patch.hijriAdjustment !== undefined ? { hijriAdjustment: patch.hijriAdjustment } : {}),
      },
      create: {
        userId,
        city: patch.city ?? 'Mecca',
        country: patch.country ?? 'Saudi Arabia',
        latitude: patch.latitude ?? 21.4225,
        longitude: patch.longitude ?? 39.8262,
        calculationMethod: patch.calculationMethod ?? 'UmmAlQura',
        madhab: patch.madhab ?? 'Shafi',
        hijriAdjustment: patch.hijriAdjustment ?? 0,
      },
    });
    return {
      userId: setting.userId,
      city: setting.city,
      country: setting.country,
      latitude: setting.latitude,
      longitude: setting.longitude,
      calculationMethod: setting.calculationMethod,
      madhab: setting.madhab === 'Hanafi' ? 'Hanafi' : 'Shafi',
      hijriAdjustment: setting.hijriAdjustment,
    };
  }

  async listBookmarks(userId: string): Promise<BookmarkRecord[]> {
    const rows = await this.prisma.bookmark.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((b) => {
      const ayah = quranCorpus.ayahById.get(b.ayahId);
      const surah = quranCorpus.surahMap.get(b.surahNumber);
      return {
        id: b.id,
        userId: b.userId,
        surahNumber: b.surahNumber,
        ayahId: b.ayahId,
        numberInSurah: ayah?.numberInSurah ?? 1,
        surahName: surah?.name ?? '',
        surahEnglishName: surah?.englishName ?? '',
        textUthmani: ayah?.textUthmani ?? '',
        note: b.note,
        colorTag: b.colorTag,
        createdAt: b.createdAt.toISOString(),
      };
    });
  }

  async upsertBookmark(params: {
    userId: string;
    surahNumber: number;
    ayahId: number;
    note?: string | null;
    colorTag?: string;
  }): Promise<BookmarkRecord> {
    const ayah = quranCorpus.ayahById.get(params.ayahId);
    const surah = quranCorpus.surahMap.get(params.surahNumber);
    if (!ayah || !surah || ayah.surahNumber !== params.surahNumber) {
      throw new Error('Invalid Surah or Ayah reference');
    }

    await this.ensureReferenceCatalogSeeded();

    const record = await this.prisma.bookmark.upsert({
      where: {
        userId_ayahId: {
          userId: params.userId,
          ayahId: params.ayahId,
        },
      },
      update: {
        ...(params.note !== undefined ? { note: params.note } : {}),
        ...(params.colorTag !== undefined ? { colorTag: params.colorTag } : {}),
      },
      create: {
        userId: params.userId,
        surahNumber: params.surahNumber,
        ayahId: params.ayahId,
        note: params.note ?? null,
        colorTag: params.colorTag || 'emerald',
      },
    });

    return {
      id: record.id,
      userId: record.userId,
      surahNumber: record.surahNumber,
      ayahId: record.ayahId,
      numberInSurah: ayah.numberInSurah,
      surahName: surah.name,
      surahEnglishName: surah.englishName,
      textUthmani: ayah.textUthmani,
      note: record.note,
      colorTag: record.colorTag,
      createdAt: record.createdAt.toISOString(),
    };
  }

  async deleteBookmark(userId: string, bookmarkId: string): Promise<boolean> {
    const res = await this.prisma.bookmark.deleteMany({
      where: { id: bookmarkId, userId },
    });
    return res.count > 0;
  }

  async listReadingHistory(userId: string, limit = 25): Promise<ReadingHistoryRecord[]> {
    const safeLimit = Math.min(100, Math.max(1, limit));
    const rows = await this.prisma.readingHistory.findMany({
      where: { userId },
      orderBy: { readAt: 'desc' },
      take: safeLimit,
    });
    return rows.map((h) => {
      const surah = quranCorpus.surahMap.get(h.surahNumber);
      return {
        id: h.id,
        userId: h.userId,
        surahNumber: h.surahNumber,
        surahName: surah?.name || '',
        surahEnglishName: surah?.englishName || '',
        ayahNumber: h.ayahNumber,
        globalAyahId: h.globalAyahId,
        page: h.page,
        juz: h.juz,
        readAt: h.readAt.toISOString(),
      };
    });
  }

  async addReadingHistory(params: {
    userId: string;
    surahNumber: number;
    ayahNumber: number;
    globalAyahId: number;
    page: number;
    juz: number;
  }): Promise<ReadingHistoryRecord> {
    const ayah = quranCorpus.ayahById.get(params.globalAyahId);
    const surah = quranCorpus.surahMap.get(params.surahNumber);
    if (!ayah || !surah || ayah.surahNumber !== params.surahNumber) {
      throw new Error('Invalid Surah or Ayah reference');
    }

    await this.ensureReferenceCatalogSeeded();

    const created = await this.prisma.readingHistory.create({
      data: {
        userId: params.userId,
        surahNumber: params.surahNumber,
        ayahNumber: params.ayahNumber,
        globalAyahId: params.globalAyahId,
        page: params.page,
        juz: params.juz,
      },
    });

    return {
      id: created.id,
      userId: created.userId,
      surahNumber: created.surahNumber,
      surahName: surah.name,
      surahEnglishName: surah.englishName,
      ayahNumber: created.ayahNumber,
      globalAyahId: created.globalAyahId,
      page: created.page,
      juz: created.juz,
      readAt: created.readAt.toISOString(),
    };
  }

  async listRecentAudio(userId: string, limit = 15): Promise<RecentAudioPlayRecord[]> {
    const safeLimit = Math.min(50, Math.max(1, limit));
    const rows = await this.prisma.recentAudioPlay.findMany({
      where: { userId },
      orderBy: { playedAt: 'desc' },
      take: safeLimit,
    });
    return rows.map((r) => {
      const reciter = quranCorpus.reciters.find((rec) => rec.id === r.reciterId);
      const surah = quranCorpus.surahMap.get(r.surahNumber);
      return {
        id: r.id,
        userId: r.userId,
        reciterId: r.reciterId,
        reciterName: reciter?.name || r.reciterId,
        surahNumber: r.surahNumber,
        surahEnglishName: surah?.englishName || `Surah ${r.surahNumber}`,
        ayahNumber: r.ayahNumber,
        playedAt: r.playedAt.toISOString(),
      };
    });
  }

  async addRecentAudio(params: {
    userId: string;
    reciterId: string;
    surahNumber: number;
    ayahNumber: number;
  }): Promise<RecentAudioPlayRecord> {
    await this.ensureReferenceCatalogSeeded();
    const reciter = await this.prisma.reciter.findUnique({ where: { id: params.reciterId } });
    const surah = quranCorpus.surahMap.get(params.surahNumber);
    if (!reciter || !surah) {
      throw new Error('Invalid reciter or Surah reference');
    }

    const created = await this.prisma.recentAudioPlay.create({
      data: {
        userId: params.userId,
        reciterId: params.reciterId,
        surahNumber: params.surahNumber,
        ayahNumber: params.ayahNumber,
      },
    });

    return {
      id: created.id,
      userId: created.userId,
      reciterId: created.reciterId,
      reciterName: reciter.name,
      surahNumber: created.surahNumber,
      surahEnglishName: surah.englishName,
      ayahNumber: created.ayahNumber,
      playedAt: created.playedAt.toISOString(),
    };
  }

  async getFavoriteReciterIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.favoriteReciter.findMany({
      where: { userId },
      select: { reciterId: true },
    });
    return rows.map((r) => r.reciterId);
  }

  async toggleFavoriteReciter(userId: string, reciterId: string): Promise<boolean> {
    await this.ensureReferenceCatalogSeeded();
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.favoriteReciter.findUnique({
        where: { userId_reciterId: { userId, reciterId } },
      });
      if (existing) {
        await tx.favoriteReciter.delete({
          where: { userId_reciterId: { userId, reciterId } },
        });
        return false;
      }
      await tx.favoriteReciter.create({
        data: { userId, reciterId },
      });
      return true;
    });
  }

  async recordError(entry: Omit<ErrorLogRecord, 'id' | 'createdAt'>): Promise<void> {
    await this.prisma.errorLog.create({
      data: {
        method: entry.method,
        path: entry.path,
        status: entry.status,
        message: entry.message.slice(0, 500),
        userId: entry.userId,
      },
    });
  }

  async listErrorLogs(limit = 100): Promise<ErrorLogRecord[]> {
    const safeLimit = Math.min(200, Math.max(1, limit));
    const rows = await this.prisma.errorLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: safeLimit,
    });
    return rows.map((e) => ({
      id: e.id,
      method: e.method,
      path: e.path,
      status: e.status,
      message: e.message,
      userId: e.userId,
      createdAt: e.createdAt.toISOString(),
    }));
  }

  async getAdminStats(): Promise<AdminStatsResponse> {
    const [
      totalUsers,
      activeUsers,
      totalBookmarks,
      totalReadingLogs,
      activeTranslations,
      activeTafsirSources,
      activeReciters,
      recentErrorCount,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { isActive: true } }),
      this.prisma.bookmark.count(),
      this.prisma.readingHistory.count(),
      this.prisma.translationEdition.count({ where: { isActive: true } }),
      this.prisma.tafsirEdition.count({ where: { isActive: true } }),
      this.prisma.reciter.count({ where: { isActive: true } }),
      this.prisma.errorLog.count(),
    ]);

    return {
      totalUsers,
      activeUsers,
      totalBookmarks,
      totalReadingLogs,
      activeTranslations: activeTranslations || quranCorpus.translationEditions.filter((t) => t.isActive).length,
      activeTafsirSources: activeTafsirSources || quranCorpus.tafsirEditions.filter((t) => t.isActive).length,
      activeReciters: activeReciters || quranCorpus.reciters.filter((r) => r.isActive).length,
      recentErrorCount,
      storageMode: 'postgresql',
    };
  }

  async listTranslationEditions(): Promise<EditionMeta[]> {
    await this.ensureReferenceCatalogSeeded();
    const rows = await this.prisma.translationEdition.findMany({ orderBy: { id: 'asc' } });
    return rows.length > 0 ? rows : quranCorpus.translationEditions;
  }

  async upsertTranslationEdition(ed: EditionMeta): Promise<EditionMeta> {
    await this.ensureReferenceCatalogSeeded();
    return this.prisma.translationEdition.upsert({
      where: { id: ed.id },
      update: {
        language: ed.language,
        languageName: ed.languageName,
        name: ed.name,
        author: ed.author,
        source: ed.source,
        isActive: ed.isActive,
      },
      create: ed,
    });
  }

  async patchTranslationEdition(
    id: string,
    patch: { isActive?: boolean; name?: string },
  ): Promise<EditionMeta | null> {
    await this.ensureReferenceCatalogSeeded();
    const existing = await this.prisma.translationEdition.findUnique({ where: { id } });
    if (!existing) return null;
    return this.prisma.translationEdition.update({
      where: { id },
      data: {
        ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
        ...(patch.name !== undefined ? { name: patch.name } : {}),
      },
    });
  }

  async listTafsirEditions(): Promise<EditionMeta[]> {
    await this.ensureReferenceCatalogSeeded();
    const rows = await this.prisma.tafsirEdition.findMany({ orderBy: { id: 'asc' } });
    return rows.length > 0 ? rows : quranCorpus.tafsirEditions;
  }

  async upsertTafsirEdition(ed: EditionMeta): Promise<EditionMeta> {
    await this.ensureReferenceCatalogSeeded();
    return this.prisma.tafsirEdition.upsert({
      where: { id: ed.id },
      update: {
        language: ed.language,
        languageName: ed.languageName,
        name: ed.name,
        author: ed.author,
        source: ed.source,
        isActive: ed.isActive,
      },
      create: ed,
    });
  }

  async patchTafsirEdition(
    id: string,
    patch: { isActive?: boolean; name?: string },
  ): Promise<EditionMeta | null> {
    await this.ensureReferenceCatalogSeeded();
    const existing = await this.prisma.tafsirEdition.findUnique({ where: { id } });
    if (!existing) return null;
    return this.prisma.tafsirEdition.update({
      where: { id },
      data: {
        ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
        ...(patch.name !== undefined ? { name: patch.name } : {}),
      },
    });
  }

  async listReciters(): Promise<ReciterInfo[]> {
    await this.ensureReferenceCatalogSeeded();
    const rows = await this.prisma.reciter.findMany({ orderBy: { id: 'asc' } });
    return rows.length > 0 ? rows : quranCorpus.reciters;
  }

  async upsertReciter(reciter: ReciterInfo): Promise<ReciterInfo> {
    await this.ensureReferenceCatalogSeeded();
    return this.prisma.reciter.upsert({
      where: { id: reciter.id },
      update: {
        name: reciter.name,
        arabicName: reciter.arabicName,
        style: reciter.style,
        bitrate: reciter.bitrate,
        audioBaseUrl: reciter.audioBaseUrl,
        surahAudioBaseUrl: reciter.surahAudioBaseUrl,
        surahAudioSupported: reciter.surahAudioSupported,
        sourceAttribution: reciter.sourceAttribution,
        isActive: reciter.isActive,
      },
      create: {
        id: reciter.id,
        name: reciter.name,
        arabicName: reciter.arabicName,
        style: reciter.style,
        bitrate: reciter.bitrate,
        audioBaseUrl: reciter.audioBaseUrl,
        surahAudioBaseUrl: reciter.surahAudioBaseUrl,
        surahAudioSupported: reciter.surahAudioSupported,
        sourceAttribution: reciter.sourceAttribution,
        isActive: reciter.isActive,
      },
    });
  }

  async patchReciter(
    id: string,
    patch: { isActive?: boolean; bitrate?: number },
  ): Promise<ReciterInfo | null> {
    await this.ensureReferenceCatalogSeeded();
    const existing = await this.prisma.reciter.findUnique({ where: { id } });
    if (!existing) return null;
    return this.prisma.reciter.update({
      where: { id },
      data: {
        ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
        ...(patch.bitrate !== undefined ? { bitrate: patch.bitrate } : {}),
      },
    });
  }

  async checkDatabaseHealth(): Promise<{ healthy: boolean; mode: 'postgresql' | 'dev-fallback' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { healthy: true, mode: 'postgresql' };
    } catch {
      return { healthy: false, mode: 'postgresql' };
    }
  }
}

/**
 * In-memory development/test fallback used ONLY when NODE_ENV !== 'production'
 * and DATABASE_URL is not configured. Never writes to JSON files and never runs in production.
 */
export class DevMemoryFallbackStore implements IDatabaseStore {
  private users: StoredUser[] = [];
  private revokedTokens = new Map<string, Date>();
  private resetTokens: Array<{
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    usedAt: Date | null;
  }> = [];
  private securityEvents: SecurityEventRecord[] = [];
  private preferences = new Map<string, UserPreferencesRecord>();
  private readingGoals = new Map<string, ReadingGoalRecord>();
  private prayerSettings = new Map<string, PrayerTimeSettingRecord>();
  private bookmarks: BookmarkRecord[] = [];
  private readingHistory: ReadingHistoryRecord[] = [];
  private recentAudioPlays: RecentAudioPlayRecord[] = [];
  private favoriteReciters = new Set<string>();
  private errorLogs: ErrorLogRecord[] = [];
  private translationEditions: EditionMeta[] = quranCorpus.translationEditions.map((e) => ({ ...e }));
  private tafsirEditions: EditionMeta[] = quranCorpus.tafsirEditions.map((e) => ({ ...e }));
  private reciters: ReciterInfo[] = quranCorpus.reciters.map((r) => ({ ...r }));

  constructor() {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('DevMemoryFallbackStore cannot be used in production.');
    }
  }

  getMode(): 'dev-fallback' {
    return 'dev-fallback';
  }

  toPublicUser(u: StoredUser): PublicUser {
    return toPublicUserRecord(u);
  }

  async ensureReferenceCatalogSeeded(): Promise<void> {
    // Corpus loaded directly in memory from verified seed files
  }

  async hasAdmin(): Promise<boolean> {
    return this.users.some((u) => u.role === 'ADMIN');
  }

  async claimInitialAdmin(params: {
    email: string;
    name: string;
    passwordHash: string;
    ipAddress?: string | null;
  }): Promise<ClaimAdminResult> {
    if (this.users.some((u) => u.role === 'ADMIN')) {
      return { status: 'already_claimed' };
    }
    const normalized = params.email.trim().toLowerCase();
    if (this.users.some((u) => u.email === normalized)) {
      return { status: 'email_exists' };
    }
    const user = await this.createUser({
      email: normalized,
      name: params.name,
      passwordHash: params.passwordHash,
      role: 'ADMIN',
    });
    await this.logSecurityEvent({
      eventType: 'ADMIN_CLAIMED',
      actorUserId: user.id,
      ipAddress: params.ipAddress ?? null,
      details: 'Initial administrator account provisioned',
    });
    return { status: 'created', user };
  }

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const normalized = email.trim().toLowerCase();
    return this.users.find((u) => u.email === normalized) ?? null;
  }

  async findUserById(id: string): Promise<StoredUser | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }

  async createUser(params: {
    email: string;
    name: string;
    passwordHash: string;
    role?: UserRole;
  }): Promise<StoredUser> {
    const user: StoredUser = {
      id: crypto.randomUUID(),
      email: params.email.trim().toLowerCase(),
      name: params.name.trim(),
      passwordHash: params.passwordHash,
      role: params.role || 'USER',
      isActive: true,
      tokenVersion: 1,
      createdAt: new Date().toISOString(),
    };
    this.users.push(user);
    this.preferences.set(user.id, DEFAULT_PREFS(user.id));
    this.readingGoals.set(user.id, {
      userId: user.id,
      dailyAyahTarget: 20,
      ayahsReadToday: 0,
      streakDays: 0,
      totalAyahsRead: 0,
      lastReadDate: null,
    });
    this.prayerSettings.set(user.id, DEFAULT_PRAYER_SETTINGS(user.id));
    return user;
  }

  async updateUser(
    id: string,
    patch: {
      name?: string;
      passwordHash?: string;
      role?: UserRole;
      isActive?: boolean;
      incrementTokenVersion?: boolean;
    },
  ): Promise<StoredUser | null> {
    const user = this.users.find((u) => u.id === id);
    if (!user) return null;
    if (patch.name !== undefined) user.name = patch.name.trim();
    if (patch.passwordHash !== undefined) user.passwordHash = patch.passwordHash;
    if (patch.role !== undefined) user.role = patch.role;
    if (patch.isActive !== undefined) user.isActive = patch.isActive;
    if (
      patch.incrementTokenVersion === true ||
      patch.passwordHash !== undefined ||
      patch.role !== undefined ||
      patch.isActive === false
    ) {
      user.tokenVersion += 1;
    }
    return user;
  }

  async listUsers(limit = 100, offset = 0): Promise<PublicUser[]> {
    const safeLimit = Math.min(200, Math.max(1, limit));
    const safeOffset = Math.max(0, offset);
    return this.users
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(safeOffset, safeOffset + safeLimit)
      .map(toPublicUserRecord);
  }

  async revokeToken(jti: string, _userId: string, expiresAt: Date): Promise<void> {
    this.revokedTokens.set(jti, expiresAt);
  }

  async isTokenRevoked(jti: string): Promise<boolean> {
    return this.revokedTokens.has(jti);
  }

  async createResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    for (const r of this.resetTokens) {
      if (r.userId === userId && r.usedAt === null) {
        r.usedAt = new Date();
      }
    }
    this.resetTokens.push({
      id: crypto.randomUUID(),
      userId,
      tokenHash,
      expiresAt,
      usedAt: null,
    });
  }

  async consumeResetTokenAndUpdatePassword(
    tokenHash: string,
    newPasswordHash: string,
  ): Promise<{ userId: string } | null> {
    const now = new Date();
    const record = this.resetTokens.find(
      (t) => t.tokenHash === tokenHash && t.usedAt === null && t.expiresAt > now,
    );
    if (!record) return null;
    record.usedAt = now;
    await this.updateUser(record.userId, {
      passwordHash: newPasswordHash,
      incrementTokenVersion: true,
    });
    await this.logSecurityEvent({
      eventType: 'PASSWORD_RESET_COMPLETED',
      actorUserId: record.userId,
      details: 'Password reset token consumed and prior sessions invalidated',
    });
    return { userId: record.userId };
  }

  async logSecurityEvent(event: SecurityEventInput): Promise<void> {
    this.securityEvents.unshift({
      id: crypto.randomUUID(),
      eventType: event.eventType,
      actorUserId: event.actorUserId ?? null,
      ipAddress: event.ipAddress ?? null,
      details: event.details ?? null,
      createdAt: new Date().toISOString(),
    });
    this.securityEvents = this.securityEvents.slice(0, 200);
  }

  async listSecurityEvents(limit = 50): Promise<SecurityEventRecord[]> {
    return this.securityEvents.slice(0, Math.min(200, Math.max(1, limit)));
  }

  async getOrCreatePreferences(userId: string): Promise<UserPreferencesRecord> {
    let prefs = this.preferences.get(userId);
    if (!prefs) {
      prefs = DEFAULT_PREFS(userId);
      this.preferences.set(userId, prefs);
    }
    return { ...prefs };
  }

  async updatePreferences(
    userId: string,
    patch: Partial<Omit<UserPreferencesRecord, 'userId'>>,
  ): Promise<UserPreferencesRecord> {
    const current = await this.getOrCreatePreferences(userId);
    const next = { ...current, ...patch };
    this.preferences.set(userId, next);
    return { ...next };
  }

  async getOrCreateGoal(userId: string): Promise<ReadingGoalRecord> {
    let goal = this.readingGoals.get(userId);
    if (!goal) {
      goal = {
        userId,
        dailyAyahTarget: 20,
        ayahsReadToday: 0,
        streakDays: 0,
        totalAyahsRead: 0,
        lastReadDate: null,
      };
      this.readingGoals.set(userId, goal);
    }
    const today = formatDateDay(new Date());
    const yesterday = formatDateDay(new Date(Date.now() - 86400000));
    if (goal.lastReadDate && goal.lastReadDate !== today) {
      if (goal.lastReadDate !== yesterday) {
        goal.streakDays = 0;
      }
      goal.ayahsReadToday = 0;
    }
    return { ...goal };
  }

  async updateGoalTarget(userId: string, dailyAyahTarget: number): Promise<ReadingGoalRecord> {
    const goal = await this.getOrCreateGoal(userId);
    goal.dailyAyahTarget = dailyAyahTarget;
    this.readingGoals.set(userId, goal);
    return { ...goal };
  }

  async logGoalProgress(userId: string, ayahsCompleted: number): Promise<ReadingGoalRecord> {
    const goal = await this.getOrCreateGoal(userId);
    const today = formatDateDay(new Date());
    const yesterday = formatDateDay(new Date(Date.now() - 86400000));
    if (goal.lastReadDate !== today) {
      goal.streakDays = goal.lastReadDate === yesterday ? goal.streakDays + 1 : 1;
      goal.ayahsReadToday = 0;
      goal.lastReadDate = today;
    }
    goal.ayahsReadToday += ayahsCompleted;
    goal.totalAyahsRead += ayahsCompleted;
    this.readingGoals.set(userId, goal);
    return { ...goal };
  }

  async getOrCreatePrayerSettings(userId: string): Promise<PrayerTimeSettingRecord> {
    let setting = this.prayerSettings.get(userId);
    if (!setting) {
      setting = DEFAULT_PRAYER_SETTINGS(userId);
      this.prayerSettings.set(userId, setting);
    }
    return { ...setting };
  }

  async updatePrayerSettings(
    userId: string,
    patch: Partial<Omit<PrayerTimeSettingRecord, 'userId'>>,
  ): Promise<PrayerTimeSettingRecord> {
    const current = await this.getOrCreatePrayerSettings(userId);
    const next = { ...current, ...patch };
    this.prayerSettings.set(userId, next);
    return { ...next };
  }

  async listBookmarks(userId: string): Promise<BookmarkRecord[]> {
    return this.bookmarks
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async upsertBookmark(params: {
    userId: string;
    surahNumber: number;
    ayahId: number;
    note?: string | null;
    colorTag?: string;
  }): Promise<BookmarkRecord> {
    const ayah = quranCorpus.ayahById.get(params.ayahId);
    const surah = quranCorpus.surahMap.get(params.surahNumber);
    if (!ayah || !surah || ayah.surahNumber !== params.surahNumber) {
      throw new Error('Invalid Surah or Ayah reference');
    }

    const existing = this.bookmarks.find(
      (b) => b.userId === params.userId && b.ayahId === params.ayahId,
    );
    if (existing) {
      if (params.note !== undefined) existing.note = params.note;
      if (params.colorTag !== undefined) existing.colorTag = params.colorTag;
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
    this.bookmarks.push(record);
    return record;
  }

  async deleteBookmark(userId: string, bookmarkId: string): Promise<boolean> {
    const idx = this.bookmarks.findIndex((b) => b.id === bookmarkId && b.userId === userId);
    if (idx === -1) return false;
    this.bookmarks.splice(idx, 1);
    return true;
  }

  async listReadingHistory(userId: string, limit = 25): Promise<ReadingHistoryRecord[]> {
    return this.readingHistory
      .filter((h) => h.userId === userId)
      .sort((a, b) => b.readAt.localeCompare(a.readAt))
      .slice(0, Math.min(100, Math.max(1, limit)));
  }

  async addReadingHistory(params: {
    userId: string;
    surahNumber: number;
    ayahNumber: number;
    globalAyahId: number;
    page: number;
    juz: number;
  }): Promise<ReadingHistoryRecord> {
    const ayah = quranCorpus.ayahById.get(params.globalAyahId);
    const surah = quranCorpus.surahMap.get(params.surahNumber);
    if (!ayah || !surah || ayah.surahNumber !== params.surahNumber) {
      throw new Error('Invalid Surah or Ayah reference');
    }
    const entry: ReadingHistoryRecord = {
      id: crypto.randomUUID(),
      userId: params.userId,
      surahNumber: params.surahNumber,
      surahName: surah.name,
      surahEnglishName: surah.englishName,
      ayahNumber: params.ayahNumber,
      globalAyahId: params.globalAyahId,
      page: params.page,
      juz: params.juz,
      readAt: new Date().toISOString(),
    };
    this.readingHistory.unshift(entry);
    return entry;
  }

  async listRecentAudio(userId: string, limit = 15): Promise<RecentAudioPlayRecord[]> {
    return this.recentAudioPlays
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.playedAt.localeCompare(a.playedAt))
      .slice(0, Math.min(50, Math.max(1, limit)));
  }

  async addRecentAudio(params: {
    userId: string;
    reciterId: string;
    surahNumber: number;
    ayahNumber: number;
  }): Promise<RecentAudioPlayRecord> {
    const reciter = this.reciters.find((r) => r.id === params.reciterId);
    const surah = quranCorpus.surahMap.get(params.surahNumber);
    if (!reciter || !surah) {
      throw new Error('Invalid reciter or Surah reference');
    }
    const entry: RecentAudioPlayRecord = {
      id: crypto.randomUUID(),
      userId: params.userId,
      reciterId: params.reciterId,
      reciterName: reciter.name,
      surahNumber: params.surahNumber,
      surahEnglishName: surah.englishName,
      ayahNumber: params.ayahNumber,
      playedAt: new Date().toISOString(),
    };
    this.recentAudioPlays.unshift(entry);
    this.recentAudioPlays = this.recentAudioPlays.slice(0, 300);
    return entry;
  }

  async getFavoriteReciterIds(userId: string): Promise<string[]> {
    const prefix = `${userId}:`;
    return Array.from(this.favoriteReciters)
      .filter((k) => k.startsWith(prefix))
      .map((k) => k.slice(prefix.length));
  }

  async toggleFavoriteReciter(userId: string, reciterId: string): Promise<boolean> {
    const key = `${userId}:${reciterId}`;
    if (this.favoriteReciters.has(key)) {
      this.favoriteReciters.delete(key);
      return false;
    }
    this.favoriteReciters.add(key);
    return true;
  }

  async recordError(entry: Omit<ErrorLogRecord, 'id' | 'createdAt'>): Promise<void> {
    this.errorLogs.unshift({
      id: crypto.randomUUID(),
      ...entry,
      message: entry.message.slice(0, 500),
      createdAt: new Date().toISOString(),
    });
    this.errorLogs = this.errorLogs.slice(0, 100);
  }

  async listErrorLogs(limit = 100): Promise<ErrorLogRecord[]> {
    return this.errorLogs.slice(0, Math.min(200, Math.max(1, limit)));
  }

  async getAdminStats(): Promise<AdminStatsResponse> {
    return {
      totalUsers: this.users.length,
      activeUsers: this.users.filter((u) => u.isActive).length,
      totalBookmarks: this.bookmarks.length,
      totalReadingLogs: this.readingHistory.length,
      activeTranslations: this.translationEditions.filter((t) => t.isActive).length,
      activeTafsirSources: this.tafsirEditions.filter((t) => t.isActive).length,
      activeReciters: this.reciters.filter((r) => r.isActive).length,
      recentErrorCount: this.errorLogs.length,
      storageMode: 'dev-fallback',
    };
  }

  async listTranslationEditions(): Promise<EditionMeta[]> {
    return this.translationEditions;
  }

  async upsertTranslationEdition(ed: EditionMeta): Promise<EditionMeta> {
    const idx = this.translationEditions.findIndex((t) => t.id === ed.id);
    if (idx !== -1) {
      this.translationEditions[idx] = { ...this.translationEditions[idx], ...ed };
      return this.translationEditions[idx];
    }
    this.translationEditions.push(ed);
    return ed;
  }

  async patchTranslationEdition(
    id: string,
    patch: { isActive?: boolean; name?: string },
  ): Promise<EditionMeta | null> {
    const existing = this.translationEditions.find((t) => t.id === id);
    if (!existing) return null;
    if (patch.isActive !== undefined) existing.isActive = patch.isActive;
    if (patch.name !== undefined) existing.name = patch.name;
    return existing;
  }

  async listTafsirEditions(): Promise<EditionMeta[]> {
    return this.tafsirEditions;
  }

  async upsertTafsirEdition(ed: EditionMeta): Promise<EditionMeta> {
    const idx = this.tafsirEditions.findIndex((t) => t.id === ed.id);
    if (idx !== -1) {
      this.tafsirEditions[idx] = { ...this.tafsirEditions[idx], ...ed };
      return this.tafsirEditions[idx];
    }
    this.tafsirEditions.push(ed);
    return ed;
  }

  async patchTafsirEdition(
    id: string,
    patch: { isActive?: boolean; name?: string },
  ): Promise<EditionMeta | null> {
    const existing = this.tafsirEditions.find((t) => t.id === id);
    if (!existing) return null;
    if (patch.isActive !== undefined) existing.isActive = patch.isActive;
    if (patch.name !== undefined) existing.name = patch.name;
    return existing;
  }

  async listReciters(): Promise<ReciterInfo[]> {
    return this.reciters;
  }

  async upsertReciter(reciter: ReciterInfo): Promise<ReciterInfo> {
    const idx = this.reciters.findIndex((r) => r.id === reciter.id);
    if (idx !== -1) {
      this.reciters[idx] = { ...this.reciters[idx], ...reciter };
      return this.reciters[idx];
    }
    this.reciters.push(reciter);
    return reciter;
  }

  async patchReciter(
    id: string,
    patch: { isActive?: boolean; bitrate?: number },
  ): Promise<ReciterInfo | null> {
    const existing = this.reciters.find((r) => r.id === id);
    if (!existing) return null;
    if (patch.isActive !== undefined) existing.isActive = patch.isActive;
    if (patch.bitrate !== undefined) existing.bitrate = patch.bitrate;
    return existing;
  }

  async checkDatabaseHealth(): Promise<{ healthy: boolean; mode: 'postgresql' | 'dev-fallback' }> {
    return { healthy: true, mode: 'dev-fallback' };
  }
}

export function createDatabaseStore(customPrisma?: PrismaClient): IDatabaseStore {
  if (customPrisma) {
    return new PrismaDatabaseStore(customPrisma);
  }
  if (env.databaseUrl) {
    return new PrismaDatabaseStore();
  }
  if (env.isProduction) {
    throw new Error('DATABASE_URL is mandatory in production. File or memory fallback is forbidden.');
  }
  return new DevMemoryFallbackStore();
}

export const store: IDatabaseStore = createDatabaseStore();
