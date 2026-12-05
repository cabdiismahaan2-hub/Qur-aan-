import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { PrismaDatabaseStore } from '../backend/db/store.ts';
import 'dotenv/config';

interface LegacyJsonStore {
  users?: Array<{
    id: string;
    email: string;
    name: string;
    passwordHash: string;
    role: 'USER' | 'ADMIN';
    isActive: boolean;
    createdAt: string;
  }>;
  bookmarks?: Array<{
    id: string;
    userId: string;
    surahNumber: number;
    ayahId: number;
    note: string | null;
    colorTag: string;
    createdAt: string;
  }>;
  readingHistory?: Array<{
    id: string;
    userId: string;
    surahNumber: number;
    ayahNumber: number;
    globalAyahId: number;
    page: number;
    juz: number;
    readAt: string;
  }>;
  readingGoals?: Array<{
    userId: string;
    dailyAyahTarget: number;
    ayahsReadToday: number;
    streakDays: number;
    totalAyahsRead: number;
    lastReadDate: string | null;
  }>;
  preferences?: Array<{
    userId: string;
    theme: 'light' | 'dark';
    arabicFontSize: number;
    translationFontSize: number;
    selectedTranslations: string[];
    selectedTafsir: string;
    selectedReciter: string;
    showTranslation: boolean;
    ramadanMode: boolean;
    dailyReminderEnabled: boolean;
    dailyReminderTime: string;
  }>;
  prayerSettings?: Array<{
    userId: string;
    city: string;
    country: string;
    latitude: number;
    longitude: number;
    calculationMethod: string;
    madhab: string;
    hijriAdjustment: number;
  }>;
  recentAudioPlays?: Array<{
    id: string;
    userId: string;
    reciterId: string;
    surahNumber: number;
    ayahNumber: number;
    playedAt: string;
  }>;
  favoriteReciters?: Array<{
    userId: string;
    reciterId: string;
  }>;
}

