import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { createApp } from '../backend/app.ts';
import { env } from '../backend/config/env.ts';

describe('Hardened Initial Admin Setup & RBAC Controls', () => {
  let server: Server;
  let baseUrl = '';
  const originalPasscode = env.adminPasscode;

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
    env.adminPasscode = originalPasscode;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('blocks admin claim when ADMIN_PASSCODE is unset or invalid, allows valid atomic claim once, then permanently locks', async () => {
    // Ensure server passcode is unset initially
    env.adminPasscode = '';

    const statusBefore = await fetch(`${baseUrl}/api/admin/status`).then(
      (r) => r.json() as Promise<{ adminClaimed: boolean; passcodeRequired: boolean; passcodeConfigured: boolean }>,
    );
    expect(statusBefore.adminClaimed).toBe(false);
    expect(statusBefore.passcodeRequired).toBe(true);
    expect(statusBefore.passcodeConfigured).toBe(false);

    // Reject claim when server ADMIN_PASSCODE is unconfigured
    const unconfiguredClaim = await fetch(`${baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin1@albayan.test',
        name: 'Initial Admin',
        password: 'StrongAdminPassword123!',
        passcode: 'any-passcode-attempt',
      }),
    });
    expect(unconfiguredClaim.status).toBe(503);

    // Configure strong ADMIN_PASSCODE (>= 12 chars)
    env.adminPasscode = 'SuperStrongBootstrapSecret!2026';

    // Reject wrong passcode
    const wrongPasscodeClaim = await fetch(`${baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin1@albayan.test',
        name: 'Initial Admin',
        password: 'StrongAdminPassword123!',
        passcode: 'wrong-passcode-1234',
      }),
    });
    expect(wrongPasscodeClaim.status).toBe(403);

    // Succeed with valid passcode
    const validClaim = await fetch(`${baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin1@albayan.test',
        name: 'Initial Admin',
        password: 'StrongAdminPassword123!',
        passcode: 'SuperStrongBootstrapSecret!2026',
      }),
    });
    expect(validClaim.status).toBe(201);
    const adminSession = (await validClaim.json()) as {
      token: string;
      user: { id: string; role: string };
    };
    expect(adminSession.user.role).toBe('ADMIN');
    expect(adminSession.token).toBeTruthy();

    // Duplicate claim must fail permanently even with valid passcode
    const duplicateClaim = await fetch(`${baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin2@albayan.test',
        name: 'Second Admin Attempt',
        password: 'StrongAdminPassword123!',
        passcode: 'SuperStrongBootstrapSecret!2026',
      }),
    });
    expect(duplicateClaim.status).toBe(403);

    // Status endpoint now shows adminClaimed: true
    const statusAfter = await fetch(`${baseUrl}/api/admin/status`).then(
      (r) => r.json() as Promise<{ adminClaimed: boolean }>,
    );
    expect(statusAfter.adminClaimed).toBe(true);

    // Authenticated admin can access stats and security events
    const statsRes = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Authorization: `Bearer ${adminSession.token}` },
    });
    expect(statsRes.status).toBe(200);

    const eventsRes = await fetch(`${baseUrl}/api/admin/security-events`, {
      headers: { Authorization: `Bearer ${adminSession.token}` },
    });
    expect(eventsRes.status).toBe(200);
    const eventsBody = (await eventsRes.json()) as { events: Array<{ eventType: string }> };
    expect(eventsBody.events.some((e) => e.eventType === 'ADMIN_CLAIMED')).toBe(true);

    // Admin cannot self-demote
    const selfDemote = await fetch(`${baseUrl}/api/admin/users/${adminSession.user.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminSession.token}`,
      },
      body: JSON.stringify({ role: 'USER' }),
    });
    expect(selfDemote.status).toBe(400);
  });
});
