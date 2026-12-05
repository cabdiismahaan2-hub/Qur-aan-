# API Documentation (v1)

Base path: `/api` (versioned alias `/api/v1` also supported; every response includes `X-API-Version: v1`).

## Authentication (`/api/auth`)

- `POST /api/auth/register` — Register a new user (`email`, `name`, `password`). Returns `{ user, token }`.
- `POST /api/auth/login` — Authenticate with `email` and `password`. Returns `{ user, token }`.
- `POST /api/auth/logout` — Revoke current session token (requires Bearer token).
- `POST /api/auth/password-reset/request` — Request a password reset token for `email`.
- `POST /api/auth/password-reset/confirm` — Confirm password reset using `token` and `newPassword`.
- `GET /api/auth/me` — Fetch authenticated user profile (requires Bearer token).

## Users & Preferences (`/api/users`)

- `GET /api/users/profile` — Get authenticated user profile.
- `PATCH /api/users/profile` — Update user display name.
- `POST /api/users/change-password` — Change password after verifying `currentPassword`.
- `GET /api/users/preferences` — Get theme, font sizes, selected translations, tafsir, reciter, and Ramadan mode.
- `PATCH /api/users/preferences` — Update user reading and display preferences.

## Surahs & Quran Navigation (`/api/surahs`)

- `GET /api/surahs` — List all 114 Surahs with metadata (`revelationType`, `ayahCount`, `startPage`, `startJuz`). Supports `?q=` filter.
- `GET /api/surahs/:number` — Get Surah details and Ayahs with optional `?translations=en.sahih,so.abduh&tafsir=ar.muyassar&page=1&limit=50`.
- `GET /api/surahs/juz/:juzNumber` — Get all Ayahs in Juz 1–30.
- `GET /api/surahs/hizb/:hizbNumber` — Get all Ayahs in Hizb 1–60.
- `GET /api/surahs/page/:pageNumber` — Get all Ayahs on Mushaf page 1–604.

## Ayahs & Search (`/api/ayahs`)

- `GET /api/ayahs/daily` — Deterministic daily Ayah with Uthmani text, English, and Somali translations.
- `GET /api/ayahs/search?q=...&edition=...&page=1&limit=20` — Search across Arabic text or selected translation edition.
- `GET /api/ayahs/:surahNumber/:ayahNumber` — Get specific Ayah by Surah and Ayah number.
- `GET /api/ayahs/global/:ayahNumber` — Get specific Ayah by global Ayah ID (1–6236).

## Translations (`/api/translations`)

- `GET /api/translations` — List active translation editions with source attribution.
- `GET /api/translations/:editionId/surah/:surahNumber` — Fetch translation texts for a Surah.
- `GET /api/translations/:editionId/ayah/:ayahNumber` — Fetch translation text for a global Ayah ID.

## Tafsir (`/api/tafsir`)

- `GET /api/tafsir` — List active Tafsir sources with scholar/institution attribution.
- `GET /api/tafsir/search?q=...&editionId=ar.muyassar&page=1&limit=20` — Search verified Tafsir commentary.
- `GET /api/tafsir/:editionId/surah/:surahNumber` — Fetch Tafsir entries for a Surah.
- `GET /api/tafsir/:editionId/ayah/:ayahNumber` — Fetch Tafsir entry for a global Ayah ID.

## Reciters & Audio (`/api/reciters`, `/api/audio`)

- `GET /api/reciters` — List active Quran reciters (`id`, `name`, `arabicName`, `bitrate`, `surahAudioSupported`, `isFavorite`).
- `GET /api/reciters/:id` — Get reciter details.
- `POST /api/reciters/:id/favorite` — Toggle favorite status for a reciter (requires auth).
- `GET /api/audio/surah/:surahNumber?reciterId=ar.alafasy` — Get Surah audio stream & Ayah playlist URLs.
- `GET /api/audio/ayah/:ayahNumber?reciterId=ar.alafasy` — Get verified Ayah MP3 URL.
- `GET /api/audio/recent` — List user's recently played recitations (requires auth).
- `POST /api/audio/recent` — Record a played recitation (requires auth).

## Bookmarks, Reading History & Goals

- `GET /api/bookmarks` / `POST /api/bookmarks` / `DELETE /api/bookmarks/:id` (requires auth)
- `GET /api/reading-history` / `POST /api/reading-history` / `GET /api/reading-history/last` (requires auth)
- `GET /api/reading-goals` / `PUT /api/reading-goals` / `POST /api/reading-goals/log` (requires auth)

## Prayer Times & Qibla

- `GET /api/prayer-times?lat=...&lng=...&method=UmmAlQura&madhab=Shafi&hijriAdjustment=0` — Calculate prayer times and Hijri date.
- `GET /api/prayer-times/settings` / `PUT /api/prayer-times/settings` — Sync user's prayer location and calculation method (requires auth).
- `GET /api/prayer-times/hijri?adjustment=0` — Current Hijri calendar date.
- `GET /api/qibla?lat=...&lng=...` — Calculate exact Qibla bearing in degrees from North.

## Admin Console (`/api/admin`)

- `GET /api/admin/status` — Check whether an admin account has been claimed.
- `POST /api/admin/claim` — One-time first-run admin bootstrap (locks once claimed).
- `GET /api/admin/stats` — Application telemetry and counts (requires `ADMIN` role).
- `GET /api/admin/users` / `PATCH /api/admin/users/:id` — Manage user roles and active status.
- `GET /api/admin/translations` / `POST /api/admin/translations` / `PATCH /api/admin/translations/:id` — Manage translation metadata.
- `GET /api/admin/tafsir` / `POST /api/admin/tafsir` / `PATCH /api/admin/tafsir/:id` — Manage Tafsir metadata.
- `GET /api/admin/reciters` / `POST /api/admin/reciters` / `PATCH /api/admin/reciters/:id` — Manage audio reciter sources.
- `GET /api/admin/errors` — Inspect sanitized server error logs.

## Health (`/api/health`)

- `GET /api/health` — Returns `{ status: "ok", timestamp, version }`.
