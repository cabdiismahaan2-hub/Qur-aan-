import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { createApp } from '../backend/app.ts';

describe('Quran Corpus, Translations, Tafsir, Audio & User Sync APIs', () => {
  let server: Server;
  let baseUrl = '';

  beforeAll(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('serves health check and all 114 Surahs with 6236 total Ayahs', async () => {
    const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json() as Promise<{ status: string; surahsLoaded: number; ayahsLoaded: number }>);
    expect(health.status).toBe('ok');
    expect(health.surahsLoaded).toBe(114);
    expect(health.ayahsLoaded).toBe(6236);

    const surahs = await fetch(`${baseUrl}/api/surahs`).then((r) => r.json() as Promise<{ total: number }>);
    expect(surahs.total).toBe(114);
  });

  it('returns Surah Al-Fatihah with Uthmani text, English, Somali, and Arabic Tafsir', async () => {
    const res = await fetch(`${baseUrl}/api/surahs/1?translations=en.sahih,so.abduh&tafsir=ar.muyassar`);
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      surah: { englishName: string; ayahCount: number };
      ayahs: Array<{ textUthmani: string; translations: Record<string, string>; tafsir: { text: string } }>;
    };
    expect(data.surah.englishName).toBe('Al-Faatiha');
    expect(data.ayahs.length).toBe(7);
    expect(data.ayahs[0].translations['en.sahih']).toBeTruthy();
    expect(data.ayahs[0].translations['so.abduh']).toBeTruthy();
    expect(data.ayahs[0].tafsir?.text).toBeTruthy();
  });

  it('supports Juz (1-30), Hizb (1-60), Page (1-604), and Ayah search', async () => {
    const juz = await fetch(`${baseUrl}/api/surahs/juz/30`);
    expect(juz.status).toBe(200);
    const hizb = await fetch(`${baseUrl}/api/surahs/hizb/60`);
    expect(hizb.status).toBe(200);
    const page = await fetch(`${baseUrl}/api/surahs/page/604`);
    expect(page.status).toBe(200);
    const search = await fetch(`${baseUrl}/api/ayahs/search?q=Merciful`);
    expect(search.status).toBe(200);
    const searchData = (await search.json()) as { results: unknown[] };
    expect(searchData.results.length).toBeGreaterThan(0);
  });

  it('persists bookmarks, reading history, and reading goals for authenticated users', async () => {
    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `reader_${Date.now()}@example.com`,
        name: 'Quran Student',
        password: 'SecurePassword123!',
      }),
    }).then((r) => r.json() as Promise<{ token: string }>);

    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${reg.token}`,
    };

    const bmRes = await fetch(`${baseUrl}/api/bookmarks`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ surahNumber: 2, ayahId: 262, note: 'Ayat al-Kursi' }),
    });
    expect(bmRes.status).toBe(201);

    const histRes = await fetch(`${baseUrl}/api/reading-history`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ surahNumber: 2, ayahNumber: 255, globalAyahId: 262, page: 42, juz: 3 }),
    });
    expect(histRes.status).toBe(201);

    const goalRes = await fetch(`${baseUrl}/api/reading-goals/log`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ayahsCompleted: 10 }),
    });
    expect(goalRes.status).toBe(200);
    const goalData = (await goalRes.json()) as { goal: { ayahsReadToday: number } };
    expect(goalData.goal.ayahsReadToday).toBe(10);
  });
});
