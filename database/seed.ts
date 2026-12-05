import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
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

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL environment variable is required to seed PostgreSQL.');
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    console.log('Seeding PostgreSQL with verified Holy Quran text, translations, tafsir, and reciters...');
    await client.query('BEGIN');

    const uthmani = readSeedJson('quran-uthmani.json');
    const enSahih = readSeedJson('en-sahih.json');
    const enItani = readSeedJson('en-itani.json');
    const soAbduh = readSeedJson('so-abduh.json');
    const arMuyassar = readSeedJson('ar-muyassar.json');
    const arJalalayn = readSeedJson('ar-jalalayn.json');

    for (const s of uthmani.surahs) {
      const first = s.ayahs[0];
      await client.query(
        `INSERT INTO "Surah" ("id", "number", "name", "englishName", "englishMeaning", "revelationType", "ayahCount", "startPage", "startJuz")
         VALUES ($1, $2, $3, $4, $5, $6::"RevelationType", $7, $8, $9)
         ON CONFLICT ("number") DO UPDATE SET
           "name" = EXCLUDED."name",
           "englishName" = EXCLUDED."englishName",
           "englishMeaning" = EXCLUDED."englishMeaning",
           "ayahCount" = EXCLUDED."ayahCount"`,
        [
          s.number,
          s.number,
          s.name,
          s.englishName,
          s.englishNameTranslation,
          s.revelationType,
          s.ayahs.length,
          first?.page ?? 1,
          first?.juz ?? 1,
        ],
      );

      for (const a of s.ayahs) {
        await client.query(
          `INSERT INTO "Ayah" ("id", "surahNumber", "numberInSurah", "textUthmani", "juz", "manzil", "page", "ruku", "hizbQuarter", "sajda")
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           ON CONFLICT ("id") DO NOTHING`,
          [
            a.number,
            s.number,
            a.numberInSurah,
            a.text.replace(/^\uFEFF/, ''),
            a.juz,
            a.manzil,
            a.page,
            a.ruku,
            a.hizbQuarter,
            Boolean(a.sajda),
          ],
        );
      }
    }

    const translationEditions = [
      ['en.sahih', 'en', 'English', 'Saheeh International', 'Saheeh International', 'AlQuran Cloud Verified Edition (en.sahih)', enSahih],
      ['en.itani', 'en', 'English', 'The Clear Quran', 'Talal Itani', 'AlQuran Cloud Verified Edition (en.itani)', enItani],
      ['so.abduh', 'so', 'Somali', 'Tarjumada Soomaaliga', 'Mahmud Muhammad Abduh', 'AlQuran Cloud Verified Edition (so.abduh)', soAbduh],
    ] as const;

    for (const [id, language, languageName, name, author, source, dataset] of translationEditions) {
      await client.query(
        `INSERT INTO "TranslationEdition" ("id", "language", "languageName", "name", "author", "source", "isActive")
         VALUES ($1, $2, $3, $4, $5, $6, TRUE)
         ON CONFLICT ("id") DO UPDATE SET "name" = EXCLUDED."name", "author" = EXCLUDED."author"`,
        [id, language, languageName, name, author, source],
      );
      for (const s of dataset.surahs) {
        for (const a of s.ayahs) {
          await client.query(
            `INSERT INTO "TranslationText" ("editionId", "ayahId", "text")
             VALUES ($1, $2, $3)
             ON CONFLICT ("editionId", "ayahId") DO NOTHING`,
            [id, a.number, a.text],
          );
        }
      }
    }

    const tafsirEditions = [
      ['ar.muyassar', 'ar', 'العربية', 'التفسير الميسر', 'مجمع الملك فهد لطباعة المصحف الشريف', 'King Fahad Complex via AlQuran Cloud (ar.muyassar)', arMuyassar],
      ['ar.jalalayn', 'ar', 'العربية', 'تفسير الجلالين', 'جلال الدين المحلي وجلال الدين السيوطي', 'AlQuran Cloud Verified Edition (ar.jalalayn)', arJalalayn],
    ] as const;

    for (const [id, language, languageName, name, author, source, dataset] of tafsirEditions) {
      await client.query(
        `INSERT INTO "TafsirEdition" ("id", "language", "languageName", "name", "author", "source", "isActive")
         VALUES ($1, $2, $3, $4, $5, $6, TRUE)
         ON CONFLICT ("id") DO UPDATE SET "name" = EXCLUDED."name", "author" = EXCLUDED."author"`,
        [id, language, languageName, name, author, source],
      );
      for (const s of dataset.surahs) {
        for (const a of s.ayahs) {
          await client.query(
            `INSERT INTO "TafsirText" ("editionId", "ayahId", "text")
             VALUES ($1, $2, $3)
             ON CONFLICT ("editionId", "ayahId") DO NOTHING`,
            [id, a.number, a.text],
          );
        }
      }
    }

    const reciters = [
      ['ar.alafasy', 'Mishary Rashid Alafasy', 'مشاري راشد العفاسي', 'Murattal', 128, 'https://cdn.islamic.network/quran/audio/128/ar.alafasy', 'https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy', true, 'Islamic Network CDN (cdn.islamic.network)'],
      ['ar.abdulbasitmurattal', 'Abdul Basit Abdul Samad', 'عبد الباسط عبد الصمد', 'Murattal', 64, 'https://cdn.islamic.network/quran/audio/64/ar.abdulbasitmurattal', 'https://cdn.islamic.network/quran/audio-surah/128/ar.abdulbasitmurattal', true, 'Islamic Network CDN (cdn.islamic.network)'],
      ['ar.husary', 'Mahmoud Khalil Al-Husary', 'محمود خليل الحصري', 'Murattal', 128, 'https://cdn.islamic.network/quran/audio/128/ar.husary', null, false, 'Islamic Network CDN (cdn.islamic.network)'],
      ['ar.minshawi', 'Mohamed Siddiq El-Minshawi', 'محمد صديق المنشاوي', 'Murattal', 128, 'https://cdn.islamic.network/quran/audio/128/ar.minshawi', null, false, 'Islamic Network CDN (cdn.islamic.network)'],
      ['ar.mahermuaiqly', 'Maher Al Muaiqly', 'ماهر المعيقلي', 'Murattal', 128, 'https://cdn.islamic.network/quran/audio/128/ar.mahermuaiqly', null, false, 'Islamic Network CDN (cdn.islamic.network)'],
    ] as const;

    for (const r of reciters) {
      await client.query(
        `INSERT INTO "Reciter" ("id", "name", "arabicName", "style", "bitrate", "audioBaseUrl", "surahAudioBaseUrl", "surahAudioSupported", "sourceAttribution", "isActive")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)
         ON CONFLICT ("id") DO UPDATE SET "name" = EXCLUDED."name", "audioBaseUrl" = EXCLUDED."audioBaseUrl"`,
        [...r],
      );
    }

    await client.query('COMMIT');
    console.log('Seed completed successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
