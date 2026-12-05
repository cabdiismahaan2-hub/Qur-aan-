import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import 'dotenv/config';

interface RawQuranFile {
  surahs: Array<{
    number: number;
    name: string;
    englishName: string;
    englishNameTranslation: string;
    revelationType: 'Meccan' | 'Medinan';
    ayahs: Array<{
      number: number;
      text: string;
      numberInSurah: number;
      juz: number;
      manzil: number;
      page: number;
      ruku: number;
      hizbQuarter: number;
      sajda: boolean | { id: number; recommended: boolean; obligatory: boolean };
    }>;
  }>;
}

function readSeedJson(filename: string): RawQuranFile {
  const filePath = path.resolve(process.cwd(), 'database', 'seed-data', filename);
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as RawQuranFile;
}

async function batchInsert<T>(items: T[], chunkSize: number, fn: (chunk: T[]) => Promise<void>) {
  for (let i = 0; i < items.length; i += chunkSize) {
    await fn(items.slice(i, i + chunkSize));
  }
}

async function main() {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error('DATABASE_URL environment variable is required to seed PostgreSQL.');
  }

  const prisma = new PrismaClient();

  try {
    console.log('Seeding PostgreSQL via Prisma with verified Holy Quran text, translations, tafsir, and reciters...');

    const uthmani = readSeedJson('quran-uthmani.json');
    const enSahih = readSeedJson('en-sahih.json');
    const enItani = readSeedJson('en-itani.json');
    const soAbduh = readSeedJson('so-abduh.json');
    const arMuyassar = readSeedJson('ar-muyassar.json');
    const arJalalayn = readSeedJson('ar-jalalayn.json');

    await prisma.surah.createMany({
      data: uthmani.surahs.map((s) => ({
        id: s.number,
        number: s.number,
        name: s.name,
        englishName: s.englishName,
        englishMeaning: s.englishNameTranslation,
        revelationType: s.revelationType,
        ayahCount: s.ayahs.length,
        startPage: s.ayahs[0]?.page ?? 1,
        startJuz: s.ayahs[0]?.juz ?? 1,
      })),
      skipDuplicates: true,
    });

    const allAyahs = uthmani.surahs.flatMap((s) =>
      s.ayahs.map((a) => ({
        id: a.number,
        surahNumber: s.number,
        numberInSurah: a.numberInSurah,
        textUthmani: a.text.replace(/^\uFEFF/, ''),
        juz: a.juz,
        manzil: a.manzil,
        page: a.page,
        ruku: a.ruku,
        hizbQuarter: a.hizbQuarter,
        sajda: Boolean(a.sajda),
      })),
    );

    await batchInsert(allAyahs, 1000, async (chunk) => {
      await prisma.ayah.createMany({ data: chunk, skipDuplicates: true });
    });

    const translationEditions = [
      {
        id: 'en.sahih',
        language: 'en',
        languageName: 'English',
        name: 'Saheeh International',
        author: 'Saheeh International',
        source: 'AlQuran Cloud Verified Edition (en.sahih)',
        dataset: enSahih,
      },
      {
        id: 'en.itani',
        language: 'en',
        languageName: 'English',
        name: 'The Clear Quran',
        author: 'Talal Itani',
        source: 'AlQuran Cloud Verified Edition (en.itani)',
        dataset: enItani,
      },
      {
        id: 'so.abduh',
        language: 'so',
        languageName: 'Somali',
        name: 'Tarjumada Soomaaliga',
        author: 'Mahmud Muhammad Abduh',
        source: 'AlQuran Cloud Verified Edition (so.abduh)',
        dataset: soAbduh,
      },
    ];

    for (const ed of translationEditions) {
      await prisma.translationEdition.upsert({
        where: { id: ed.id },
        update: { name: ed.name, author: ed.author, source: ed.source },
        create: {
          id: ed.id,
          language: ed.language,
          languageName: ed.languageName,
          name: ed.name,
          author: ed.author,
          source: ed.source,
          isActive: true,
        },
      });

      const texts = ed.dataset.surahs.flatMap((s) =>
        s.ayahs.map((a) => ({
          editionId: ed.id,
          ayahId: a.number,
          text: a.text,
        })),
      );
      await batchInsert(texts, 1000, async (chunk) => {
        await prisma.translationText.createMany({ data: chunk, skipDuplicates: true });
      });
    }

    const tafsirEditions = [
      {
        id: 'ar.muyassar',
        language: 'ar',
        languageName: 'العربية',
        name: 'التفسير الميسر',
        author: 'مجمع الملك فهد لطباعة المصحف الشريف',
        source: 'King Fahad Complex via AlQuran Cloud (ar.muyassar)',
        dataset: arMuyassar,
      },
      {
        id: 'ar.jalalayn',
        language: 'ar',
        languageName: 'العربية',
        name: 'تفسير الجلالين',
        author: 'جلال الدين المحلي وجلال الدين السيوطي',
        source: 'AlQuran Cloud Verified Edition (ar.jalalayn)',
        dataset: arJalalayn,
      },
    ];

    for (const ed of tafsirEditions) {
      await prisma.tafsirEdition.upsert({
        where: { id: ed.id },
        update: { name: ed.name, author: ed.author, source: ed.source },
        create: {
          id: ed.id,
          language: ed.language,
          languageName: ed.languageName,
          name: ed.name,
          author: ed.author,
          source: ed.source,
          isActive: true,
        },
      });

      const texts = ed.dataset.surahs.flatMap((s) =>
        s.ayahs.map((a) => ({
          editionId: ed.id,
          ayahId: a.number,
          text: a.text,
        })),
      );
      await batchInsert(texts, 1000, async (chunk) => {
        await prisma.tafsirText.createMany({ data: chunk, skipDuplicates: true });
      });
    }

    const reciters = [
      {
        id: 'ar.alafasy',
        name: 'Mishary Rashid Alafasy',
        arabicName: 'مشاري راشد العفاسي',
        style: 'Murattal',
        bitrate: 128,
        audioBaseUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy',
        surahAudioBaseUrl: 'https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy',
        surahAudioSupported: true,
        sourceAttribution: 'Islamic Network CDN (cdn.islamic.network)',
        isActive: true,
      },
      {
        id: 'ar.abdulbasitmurattal',
        name: 'Abdul Basit Abdul Samad',
        arabicName: 'عبد الباسط عبد الصمد',
        style: 'Murattal',
        bitrate: 64,
        audioBaseUrl: 'https://cdn.islamic.network/quran/audio/64/ar.abdulbasitmurattal',
        surahAudioBaseUrl: 'https://cdn.islamic.network/quran/audio-surah/128/ar.abdulbasitmurattal',
        surahAudioSupported: true,
        sourceAttribution: 'Islamic Network CDN (cdn.islamic.network)',
        isActive: true,
      },
      {
        id: 'ar.husary',
        name: 'Mahmoud Khalil Al-Husary',
        arabicName: 'محمود خليل الحصري',
        style: 'Murattal',
        bitrate: 128,
        audioBaseUrl: 'https://cdn.islamic.network/quran/audio/128/ar.husary',
        surahAudioBaseUrl: null,
        surahAudioSupported: false,
        sourceAttribution: 'Islamic Network CDN (cdn.islamic.network)',
        isActive: true,
      },
      {
        id: 'ar.minshawi',
        name: 'Mohamed Siddiq El-Minshawi',
        arabicName: 'محمد صديق المنشاوي',
        style: 'Murattal',
        bitrate: 128,
        audioBaseUrl: 'https://cdn.islamic.network/quran/audio/128/ar.minshawi',
        surahAudioBaseUrl: null,
        surahAudioSupported: false,
        sourceAttribution: 'Islamic Network CDN (cdn.islamic.network)',
        isActive: true,
      },
      {
        id: 'ar.mahermuaiqly',
        name: 'Maher Al Muaiqly',
        arabicName: 'ماهر المعيقلي',
        style: 'Murattal',
        bitrate: 128,
        audioBaseUrl: 'https://cdn.islamic.network/quran/audio/128/ar.mahermuaiqly',
        surahAudioBaseUrl: null,
        surahAudioSupported: false,
        sourceAttribution: 'Islamic Network CDN (cdn.islamic.network)',
        isActive: true,
      },
    ];

    for (const r of reciters) {
      await prisma.reciter.upsert({
        where: { id: r.id },
        update: { name: r.name, audioBaseUrl: r.audioBaseUrl, surahAudioBaseUrl: r.surahAudioBaseUrl },
        create: r,
      });
    }

    console.log('Seed completed successfully (114 Surahs, 6,236 Ayahs, translations, tafsir, reciters).');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
