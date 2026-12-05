import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { createApp } from '../backend/app.ts';
import { hashPassword, verifyPassword } from '../backend/services/authService.ts';

describe('Authentication & RBAC Security', () => {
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

  it('hashes and verifies passwords with scrypt', () => {
    const hash = hashPassword('StrongPass123!');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(verifyPassword('StrongPass123!', hash)).toBe(true);
    expect(verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('registers, logs in, protects private routes, and blocks non-admin from admin endpoints', async () => {
    const email = `test_${Date.now()}@example.com`;
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, name: 'Test Reader', password: 'Password123!' }),
    });
    expect(regRes.status).toBe(201);
    const regJson = (await regRes.json()) as { token: string; user: { role: string } };
    expect(regJson.user.role).toBe('USER');
    expect(regJson.token).toBeTruthy();

    // Unauthenticated bookmark fetch rejected
    const unauthBm = await fetch(`${baseUrl}/api/bookmarks`);
    expect(unauthBm.status).toBe(401);

    // Non-admin blocked from admin stats
    const adminDenied = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Authorization: `Bearer ${regJson.token}` },
    });
    expect(adminDenied.status).toBe(403);

    // Password reset flow
    const resetReq = await fetch(`${baseUrl}/api/auth/password-reset/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    expect(resetReq.status).toBe(200);
    const resetData = (await resetReq.json()) as { resetToken?: string };
    expect(resetData.resetToken).toBeTruthy();

    const resetConfirm = await fetch(`${baseUrl}/api/auth/password-reset/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: resetData.resetToken, newPassword: 'NewPassword456!' }),
    });
    expect(resetConfirm.status).toBe(200);

    // Login with new password succeeds
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'NewPassword456!' }),
    });
    expect(loginRes.status).toBe(200);
  });
});
