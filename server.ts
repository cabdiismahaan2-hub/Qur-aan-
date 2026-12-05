import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createApp } from './backend/app.ts';
import { env, validateProductionEnv } from './backend/config/env.ts';
import { store } from './backend/db/store.ts';

async function verifyStartupSafety(): Promise<void> {
  if (env.isProduction) {
    validateProductionEnv();

    const health = await store.checkDatabaseHealth();
    if (!health.healthy || health.mode !== 'postgresql') {
      throw new Error('Fatal startup error: PostgreSQL database connection failed.');
    }

    const adminExists = await store.hasAdmin();
    if (!adminExists && env.adminPasscode.length < 12) {
      throw new Error(
        'Fatal startup error: ADMIN_PASSCODE (minimum 12 characters) is required in production until initial administrator setup is complete.',
      );
    }

    await store.ensureReferenceCatalogSeeded();
  }
}

async function startServer() {
  await verifyStartupSafety();
  const app = createApp();

  if (!env.isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(
      `Al-Bayan Holy Quran server running at http://0.0.0.0:${env.port} (${env.nodeEnv}, storage=${store.getMode()})`,
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
