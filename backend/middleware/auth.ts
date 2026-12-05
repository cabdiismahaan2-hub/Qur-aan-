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

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token' });
    return;
  }
  const user = store.findUserById(payload.sub);
  if (!user || !user.isActive) {
    res.status(401).json({ error: 'Account unavailable' });
    return;
  }
  req.authUser = store.toPublicUser(user);
  req.authToken = token;
  next();
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const user = store.findUserById(payload.sub);
      if (user && user.isActive) {
        req.authUser = store.toPublicUser(user);
        req.authToken = token;
      }
    }
  }
  next();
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
