import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { createApp } from '../backend/app.ts';
import { env, validateProductionEnv } from '../backend/config/env.ts';
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from '../backend/services/authService.ts';
import { store } from '../backend/db/store.ts';

describe('Authentication, Session Revocation & Password Security', () => {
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
    expect(verifyPassword('StrongPass123!', 'invalid-hash-format')).toBe(false);
  });

  it('rejects expired and tampered tokens', async () => {
    const user = await store.createUser({
      email: `expired_${Date.now()}@example.com`,
      name: 'Expiry Tester',
      passwordHash: hashPassword('StrongPass123!'),
    });

    const expiredToken = signSessionToken(user, -1000);
    expect(await verifySessionToken(expiredToken)).toBeNull();

    const validToken = signSessionToken(user);
    const tamperedToken = `${validToken.slice(0, -4)}AAAA`;
    expect(await verifySessionToken(tamperedToken)).toBeNull();
  });

  it('registers, logs in, revokes token on logout, and invalidates sessions on password change and reset', async () => {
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

    // Logout revokes token immediately
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${regJson.token}` },
    });
    expect(logoutRes.status).toBe(200);

    const afterLogoutMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${regJson.token}` },
    });
    expect(afterLogoutMe.status).toBe(401);

    // Login again and test change-password invalidating old tokens
    const login1 = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Password123!' }),
    });
    expect(login1.status).toBe(200);
    const { token: sessionA } = (await login1.json()) as { token: string };

    const login2 = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Password123!' }),
    });
    const { token: sessionB } = (await login2.json()) as { token: string };

    const changeRes = await fetch(`${baseUrl}/api/users/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionA}`,
      },
      body: JSON.stringify({
        currentPassword: 'Password123!',
        newPassword: 'ChangedPassword789!',
      }),
    });
    expect(changeRes.status).toBe(200);
    const changeJson = (await changeRes.json()) as { token: string };
    expect(changeJson.token).toBeTruthy();

    // Old sessions A and B are both invalidated
    expect(
      (await fetch(`${baseUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${sessionA}` } })).status,
    ).toBe(401);
    expect(
      (await fetch(`${baseUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${sessionB}` } })).status,
    ).toBe(401);

    // Fresh token issued by change-password works
    const activeToken = changeJson.token;
    expect(
      (await fetch(`${baseUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${activeToken}` } })).status,
    ).toBe(200);

    // Password reset flow: single-use & invalidates active session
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
      body: JSON.stringify({ token: resetData.resetToken, newPassword: 'FinalResetPass999!' }),
    });
    expect(resetConfirm.status).toBe(200);

    // Token before password reset is now rejected
    expect(
      (await fetch(`${baseUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${activeToken}` } })).status,
    ).toBe(401);

    // Reusing the same reset token fails
    const replayConfirm = await fetch(`${baseUrl}/api/auth/password-reset/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: resetData.resetToken, newPassword: 'AnotherPass999!' }),
    });
    expect(replayConfirm.status).toBe(400);

    // Login with new password succeeds
    const finalLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'FinalResetPass999!' }),
    });
    expect(finalLogin.status).toBe(200);
  });

  it('never leaks resetToken when production mode is active and enforces production env checks', async () => {
    const prevProd = env.isProduction;
    try {
      env.isProduction = true;
      // In production without SMTP configured, /password-reset/request returns 503 honestly
      const res = await fetch(`${baseUrl}/api/auth/password-reset/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nobody@example.com' }),
      });
      expect(res.status).toBe(503);
      const body = (await res.json()) as { resetToken?: string };
      expect(body.resetToken).toBeUndefined();
    } finally {
      env.isProduction = prevProd;
    }

    // Production validation function check
    expect(() => validateProductionEnv()).not.toThrow();
  });
});
