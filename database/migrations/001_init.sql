-- Initial PostgreSQL migration for Al-Bayan Holy Quran Application
-- Kept synchronized with /prisma/migrations/20261205000000_init/migration.sql and /prisma/schema.prisma

CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');
CREATE TYPE "RevelationType" AS ENUM ('Meccan', 'Medinan');
CREATE TYPE "ThemeMode" AS ENUM ('light', 'dark');

CREATE TABLE "User" (
  "id" TEXT PRIMARY KEY,
  "email" TEXT NOT NULL UNIQUE,
  "name" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "role" "UserRole" NOT NULL DEFAULT 'USER',
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "tokenVersion" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "User_email_idx" ON "User"("email");
CREATE INDEX "User_role_idx" ON "User"("role");

CREATE TABLE "RevokedToken" (
  "jti" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "RevokedToken_userId_idx" ON "RevokedToken"("userId");
CREATE INDEX "RevokedToken_expiresAt_idx" ON "RevokedToken"("expiresAt");

CREATE TABLE "PasswordResetToken" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "tokenHash" TEXT NOT NULL UNIQUE,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");
CREATE INDEX "PasswordResetToken_expiresAt_idx" ON "PasswordResetToken"("expiresAt");

CREATE TABLE "SecurityEvent" (
  "id" TEXT PRIMARY KEY,
  "eventType" TEXT NOT NULL,
  "actorUserId" TEXT,
  "ipAddress" TEXT,
  "details" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "SecurityEvent_eventType_createdAt_idx" ON "SecurityEvent"("eventType", "createdAt");

CREATE TABLE "Surah" (
  "id" INTEGER PRIMARY KEY,
  "number" INTEGER NOT NULL UNIQUE,
  "name" TEXT NOT NULL,
  "englishName" TEXT NOT NULL,
  "englishMeaning" TEXT NOT NULL,
  "revelationType" "RevelationType" NOT NULL,
  "ayahCount" INTEGER NOT NULL,
  "startPage" INTEGER NOT NULL,
  "startJuz" INTEGER NOT NULL
);
CREATE INDEX "Surah_number_idx" ON "Surah"("number");

CREATE TABLE "Ayah" (
  "id" INTEGER PRIMARY KEY,
  "surahNumber" INTEGER NOT NULL REFERENCES "Surah"("number") ON DELETE CASCADE,
  "numberInSurah" INTEGER NOT NULL,
  "textUthmani" TEXT NOT NULL,
  "juz" INTEGER NOT NULL,
  "manzil" INTEGER NOT NULL,
  "page" INTEGER NOT NULL,
  "ruku" INTEGER NOT NULL,
  "hizbQuarter" INTEGER NOT NULL,
  "sajda" BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE("surahNumber", "numberInSurah")
);
CREATE INDEX "Ayah_juz_idx" ON "Ayah"("juz");
CREATE INDEX "Ayah_page_idx" ON "Ayah"("page");
CREATE INDEX "Ayah_hizbQuarter_idx" ON "Ayah"("hizbQuarter");

CREATE TABLE "TranslationEdition" (
  "id" TEXT PRIMARY KEY,
  "language" TEXT NOT NULL,
  "languageName" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "author" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX "TranslationEdition_language_idx" ON "TranslationEdition"("language");

CREATE TABLE "TranslationText" (
  "id" SERIAL PRIMARY KEY,
  "editionId" TEXT NOT NULL REFERENCES "TranslationEdition"("id") ON DELETE CASCADE,
  "ayahId" INTEGER NOT NULL REFERENCES "Ayah"("id") ON DELETE CASCADE,
  "text" TEXT NOT NULL,
  UNIQUE("editionId", "ayahId")
);
CREATE INDEX "TranslationText_ayahId_idx" ON "TranslationText"("ayahId");

CREATE TABLE "TafsirEdition" (
  "id" TEXT PRIMARY KEY,
  "language" TEXT NOT NULL,
  "languageName" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "author" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX "TafsirEdition_language_idx" ON "TafsirEdition"("language");

CREATE TABLE "TafsirText" (
  "id" SERIAL PRIMARY KEY,
  "editionId" TEXT NOT NULL REFERENCES "TafsirEdition"("id") ON DELETE CASCADE,
  "ayahId" INTEGER NOT NULL REFERENCES "Ayah"("id") ON DELETE CASCADE,
  "text" TEXT NOT NULL,
  UNIQUE("editionId", "ayahId")
);
CREATE INDEX "TafsirText_ayahId_idx" ON "TafsirText"("ayahId");

CREATE TABLE "Reciter" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "arabicName" TEXT NOT NULL,
  "style" TEXT NOT NULL,
  "bitrate" INTEGER NOT NULL DEFAULT 128,
  "audioBaseUrl" TEXT NOT NULL,
  "surahAudioBaseUrl" TEXT,
  "surahAudioSupported" BOOLEAN NOT NULL DEFAULT FALSE,
  "sourceAttribution" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE "AudioTrack" (
  "id" SERIAL PRIMARY KEY,
  "reciterId" TEXT NOT NULL REFERENCES "Reciter"("id") ON DELETE CASCADE,
  "surahNumber" INTEGER NOT NULL REFERENCES "Surah"("number") ON DELETE CASCADE,
  "ayahId" INTEGER REFERENCES "Ayah"("id") ON DELETE CASCADE,
  "audioUrl" TEXT NOT NULL,
  "format" TEXT NOT NULL DEFAULT 'mp3',
  "durationSec" INTEGER
);
CREATE INDEX "AudioTrack_reciter_surah_idx" ON "AudioTrack"("reciterId", "surahNumber");
CREATE INDEX "AudioTrack_reciter_ayah_idx" ON "AudioTrack"("reciterId", "ayahId");

CREATE TABLE "Bookmark" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "surahNumber" INTEGER NOT NULL REFERENCES "Surah"("number") ON DELETE CASCADE,
  "ayahId" INTEGER NOT NULL REFERENCES "Ayah"("id") ON DELETE CASCADE,
  "note" TEXT,
  "colorTag" TEXT NOT NULL DEFAULT 'emerald',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE("userId", "ayahId")
);
CREATE INDEX "Bookmark_user_created_idx" ON "Bookmark"("userId", "createdAt");

CREATE TABLE "ReadingHistory" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "surahNumber" INTEGER NOT NULL REFERENCES "Surah"("number") ON DELETE CASCADE,
  "ayahNumber" INTEGER NOT NULL,
  "globalAyahId" INTEGER NOT NULL,
  "page" INTEGER NOT NULL,
  "juz" INTEGER NOT NULL,
  "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ReadingHistory_user_readAt_idx" ON "ReadingHistory"("userId", "readAt");

CREATE TABLE "ReadingGoal" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE,
  "dailyAyahTarget" INTEGER NOT NULL DEFAULT 20,
  "ayahsReadToday" INTEGER NOT NULL DEFAULT 0,
  "streakDays" INTEGER NOT NULL DEFAULT 0,
  "totalAyahsRead" INTEGER NOT NULL DEFAULT 0,
  "lastReadDate" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "UserPreference" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE,
  "theme" "ThemeMode" NOT NULL DEFAULT 'light',
  "arabicFontSize" INTEGER NOT NULL DEFAULT 30,
  "translationFontSize" INTEGER NOT NULL DEFAULT 16,
  "selectedTranslations" TEXT[] NOT NULL DEFAULT ARRAY['en.sahih', 'so.abduh'],
  "selectedTafsir" TEXT NOT NULL DEFAULT 'ar.muyassar',
  "selectedReciter" TEXT NOT NULL DEFAULT 'ar.alafasy',
  "showTranslation" BOOLEAN NOT NULL DEFAULT TRUE,
  "showTransliteration" BOOLEAN NOT NULL DEFAULT FALSE,
  "ramadanMode" BOOLEAN NOT NULL DEFAULT FALSE,
  "dailyReminderEnabled" BOOLEAN NOT NULL DEFAULT TRUE,
  "dailyReminderTime" TEXT NOT NULL DEFAULT '06:00',
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "PrayerTimeSetting" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE,
  "city" TEXT NOT NULL DEFAULT 'Mecca',
  "country" TEXT NOT NULL DEFAULT 'Saudi Arabia',
  "latitude" DOUBLE PRECISION NOT NULL DEFAULT 21.4225,
  "longitude" DOUBLE PRECISION NOT NULL DEFAULT 39.8262,
  "calculationMethod" TEXT NOT NULL DEFAULT 'UmmAlQura',
  "madhab" TEXT NOT NULL DEFAULT 'Shafi',
  "hijriAdjustment" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "RecentAudioPlay" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "reciterId" TEXT NOT NULL REFERENCES "Reciter"("id") ON DELETE CASCADE,
  "surahNumber" INTEGER NOT NULL,
  "ayahNumber" INTEGER NOT NULL,
  "playedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "RecentAudioPlay_user_played_idx" ON "RecentAudioPlay"("userId", "playedAt");

CREATE TABLE "FavoriteReciter" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "reciterId" TEXT NOT NULL REFERENCES "Reciter"("id") ON DELETE CASCADE,
  UNIQUE("userId", "reciterId")
);

CREATE TABLE "ErrorLog" (
  "id" TEXT PRIMARY KEY,
  "method" TEXT NOT NULL,
  "path" TEXT NOT NULL,
  "status" INTEGER NOT NULL,
  "message" TEXT NOT NULL,
  "userId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ErrorLog_createdAt_idx" ON "ErrorLog"("createdAt");
