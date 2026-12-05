import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { PrismaDatabaseStore } from '../backend/db/store.ts';
import {
  hashPassword,
  revokeSessionToken,
  signSessionToken,
  verifySessionToken,
} from '../backend/services/authService.ts';

/**
 * Stateful in-process PrismaClient harness simulating a persistent PostgreSQL database
 * across multiple PrismaDatabaseStore instances (restart simulation) when no live
 * Postgres daemon is running in the build container.
 */
function createInMemoryPrismaHarness() {
  const db = {
    users: new Map<string, any>(),
    revokedTokens: new Map<string, any>(),
    passwordResetTokens: new Map<string, any>(),
    securityEvents: [] as any[],
    surahs: new Map<number, any>(),
    ayahs: new Map<number, any>(),
    translationEditions: new Map<string, any>(),
    tafsirEditions: new Map<string, any>(),
    reciters: new Map<string, any>(),
    bookmarks: new Map<string, any>(),
    readingHistories: [] as any[],
    readingGoals: new Map<string, any>(),
    userPreferences: new Map<string, any>(),
    prayerTimeSettings: new Map<string, any>(),
    recentAudioPlays: [] as any[],
    favoriteReciters: new Map<string, any>(),
    errorLogs: [] as any[],
  };

  let healthFailing = false;
  let txQueue: Promise<unknown> = Promise.resolve();

  const client: any = {
    setHealthFailing: (v: boolean) => {
      healthFailing = v;
    },
    $queryRaw: async () => {
      if (healthFailing) throw new Error('Connection refused');
      return [{ '?column?': 1 }];
    },
    $transaction: async (fn: (tx: any) => Promise<any>) => {
      const next = txQueue.then(() => fn(client));
      txQueue = next.catch(() => undefined);
      return next;
    },
    surah: {
      count: async () => db.surahs.size,
      createMany: async ({ data }: { data: any[] }) => {
        for (const item of data) {
          if (!db.surahs.has(item.number)) db.surahs.set(item.number, item);
        }
        return { count: data.length };
      },
    },
    ayah: {
      count: async () => db.ayahs.size,
      createMany: async ({ data }: { data: any[] }) => {
        for (const item of data) {
          if (!db.ayahs.has(item.id)) db.ayahs.set(item.id, item);
        }
        return { count: data.length };
      },
    },
    translationEdition: {
      count: async ({ where }: any = {}) =>
        Array.from(db.translationEditions.values()).filter((e) =>
          where?.isActive !== undefined ? e.isActive === where.isActive : true,
        ).length,
      createMany: async ({ data }: { data: any[] }) => {
        for (const item of data) {
          if (!db.translationEditions.has(item.id)) db.translationEditions.set(item.id, item);
        }
        return { count: data.length };
      },
      findMany: async () => Array.from(db.translationEditions.values()),
      findUnique: async ({ where }: any) => db.translationEditions.get(where.id) ?? null,
      upsert: async ({ where, update, create }: any) => {
        const existing = db.translationEditions.get(where.id);
        const val = existing ? { ...existing, ...update } : { ...create };
        db.translationEditions.set(val.id, val);
        return val;
      },
      update: async ({ where, data }: any) => {
        const existing = db.translationEditions.get(where.id);
        const updated = { ...existing, ...data };
        db.translationEditions.set(where.id, updated);
        return updated;
      },
    },
    tafsirEdition: {
      count: async ({ where }: any = {}) =>
        Array.from(db.tafsirEditions.values()).filter((e) =>
          where?.isActive !== undefined ? e.isActive === where.isActive : true,
        ).length,
      createMany: async ({ data }: { data: any[] }) => {
        for (const item of data) {
          if (!db.tafsirEditions.has(item.id)) db.tafsirEditions.set(item.id, item);
        }
        return { count: data.length };
      },
      findMany: async () => Array.from(db.tafsirEditions.values()),
      findUnique: async ({ where }: any) => db.tafsirEditions.get(where.id) ?? null,
      upsert: async ({ where, update, create }: any) => {
        const existing = db.tafsirEditions.get(where.id);
        const val = existing ? { ...existing, ...update } : { ...create };
        db.tafsirEditions.set(val.id, val);
        return val;
      },
      update: async ({ where, data }: any) => {
        const existing = db.tafsirEditions.get(where.id);
        const updated = { ...existing, ...data };
        db.tafsirEditions.set(where.id, updated);
        return updated;
      },
    },
    reciter: {
      count: async ({ where }: any = {}) =>
        Array.from(db.reciters.values()).filter((e) =>
          where?.isActive !== undefined ? e.isActive === where.isActive : true,
        ).length,
      createMany: async ({ data }: { data: any[] }) => {
        for (const item of data) {
          if (!db.reciters.has(item.id)) db.reciters.set(item.id, item);
        }
        return { count: data.length };
      },
      findMany: async () => Array.from(db.reciters.values()),
      findUnique: async ({ where }: any) => db.reciters.get(where.id) ?? null,
      upsert: async ({ where, update, create }: any) => {
        const existing = db.reciters.get(where.id);
        const val = existing ? { ...existing, ...update } : { ...create };
        db.reciters.set(val.id, val);
        return val;
      },
      update: async ({ where, data }: any) => {
        const existing = db.reciters.get(where.id);
        const updated = { ...existing, ...data };
        db.reciters.set(where.id, updated);
        return updated;
      },
    },
    user: {
      count: async ({ where }: any = {}) =>
        Array.from(db.users.values()).filter((u) => {
          if (where?.role && u.role !== where.role) return false;
          if (where?.isActive !== undefined && u.isActive !== where.isActive) return false;
          return true;
        }).length,
      findUnique: async ({ where }: any) => {
        if (where.id) return db.users.get(where.id) ?? null;
        if (where.email) {
          for (const u of db.users.values()) {
            if (u.email === where.email) return u;
          }
        }
        return null;
      },
      findMany: async () => Array.from(db.users.values()),
      create: async ({ data }: any) => {
        const id = crypto.randomUUID();
        const now = new Date();
        const record = {
          id,
          email: data.email,
          name: data.name,
          passwordHash: data.passwordHash,
          role: data.role || 'USER',
          isActive: data.isActive ?? true,
          tokenVersion: data.tokenVersion ?? 1,
          createdAt: now,
          updatedAt: now,
        };
        db.users.set(id, record);
        if (data.preferences?.create) {
          await client.userPreference.upsert({ where: { userId: id }, update: {}, create: { userId: id } });
        }
        if (data.readingGoal?.create) {
          await client.readingGoal.upsert({ where: { userId: id }, update: {}, create: { userId: id } });
        }
        if (data.prayerTimeSetting?.create) {
          await client.prayerTimeSetting.upsert({ where: { userId: id }, update: {}, create: { userId: id } });
        }
        return record;
      },
      update: async ({ where, data }: any) => {
        const existing = db.users.get(where.id);
        if (!existing) throw new Error('User not found');
        const next = { ...existing, ...data, updatedAt: new Date() };
        if (data.tokenVersion?.increment) {
          next.tokenVersion = existing.tokenVersion + data.tokenVersion.increment;
        }
        db.users.set(where.id, next);
        return next;
      },
    },
    revokedToken: {
      upsert: async ({ where, create }: any) => {
        const rec = { ...create, revokedAt: new Date() };
        db.revokedTokens.set(where.jti, rec);
        return rec;
      },
      findUnique: async ({ where }: any) => db.revokedTokens.get(where.jti) ?? null,
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (const [k, v] of db.revokedTokens.entries()) {
          if (where?.expiresAt?.lt && v.expiresAt < where.expiresAt.lt) {
            db.revokedTokens.delete(k);
            count += 1;
          }
        }
        return { count };
      },
    },
    passwordResetToken: {
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const [k, v] of db.passwordResetTokens.entries()) {
          if (
            (!where.id || v.id === where.id) &&
            (!where.userId || v.userId === where.userId) &&
            (where.usedAt === undefined || v.usedAt === where.usedAt)
          ) {
            db.passwordResetTokens.set(k, { ...v, ...data });
            count += 1;
          }
        }
        return { count };
      },
      create: async ({ data }: any) => {
        const rec = { id: crypto.randomUUID(), ...data, usedAt: null, createdAt: new Date() };
        db.passwordResetTokens.set(rec.tokenHash, rec);
        return rec;
      },
      findUnique: async ({ where }: any) => db.passwordResetTokens.get(where.tokenHash) ?? null,
    },
    securityEvent: {
      create: async ({ data }: any) => {
        const rec = { id: crypto.randomUUID(), ...data, createdAt: new Date() };
        db.securityEvents.unshift(rec);
        return rec;
      },
      findMany: async ({ take }: any = {}) => db.securityEvents.slice(0, take || 50),
    },
    userPreference: {
      upsert: async ({ where, update, create }: any) => {
        const existing = db.userPreferences.get(where.userId);
        const rec = existing
          ? { ...existing, ...update, updatedAt: new Date() }
          : {
              id: crypto.randomUUID(),
              userId: where.userId,
              theme: create.theme ?? 'light',
              arabicFontSize: create.arabicFontSize ?? 30,
              translationFontSize: create.translationFontSize ?? 16,
              selectedTranslations: create.selectedTranslations ?? ['en.sahih', 'so.abduh'],
              selectedTafsir: create.selectedTafsir ?? 'ar.muyassar',
              selectedReciter: create.selectedReciter ?? 'ar.alafasy',
              showTranslation: create.showTranslation ?? true,
              ramadanMode: create.ramadanMode ?? false,
              dailyReminderEnabled: create.dailyReminderEnabled ?? true,
              dailyReminderTime: create.dailyReminderTime ?? '06:00',
              updatedAt: new Date(),
            };
        db.userPreferences.set(where.userId, rec);
        return rec;
      },
    },
    readingGoal: {
      upsert: async ({ where }: any) => {
        const existing = db.readingGoals.get(where.userId);
        if (existing) return existing;
        const rec = {
          id: crypto.randomUUID(),
          userId: where.userId,
          dailyAyahTarget: 20,
          ayahsReadToday: 0,
          streakDays: 0,
          totalAyahsRead: 0,
          lastReadDate: null,
          updatedAt: new Date(),
        };
        db.readingGoals.set(where.userId, rec);
        return rec;
      },
      update: async ({ where, data }: any) => {
        const existing = db.readingGoals.get(where.userId);
        const next = { ...existing, updatedAt: new Date() };
        if (data.dailyAyahTarget !== undefined) next.dailyAyahTarget = data.dailyAyahTarget;
        if (data.lastReadDate !== undefined) next.lastReadDate = data.lastReadDate;
        if (data.streakDays !== undefined) next.streakDays = data.streakDays;
        if (typeof data.ayahsReadToday === 'number') {
          next.ayahsReadToday = data.ayahsReadToday;
        } else if (data.ayahsReadToday?.increment) {
          next.ayahsReadToday += data.ayahsReadToday.increment;
        }
        if (typeof data.totalAyahsRead === 'number') {
          next.totalAyahsRead = data.totalAyahsRead;
        } else if (data.totalAyahsRead?.increment) {
          next.totalAyahsRead += data.totalAyahsRead.increment;
        }
        db.readingGoals.set(where.userId, next);
        return next;
      },
    },
    prayerTimeSetting: {
      upsert: async ({ where, update, create }: any) => {
        const existing = db.prayerTimeSettings.get(where.userId);
        const rec = existing
          ? { ...existing, ...update, updatedAt: new Date() }
          : {
              id: crypto.randomUUID(),
              userId: where.userId,
              city: create.city ?? 'Mecca',
              country: create.country ?? 'Saudi Arabia',
              latitude: create.latitude ?? 21.4225,
              longitude: create.longitude ?? 39.8262,
              calculationMethod: create.calculationMethod ?? 'UmmAlQura',
              madhab: create.madhab ?? 'Shafi',
              hijriAdjustment: create.hijriAdjustment ?? 0,
              updatedAt: new Date(),
            };
        db.prayerTimeSettings.set(where.userId, rec);
        return rec;
      },
    },
    bookmark: {
      count: async () => db.bookmarks.size,
      findMany: async ({ where }: any) =>
        Array.from(db.bookmarks.values()).filter((b) => b.userId === where.userId),
      upsert: async ({ where, update, create }: any) => {
        const key = `${where.userId_ayahId.userId}:${where.userId_ayahId.ayahId}`;
        const existing = db.bookmarks.get(key);
        const rec = existing
          ? { ...existing, ...update }
          : { id: crypto.randomUUID(), ...create, createdAt: new Date() };
        db.bookmarks.set(key, rec);
        return rec;
      },
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (const [k, v] of db.bookmarks.entries()) {
          if (v.id === where.id && v.userId === where.userId) {
            db.bookmarks.delete(k);
            count += 1;
          }
        }
        return { count };
      },
    },
    readingHistory: {
      count: async () => db.readingHistories.length,
      findMany: async ({ where, take }: any) =>
        db.readingHistories.filter((h) => h.userId === where.userId).slice(0, take || 25),
      create: async ({ data }: any) => {
        const rec = { id: crypto.randomUUID(), ...data, readAt: new Date() };
        db.readingHistories.unshift(rec);
        return rec;
      },
    },
    recentAudioPlay: {
      findMany: async ({ where, take }: any) =>
        db.recentAudioPlays.filter((r) => r.userId === where.userId).slice(0, take || 15),
      create: async ({ data }: any) => {
        const rec = { id: crypto.randomUUID(), ...data, playedAt: new Date() };
        db.recentAudioPlays.unshift(rec);
        return rec;
      },
    },
    favoriteReciter: {
      findMany: async ({ where }: any) =>
        Array.from(db.favoriteReciters.values()).filter((f) => f.userId === where.userId),
      findUnique: async ({ where }: any) =>
        db.favoriteReciters.get(`${where.userId_reciterId.userId}:${where.userId_reciterId.reciterId}`) ?? null,
      delete: async ({ where }: any) => {
        db.favoriteReciters.delete(`${where.userId_reciterId.userId}:${where.userId_reciterId.reciterId}`);
      },
      create: async ({ data }: any) => {
        const rec = { id: crypto.randomUUID(), ...data, createdAt: new Date() };
        db.favoriteReciters.set(`${data.userId}:${data.reciterId}`, rec);
        return rec;
      },
    },
    errorLog: {
      count: async () => db.errorLogs.length,
      create: async ({ data }: any) => {
        const rec = { id: crypto.randomUUID(), ...data, createdAt: new Date() };
        db.errorLogs.unshift(rec);
        return rec;
      },
      findMany: async ({ take }: any) => db.errorLogs.slice(0, take || 100),
    },
  };

  return client as PrismaClient & { setHealthFailing: (v: boolean) => void };
}