async function main() {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error('DATABASE_URL is required to import legacy JSON store data into PostgreSQL.');
  }

  const targetPath = process.argv[2]
    ? path.resolve(process.cwd(), process.argv[2])
    : path.resolve(process.cwd(), 'backend', 'data', 'store.json');

  if (!fs.existsSync(targetPath)) {
    console.log(`No legacy JSON store found at ${targetPath}. Nothing to migrate.`);
    return;
  }

  const raw = fs.readFileSync(targetPath, 'utf8');
  const legacy = JSON.parse(raw) as LegacyJsonStore;

  const prisma = new PrismaClient();
  const pgStore = new PrismaDatabaseStore(prisma);

  try {
    await pgStore.ensureReferenceCatalogSeeded();

    const userIdMap = new Map<string, string>();
    let usersImported = 0;

    for (const u of legacy.users || []) {
      const email = u.email.trim().toLowerCase();
      const existingByEmail = await prisma.user.findUnique({ where: { email } });
      if (existingByEmail) {
        userIdMap.set(u.id, existingByEmail.id);
        continue;
      }

      const created = await prisma.user.create({
        data: {
          id: u.id,
          email,
          name: u.name.trim(),
          passwordHash: u.passwordHash,
          role: u.role === 'ADMIN' ? 'ADMIN' : 'USER',
          isActive: Boolean(u.isActive),
          tokenVersion: 1,
          createdAt: u.createdAt ? new Date(u.createdAt) : new Date(),
        },
      });
      userIdMap.set(u.id, created.id);
      usersImported += 1;
    }

    for (const pref of legacy.preferences || []) {
      const mappedUserId = userIdMap.get(pref.userId);
      if (!mappedUserId) continue;
      await prisma.userPreference.upsert({
        where: { userId: mappedUserId },
        update: {},
        create: {
          userId: mappedUserId,
          theme: pref.theme === 'dark' ? 'dark' : 'light',
          arabicFontSize: pref.arabicFontSize ?? 30,
          translationFontSize: pref.translationFontSize ?? 16,
          selectedTranslations: pref.selectedTranslations ?? ['en.sahih', 'so.abduh'],
          selectedTafsir: pref.selectedTafsir ?? 'ar.muyassar',
          selectedReciter: pref.selectedReciter ?? 'ar.alafasy',
          showTranslation: pref.showTranslation ?? true,
          ramadanMode: pref.ramadanMode ?? false,
          dailyReminderEnabled: pref.dailyReminderEnabled ?? true,
          dailyReminderTime: pref.dailyReminderTime ?? '06:00',
        },
      });
    }

    for (const goal of legacy.readingGoals || []) {
      const mappedUserId = userIdMap.get(goal.userId);
      if (!mappedUserId) continue;
      await prisma.readingGoal.upsert({
        where: { userId: mappedUserId },
        update: {},
        create: {
          userId: mappedUserId,
          dailyAyahTarget: goal.dailyAyahTarget ?? 20,
          ayahsReadToday: goal.ayahsReadToday ?? 0,
          streakDays: goal.streakDays ?? 0,
          totalAyahsRead: goal.totalAyahsRead ?? 0,
          lastReadDate: goal.lastReadDate ?? null,
        },
      });
    }

    for (const setting of legacy.prayerSettings || []) {
      const mappedUserId = userIdMap.get(setting.userId);
      if (!mappedUserId) continue;
      await prisma.prayerTimeSetting.upsert({
        where: { userId: mappedUserId },
        update: {},
        create: {
          userId: mappedUserId,
          city: setting.city ?? 'Mecca',
          country: setting.country ?? 'Saudi Arabia',
          latitude: setting.latitude ?? 21.4225,
          longitude: setting.longitude ?? 39.8262,
          calculationMethod: setting.calculationMethod ?? 'UmmAlQura',
          madhab: setting.madhab ?? 'Shafi',
          hijriAdjustment: setting.hijriAdjustment ?? 0,
        },
      });
    }

    let bookmarksImported = 0;
    for (const bm of legacy.bookmarks || []) {
      const mappedUserId = userIdMap.get(bm.userId);
      if (!mappedUserId) continue;
      await prisma.bookmark.upsert({
        where: { userId_ayahId: { userId: mappedUserId, ayahId: bm.ayahId } },
        update: {},
        create: {
          id: bm.id,
          userId: mappedUserId,
          surahNumber: bm.surahNumber,
          ayahId: bm.ayahId,
          note: bm.note ?? null,
          colorTag: bm.colorTag || 'emerald',
          createdAt: bm.createdAt ? new Date(bm.createdAt) : new Date(),
        },
      });
      bookmarksImported += 1;
    }

    const historyData = (legacy.readingHistory || [])
      .map((h) => {
        const mappedUserId = userIdMap.get(h.userId);
        if (!mappedUserId) return null;
        return {
          id: h.id,
          userId: mappedUserId,
          surahNumber: h.surahNumber,
          ayahNumber: h.ayahNumber,
          globalAyahId: h.globalAyahId,
          page: h.page,
          juz: h.juz,
          readAt: h.readAt ? new Date(h.readAt) : new Date(),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    if (historyData.length > 0) {
      await prisma.readingHistory.createMany({ data: historyData, skipDuplicates: true });
    }

    const audioData = (legacy.recentAudioPlays || [])
      .map((a) => {
        const mappedUserId = userIdMap.get(a.userId);
        if (!mappedUserId) return null;
        return {
          id: a.id,
          userId: mappedUserId,
          reciterId: a.reciterId,
          surahNumber: a.surahNumber,
          ayahNumber: a.ayahNumber,
          playedAt: a.playedAt ? new Date(a.playedAt) : new Date(),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    if (audioData.length > 0) {
      await prisma.recentAudioPlay.createMany({ data: audioData, skipDuplicates: true });
    }

    const favData = (legacy.favoriteReciters || [])
      .map((f) => {
        const mappedUserId = userIdMap.get(f.userId);
        if (!mappedUserId) return null;
        return { userId: mappedUserId, reciterId: f.reciterId };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    if (favData.length > 0) {
      await prisma.favoriteReciter.createMany({ data: favData, skipDuplicates: true });
    }

    console.log(
      JSON.stringify({
        status: 'imported',
        source: targetPath,
        usersImported,
        bookmarksImported,
        historyRecordsChecked: historyData.length,
        recentAudioChecked: audioData.length,
        favoriteRecitersChecked: favData.length,
      }),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Legacy JSON import failed:', err);
  process.exit(1);
});
