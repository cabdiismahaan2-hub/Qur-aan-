import type { Request, Response, NextFunction } from 'express';
import { verifySessionToken } from '../services/authService.ts';
import { store } from '../db/store.ts';
import type { PublicUser } from '../../shared/types.ts';

export interface AuthenticatedRequest extends Request {
  authUser?: PublicUser;
  authToken?: string;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const verified = await verifySessionToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Invalid or expired session token' });
      return;
    }

    req.authUser = store.toPublicUser(verified.user);
    req.authToken = token;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (token) {
      const verified = await verifySessionToken(token);
      if (verified) {
        req.authUser = store.toPublicUser(verified.user);
        req.authToken = token;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (req.authUser.role !== 'ADMIN') {
    res.status(403).json({ error: 'Administrator privileges required' });
    return;
  }
  next();
}