describe('Prisma PostgreSQL Repository & Persistence Across Restarts', () => {
  it('persists users, bookmarks, revoked tokens, and reading goals across repository re-instantiation', async () => {
    const prismaHarness = createInMemoryPrismaHarness();
    const storeBeforeRestart = new PrismaDatabaseStore(prismaHarness);

    // 1. Atomic initial admin claim (concurrent race test)
    const [claim1, claim2] = await Promise.all([
      storeBeforeRestart.claimInitialAdmin({
        email: 'chief@albayan.test',
        name: 'Chief Admin',
        passwordHash: hashPassword('StrongPass123!'),
      }),
      storeBeforeRestart.claimInitialAdmin({
        email: 'rival@albayan.test',
        name: 'Rival Admin',
        passwordHash: hashPassword('StrongPass123!'),
      }),
    ]);
    expect([claim1.status, claim2.status].sort()).toEqual(['already_claimed', 'created']);

    // 2. Create normal reader and bookmark an Ayah
    const reader = await storeBeforeRestart.createUser({
      email: 'persist@albayan.test',
      name: 'Persistent Reader',
      passwordHash: hashPassword('ReaderPass123!'),
    });
    const bm = await storeBeforeRestart.upsertBookmark({
      userId: reader.id,
      surahNumber: 2,
      ayahId: 262,
      note: 'Ayat al-Kursi',
    });

    // 3. Concurrent goal increments preserve total without lost update
    await Promise.all([
      storeBeforeRestart.logGoalProgress(reader.id, 5),
      storeBeforeRestart.logGoalProgress(reader.id, 7),
      storeBeforeRestart.logGoalProgress(reader.id, 3),
    ]);

    // 4. Sign & revoke a session token before server restart
    const token = signSessionToken(reader);
    expect(await verifySessionToken(token, storeBeforeRestart)).not.toBeNull();
    await revokeSessionToken(token, storeBeforeRestart);

    // 5. Simulate full server restart with a brand new PrismaDatabaseStore instance
    const storeAfterRestart = new PrismaDatabaseStore(prismaHarness);

    expect(await storeAfterRestart.hasAdmin()).toBe(true);
    const reloadedUser = await storeAfterRestart.findUserByEmail('persist@albayan.test');
    expect(reloadedUser?.id).toBe(reader.id);

    const reloadedBookmarks = await storeAfterRestart.listBookmarks(reader.id);
    expect(reloadedBookmarks).toHaveLength(1);
    expect(reloadedBookmarks[0].id).toBe(bm.id);

    const reloadedGoal = await storeAfterRestart.getOrCreateGoal(reader.id);
    expect(reloadedGoal.ayahsReadToday).toBe(15);
    expect(reloadedGoal.totalAyahsRead).toBe(15);

    // Revoked token stays revoked after restart
    expect(await verifySessionToken(token, storeAfterRestart)).toBeNull();

    // IDOR guard: another user cannot delete reader's bookmark
    const otherUser = await storeAfterRestart.createUser({
      email: 'other@albayan.test',
      name: 'Other User',
      passwordHash: hashPassword('OtherPass123!'),
    });
    expect(await storeAfterRestart.deleteBookmark(otherUser.id, bm.id)).toBe(false);
    expect(await storeAfterRestart.deleteBookmark(reader.id, bm.id)).toBe(true);
  });

  it('reports real database health status accurately on connection success and failure', async () => {
    const prismaHarness = createInMemoryPrismaHarness();
    const pgStore = new PrismaDatabaseStore(prismaHarness);

    expect(await pgStore.checkDatabaseHealth()).toEqual({ healthy: true, mode: 'postgresql' });

    prismaHarness.setHealthFailing(true);
    expect(await pgStore.checkDatabaseHealth()).toEqual({ healthy: false, mode: 'postgresql' });
  });

  it('maintains matching Prisma schema and migration SQL definitions', () => {
    const schema = fs.readFileSync(path.resolve(process.cwd(), 'prisma', 'schema.prisma'), 'utf8');
    const migrationSql = fs.readFileSync(
      path.resolve(process.cwd(), 'prisma', 'migrations', '20261205000000_init', 'migration.sql'),
      'utf8',
    );

    for (const model of [
      'User',
      'RevokedToken',
      'PasswordResetToken',
      'SecurityEvent',
      'Surah',
      'Ayah',
      'TranslationEdition',
      'TafsirEdition',
      'Reciter',
      'Bookmark',
      'ReadingHistory',
      'ReadingGoal',
      'UserPreference',
      'PrayerTimeSetting',
      'ErrorLog',
    ]) {
      expect(schema).toContain(`model ${model}`);
      expect(migrationSql).toContain(`CREATE TABLE "${model}"`);
    }
    expect(schema).toContain('tokenVersion');
    expect(migrationSql).toContain('"tokenVersion"');
  });
});
