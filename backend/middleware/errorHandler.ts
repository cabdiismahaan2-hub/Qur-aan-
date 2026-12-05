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

function isMalformedJsonError(err: unknown): boolean {
  if (!(err instanceof SyntaxError)) return false;
  const typed = err as SyntaxError & { type?: string; status?: number };
  return typed.type === 'entity.parse.failed' || typed.status === 400 || 'body' in typed;
}

function isPayloadTooLargeError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const typed = err as { type?: string; status?: number };
  return typed.type === 'entity.too.large' || typed.status === 413;
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  let status = 500;
  let message = 'An internal server error occurred.';

  if (err instanceof HttpError) {
    status = err.status;
    message = err.message;
  } else if (isMalformedJsonError(err)) {
    status = 400;
    message = 'Malformed JSON request body.';
  } else if (isPayloadTooLargeError(err)) {
    status = 413;
    message = 'Request body exceeds maximum allowed size.';
  } else if (!env.isProduction && err instanceof Error) {
    message = err.message;
  }

  const authReq = req as AuthenticatedRequest;
  const safePath = req.path || req.originalUrl.split('?')[0];

  if (status >= 500) {
    console.error(`[API Error] ${req.method} ${safePath} (${status}):`, err instanceof Error ? err.message : 'Unknown error');
  }

  void store
    .recordError({
      method: req.method,
      path: safePath,
      status,
      message,
      userId: authReq.authUser?.id || null,
    })
    .catch(() => {
      // Avoid cascading failure if DB is unavailable
    });

  res.status(status).json({ error: message });
}
