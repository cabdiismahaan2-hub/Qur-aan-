import type { Request, Response, NextFunction } from 'express';
import { store } from '../db/store.ts';
import type { AuthenticatedRequest } from './auth.ts';
import { env } from '../config/env.ts';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const status = err instanceof HttpError ? err.status : 500;
  const message =
    err instanceof HttpError
      ? err.message
      : env.isProduction
        ? 'An internal server error occurred.'
        : err instanceof Error
          ? err.message
          : 'Unknown server error';

  const authReq = req as AuthenticatedRequest;
  if (status >= 500) {
    console.error(`[API Error] ${req.method} ${req.originalUrl}:`, err);
  }
  store.recordError({
    method: req.method,
    path: req.originalUrl,
    status,
    message,
    userId: authReq.authUser?.id || null,
  });

  res.status(status).json({ error: message });
}
