# Al-Bayan Holy Quran Application

A full-stack Holy Quran reader, verified audio recitation system, multilingual translation and Tafsir platform (Arabic, Somali, English), prayer times & Qibla compass, and reading progress companion built with React, TypeScript, Tailwind CSS, Express.js, and Prisma/PostgreSQL.

## Features

- **Complete Verified Quran Corpus**: All 114 Surahs (6,236 Ayahs) in exact Uthmani Arabic script (`quran-uthmani`), plus Juz (1–30), Hizb (1–60), and Mushaf Page (1–604) navigation.
- **Multilingual Translations & Tafsir**:
  - Somali (`so.abduh` — Mahmud Muhammad Abduh)
  - English (`en.sahih` — Saheeh International, `en.itani` — The Clear Quran)
  - Arabic Tafsir (`ar.muyassar` — King Fahad Quran Complex, `ar.jalalayn` — Tafsir Al-Jalalayn)
- **Persistent Web Audio Recitation Player**: Verified CDN recitations (Mishary Alafasy, Abdul Basit, Mahmoud Al-Husary, Mohamed El-Minshawi, Maher Al Muaiqly) with Surah & Ayah playback, repeat modes, playback speed, progress bar, favorite reciters, and MP3 download where supported.
- **Prayer Times, Hijri Calendar & Qibla Compass**: Real astronomical calculations (`adhan`) supporting 12 calculation methods, Hanafi/Shafi Asr jurisprudence, geolocation, Ramadan mode, and true bearing to the Kaaba.
- **User Accounts & Sync**: Registration, login, password reset, bookmarks with notes, reading history, daily Ayah goals, streaks, and reading preferences.
- **Admin Console**: Role-based access control to manage users, translation/tafsir editions, audio reciters, statistics, and server error logs.
- **PWA & Offline Support**: Installable Progressive Web App with service worker caching.

## Project Structure

- `/frontend` — React UI components, pages, hooks, contexts, and API client
- `/backend` — Express.js REST API, middleware, services, and database adapters
- `/shared` — Shared TypeScript types and Zod validation schemas
- `/database` — Verified Quran JSON datasets, SQL migrations, and Prisma seed script
- `/prisma` — Prisma PostgreSQL schema (`schema.prisma`)
- `/docs` — API, Schema, Security, and Deployment documentation
- `/scripts` — Utility scripts (PWA icon generator)
- `/tests` — Automated Vitest unit, API integration, and UI tests

## Local Development

```bash
npm install
npm run dev
```

For PostgreSQL + Prisma setup:

```bash
cp .env.example .env
# Set DATABASE_URL in .env
npm run db:generate
npm run db:migrate
npm run db:seed
```

Run automated tests:

```bash
npm test
```
