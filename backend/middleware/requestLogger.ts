import type { Request, Response, NextFunction } from 'express';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  res.on('finish', () => {
    if (req.path.startsWith('/api')) {
      const durationMs = Date.now() - start;
      const safePath = req.path;
      console.log(
        JSON.stringify({
          level: res.statusCode >= 500 ? 'error' : 'info',
          method: req.method,
          path: safePath,
          status: res.statusCode,
          durationMs,
          timestamp: new Date().toISOString(),
        }),
      );
    }
  });
  next();
}
