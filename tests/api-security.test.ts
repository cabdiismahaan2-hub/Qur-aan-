import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { createApp } from '../backend/app.ts';
import { env } from '../backend/config/env.ts';

describe('API Validation, Security Headers, CORS & Health Monitoring', () => {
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

  it('returns 400 on malformed JSON payloads without crashing or leaking stack traces', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"email": "broken-json',
    });
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: string };
    expect(json.error).toBe('Malformed JSON request body.');
  });

  it('enforces security headers and rate limit headers', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-api-version')).toBe('v1');
    expect(res.headers.get('x-powered-by')).toBeNull();
    expect(res.headers.get('ratelimit-limit')).toBeTruthy();
  });

  it('validates route boundaries cleanly with 400/404 responses', async () => {
    expect((await fetch(`${baseUrl}/api/surahs/0`)).status).toBe(404);
    expect((await fetch(`${baseUrl}/api/surahs/115`)).status).toBe(404);
    expect((await fetch(`${baseUrl}/api/surahs/juz/31`)).status).toBe(400);
    expect((await fetch(`${baseUrl}/api/surahs/hizb/61`)).status).toBe(400);
    expect((await fetch(`${baseUrl}/api/surahs/page/605`)).status).toBe(400);
    expect((await fetch(`${baseUrl}/api/ayahs/search?q=a`)).status).toBe(400);
    expect((await fetch(`${baseUrl}/api/prayer-times?lat=999&lng=0`)).status).toBe(400);
  });

  it('reports 503 on /api/health when running in production without PostgreSQL', async () => {
    const prevProd = env.isProduction;
    try {
      env.isProduction = true;
      const res = await fetch(`${baseUrl}/api/health`);
      expect(res.status).toBe(503);
      const body = (await res.json()) as { status: string };
      expect(body.status).toBe('unhealthy');
    } finally {
      env.isProduction = prevProd;
    }
  });

  it('blocks unauthorized cross-origin requests when CORS_ORIGIN is restricted in production', async () => {
    const prevCors = env.corsOrigin;
    const prevProd = env.isProduction;
    try {
      env.corsOrigin = 'https://trusted.albayan.app';
      env.isProduction = true;
      const prodApp = createApp();
      const prodServer = await new Promise<Server>((resolve) => {
        const s = prodApp.listen(0, '127.0.0.1', () => resolve(s));
      });
      const addr = prodServer.address() as AddressInfo;
      const prodUrl = `http://127.0.0.1:${addr.port}`;

      try {
        const blocked = await fetch(`${prodUrl}/api/health`, {
          headers: { Origin: 'https://evil-attacker.example' },
        });
        expect(blocked.status).toBe(403);

        const allowed = await fetch(`${prodUrl}/api/health`, {
          headers: { Origin: 'https://trusted.albayan.app' },
        });
        expect(allowed.headers.get('access-control-allow-origin')).toBe('https://trusted.albayan.app');
      } finally {
        await new Promise<void>((resolve) => prodServer.close(() => resolve()));
      }
    } finally {
      env.corsOrigin = prevCors;
      env.isProduction = prevProd;
    }
  });
});
