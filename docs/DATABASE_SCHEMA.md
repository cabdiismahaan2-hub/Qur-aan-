# Database Schema Documentation

The PostgreSQL schema is defined in `/prisma/schema.prisma` with initial SQL DDL in `/database/migrations/001_init.sql` and seeding in `/database/seed.ts`.

## Core Tables

1. **User** (`id`, `email`, `name`, `passwordHash`, `role`, `isActive`, `createdAt`, `updatedAt`)
2. **PasswordResetToken** (`id`, `userId`, `tokenHash`, `expiresAt`, `usedAt`)
3. **Surah** (`id`, `number`, `name`, `englishName`, `englishMeaning`, `revelationType`, `ayahCount`, `startPage`, `startJuz`)
4. **Ayah** (`id`, `surahNumber`, `numberInSurah`, `textUthmani`, `juz`, `manzil`, `page`, `ruku`, `hizbQuarter`, `sajda`)
5. **TranslationEdition** & **TranslationText** (`editionId`, `ayahId`, `text`)
6. **TafsirEdition** & **TafsirText** (`editionId`, `ayahId`, `text`)
7. **Reciter** & **AudioTrack** (`reciterId`, `surahNumber`, `ayahId`, `audioUrl`, `bitrate`)
8. **Bookmark** (`userId`, `surahNumber`, `ayahId`, `note`, `colorTag`, `createdAt`)
9. **ReadingHistory** (`userId`, `surahNumber`, `ayahNumber`, `globalAyahId`, `page`, `juz`, `readAt`)
10. **ReadingGoal** (`userId`, `dailyAyahTarget`, `ayahsReadToday`, `streakDays`, `totalAyahsRead`, `lastReadDate`)
11. **UserPreference** (`userId`, `theme`, `arabicFontSize`, `translationFontSize`, `selectedTranslations`, `selectedTafsir`, `selectedReciter`, `ramadanMode`)
12. **PrayerTimeSetting** (`userId`, `city`, `country`, `latitude`, `longitude`, `calculationMethod`, `madhab`, `hijriAdjustment`)
13. **RecentAudioPlay** & **FavoriteReciter**
14. **ErrorLog** (`method`, `path`, `status`, `message`, `userId`, `createdAt`)
