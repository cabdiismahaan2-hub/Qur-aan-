import crypto from 'crypto';

const runtimeSessionSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  databaseUrl: process.env.DATABASE_URL?.trim() || '',
  sessionSecret: process.env.SESSION_SECRET?.trim() || runtimeSessionSecret,
  corsOrigin: process.env.CORS_ORIGIN?.trim() || '',
  appUrl: process.env.APP_URL?.trim() || '',
  adminPasscode: process.env.ADMIN_PASSCODE?.trim() || '',
  isProduction: process.env.NODE_ENV === 'production',
};
