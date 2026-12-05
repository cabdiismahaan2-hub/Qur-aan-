-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "RevelationType" AS ENUM ('Meccan', 'Medinan');

-- CreateEnum
CREATE TYPE "ThemeMode" AS ENUM ('light', 'dark');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "tokenVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RevokedToken" (
    "jti" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RevokedToken_pkey" PRIMARY KEY ("jti")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SecurityEvent" (
    "id" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "actorUserId" TEXT,
    "ipAddress" TEXT,
    "details" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SecurityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Surah" (
    "id" INTEGER NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "englishName" TEXT NOT NULL,
    "englishMeaning" TEXT NOT NULL,
    "revelationType" "RevelationType" NOT NULL,
    "ayahCount" INTEGER NOT NULL,
    "startPage" INTEGER NOT NULL,
    "startJuz" INTEGER NOT NULL,

    CONSTRAINT "Surah_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ayah" (
    "id" INTEGER NOT NULL,
    "surahNumber" INTEGER NOT NULL,
    "numberInSurah" INTEGER NOT NULL,
    "textUthmani" TEXT NOT NULL,
    "juz" INTEGER NOT NULL,
    "manzil" INTEGER NOT NULL,
    "page" INTEGER NOT NULL,
    "ruku" INTEGER NOT NULL,
    "hizbQuarter" INTEGER NOT NULL,
    "sajda" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Ayah_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TranslationEdition" (
    "id" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "languageName" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "TranslationEdition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TranslationText" (
    "id" SERIAL NOT NULL,
    "editionId" TEXT NOT NULL,
    "ayahId" INTEGER NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "TranslationText_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TafsirEdition" (
    "id" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "languageName" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "TafsirEdition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TafsirText" (
    "id" SERIAL NOT NULL,
    "editionId" TEXT NOT NULL,
    "ayahId" INTEGER NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "TafsirText_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reciter" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "arabicName" TEXT NOT NULL,
    "style" TEXT NOT NULL,
    "bitrate" INTEGER NOT NULL DEFAULT 128,
    "audioBaseUrl" TEXT NOT NULL,
    "surahAudioBaseUrl" TEXT,
    "surahAudioSupported" BOOLEAN NOT NULL DEFAULT false,
    "sourceAttribution" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Reciter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AudioTrack" (
    "id" SERIAL NOT NULL,
    "reciterId" TEXT NOT NULL,
    "surahNumber" INTEGER NOT NULL,
    "ayahId" INTEGER,
    "audioUrl" TEXT NOT NULL,
    "format" TEXT NOT NULL DEFAULT 'mp3',
    "durationSec" INTEGER,

    CONSTRAINT "AudioTrack_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bookmark" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "surahNumber" INTEGER NOT NULL,
    "ayahId" INTEGER NOT NULL,
    "note" TEXT,
    "colorTag" TEXT NOT NULL DEFAULT 'emerald',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Bookmark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReadingHistory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "surahNumber" INTEGER NOT NULL,
    "ayahNumber" INTEGER NOT NULL,
    "globalAyahId" INTEGER NOT NULL,
    "page" INTEGER NOT NULL,
    "juz" INTEGER NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReadingHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReadingGoal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dailyAyahTarget" INTEGER NOT NULL DEFAULT 20,
    "ayahsReadToday" INTEGER NOT NULL DEFAULT 0,
    "streakDays" INTEGER NOT NULL DEFAULT 0,
    "totalAyahsRead" INTEGER NOT NULL DEFAULT 0,
    "lastReadDate" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReadingGoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "theme" "ThemeMode" NOT NULL DEFAULT 'light',
    "arabicFontSize" INTEGER NOT NULL DEFAULT 30,
    "translationFontSize" INTEGER NOT NULL DEFAULT 16,
    "selectedTranslations" TEXT[] DEFAULT ARRAY['en.sahih', 'so.abduh']::TEXT[],
    "selectedTafsir" TEXT NOT NULL DEFAULT 'ar.muyassar',
    "selectedReciter" TEXT NOT NULL DEFAULT 'ar.alafasy',
    "showTranslation" BOOLEAN NOT NULL DEFAULT true,
    "showTransliteration" BOOLEAN NOT NULL DEFAULT false,
    "ramadanMode" BOOLEAN NOT NULL DEFAULT false,
    "dailyReminderEnabled" BOOLEAN NOT NULL DEFAULT true,
    "dailyReminderTime" TEXT NOT NULL DEFAULT '06:00',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrayerTimeSetting" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT 'Mecca',
    "country" TEXT NOT NULL DEFAULT 'Saudi Arabia',
    "latitude" DOUBLE PRECISION NOT NULL DEFAULT 21.4225,
    "longitude" DOUBLE PRECISION NOT NULL DEFAULT 39.8262,
    "calculationMethod" TEXT NOT NULL DEFAULT 'UmmAlQura',
    "madhab" TEXT NOT NULL DEFAULT 'Shafi',
    "hijriAdjustment" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrayerTimeSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecentAudioPlay" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reciterId" TEXT NOT NULL,
    "surahNumber" INTEGER NOT NULL,
    "ayahNumber" INTEGER NOT NULL,
    "playedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecentAudioPlay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FavoriteReciter" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reciterId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FavoriteReciter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ErrorLog" (
    "id" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "status" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ErrorLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_email_idx" ON "User"("email");
CREATE INDEX "User_role_idx" ON "User"("role");

CREATE INDEX "RevokedToken_userId_idx" ON "RevokedToken"("userId");
CREATE INDEX "RevokedToken_expiresAt_idx" ON "RevokedToken"("expiresAt");

CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");
CREATE INDEX "PasswordResetToken_expiresAt_idx" ON "PasswordResetToken"("expiresAt");

CREATE INDEX "SecurityEvent_eventType_createdAt_idx" ON "SecurityEvent"("eventType", "createdAt");

CREATE UNIQUE INDEX "Surah_number_key" ON "Surah"("number");
CREATE INDEX "Surah_number_idx" ON "Surah"("number");

CREATE INDEX "Ayah_juz_idx" ON "Ayah"("juz");
CREATE INDEX "Ayah_page_idx" ON "Ayah"("page");
CREATE INDEX "Ayah_hizbQuarter_idx" ON "Ayah"("hizbQuarter");
CREATE UNIQUE INDEX "Ayah_surahNumber_numberInSurah_key" ON "Ayah"("surahNumber", "numberInSurah");

CREATE INDEX "TranslationEdition_language_idx" ON "TranslationEdition"("language");
CREATE INDEX "TranslationText_ayahId_idx" ON "TranslationText"("ayahId");
CREATE UNIQUE INDEX "TranslationText_editionId_ayahId_key" ON "TranslationText"("editionId", "ayahId");

CREATE INDEX "TafsirEdition_language_idx" ON "TafsirEdition"("language");
CREATE INDEX "TafsirText_ayahId_idx" ON "TafsirText"("ayahId");
CREATE UNIQUE INDEX "TafsirText_editionId_ayahId_key" ON "TafsirText"("editionId", "ayahId");

CREATE INDEX "AudioTrack_reciterId_surahNumber_idx" ON "AudioTrack"("reciterId", "surahNumber");
CREATE INDEX "AudioTrack_reciterId_ayahId_idx" ON "AudioTrack"("reciterId", "ayahId");

CREATE INDEX "Bookmark_userId_createdAt_idx" ON "Bookmark"("userId", "createdAt");
CREATE UNIQUE INDEX "Bookmark_userId_ayahId_key" ON "Bookmark"("userId", "ayahId");

CREATE INDEX "ReadingHistory_userId_readAt_idx" ON "ReadingHistory"("userId", "readAt");

CREATE UNIQUE INDEX "ReadingGoal_userId_key" ON "ReadingGoal"("userId");
CREATE UNIQUE INDEX "UserPreference_userId_key" ON "UserPreference"("userId");
CREATE UNIQUE INDEX "PrayerTimeSetting_userId_key" ON "PrayerTimeSetting"("userId");

CREATE INDEX "RecentAudioPlay_userId_playedAt_idx" ON "RecentAudioPlay"("userId", "playedAt");

CREATE UNIQUE INDEX "FavoriteReciter_userId_reciterId_key" ON "FavoriteReciter"("userId", "reciterId");

CREATE INDEX "ErrorLog_createdAt_idx" ON "ErrorLog"("createdAt");

-- AddForeignKey
ALTER TABLE "RevokedToken" ADD CONSTRAINT "RevokedToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Ayah" ADD CONSTRAINT "Ayah_surahNumber_fkey" FOREIGN KEY ("surahNumber") REFERENCES "Surah"("number") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TranslationText" ADD CONSTRAINT "TranslationText_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "TranslationEdition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TranslationText" ADD CONSTRAINT "TranslationText_ayahId_fkey" FOREIGN KEY ("ayahId") REFERENCES "Ayah"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TafsirText" ADD CONSTRAINT "TafsirText_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "TafsirEdition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TafsirText" ADD CONSTRAINT "TafsirText_ayahId_fkey" FOREIGN KEY ("ayahId") REFERENCES "Ayah"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AudioTrack" ADD CONSTRAINT "AudioTrack_reciterId_fkey" FOREIGN KEY ("reciterId") REFERENCES "Reciter"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AudioTrack" ADD CONSTRAINT "AudioTrack_surahNumber_fkey" FOREIGN KEY ("surahNumber") REFERENCES "Surah"("number") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AudioTrack" ADD CONSTRAINT "AudioTrack_ayahId_fkey" FOREIGN KEY ("ayahId") REFERENCES "Ayah"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_surahNumber_fkey" FOREIGN KEY ("surahNumber") REFERENCES "Surah"("number") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_ayahId_fkey" FOREIGN KEY ("ayahId") REFERENCES "Ayah"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReadingHistory" ADD CONSTRAINT "ReadingHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReadingHistory" ADD CONSTRAINT "ReadingHistory_surahNumber_fkey" FOREIGN KEY ("surahNumber") REFERENCES "Surah"("number") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReadingGoal" ADD CONSTRAINT "ReadingGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PrayerTimeSetting" ADD CONSTRAINT "PrayerTimeSetting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecentAudioPlay" ADD CONSTRAINT "RecentAudioPlay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecentAudioPlay" ADD CONSTRAINT "RecentAudioPlay_reciterId_fkey" FOREIGN KEY ("reciterId") REFERENCES "Reciter"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FavoriteReciter" ADD CONSTRAINT "FavoriteReciter_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FavoriteReciter" ADD CONSTRAINT "FavoriteReciter_reciterId_fkey" FOREIGN KEY ("reciterId") REFERENCES "Reciter"("id") ON DELETE CASCADE ON UPDATE CASCADE;
