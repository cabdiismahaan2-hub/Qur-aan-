import crypto from 'crypto';
import { env } from '../config/env.ts';
import { store, type IDatabaseStore, type StoredUser } from '../db/store.ts';
import type { UserRole } from '../../shared/types.ts';

export interface TokenPayload {
  sub: string;
  role: UserRole;
  jti: string;
  tv: number;
  exp: number;
}

const SCRYPT_PARAMS: crypto.ScryptOptions = {
  N: 16384,
  r: 8,
  p: 1,
};

function getSessionSecret(): string {
  const secret = env.sessionSecret;
  if (!secret || (env.isProduction && secret.length < 32)) {
    throw new Error('SESSION_SECRET is missing or too weak for token operations.');
  }
  return secret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, SCRYPT_PARAMS).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64, SCRYPT_PARAMS);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

export function signSessionToken(user: StoredUser, ttlMs = 1000 * 60 * 60 * 24 * 7): string {
  const payload: TokenPayload = {
    sub: user.id,
    role: user.role,
    jti: crypto.randomUUID(),
    tv: user.tokenVersion,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyTokenSignatureAndShape(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (
      !payload.sub ||
      !payload.jti ||
      typeof payload.tv !== 'number' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= Date.now()
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function verifySessionToken(
  token: string,
  activeStore: IDatabaseStore = store,
): Promise<{ payload: TokenPayload; user: StoredUser } | null> {
  const payload = verifyTokenSignatureAndShape(token);
  if (!payload) return null;

  const revoked = await activeStore.isTokenRevoked(payload.jti);
  if (revoked) return null;

  const user = await activeStore.findUserById(payload.sub);
  if (!user || !user.isActive) return null;

  // Invalidate tokens issued prior to password change, reset, or suspension
  if (user.tokenVersion !== payload.tv) {
    return null;
  }

  return { payload, user };
}

export async function revokeSessionToken(
  token: string,
  activeStore: IDatabaseStore = store,
): Promise<void> {
  const payload = verifyTokenSignatureAndShape(token);
  if (!payload) return;
  await activeStore.revokeToken(payload.jti, payload.sub, new Date(payload.exp));
}

export async function generatePasswordResetToken(
  userId: string,
  activeStore: IDatabaseStore = store,
): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 30); // 30 minutes
  await activeStore.createResetToken(userId, tokenHash, expiresAt);
  return rawToken;
}

export function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}
