import crypto from 'crypto';

const isProduction = process.env.NODE_ENV === 'production';
const devFallbackSecret = crypto.createHash('sha256').update('albayan-dev-only-ephemeral-seed').digest('hex');

export function validateProductionEnv(): void {
  if (!isProduction) return;

  const errors: string[] = [];
  if (!process.env.DATABASE_URL?.trim()) {
    errors.push('DATABASE_URL is required in production.');
  }
  const sessionSecret = process.env.SESSION_SECRET?.trim() || '';
  if (sessionSecret.length < 32) {
    errors.push('SESSION_SECRET must be set to at least 32 characters in production.');
  }
  if (errors.length > 0) {
    throw new Error(`Fatal production configuration error:\n- ${errors.join('\n- ')}`);
  }
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  databaseUrl: process.env.DATABASE_URL?.trim() || '',
  sessionSecret: process.env.SESSION_SECRET?.trim() || (isProduction ? '' : devFallbackSecret),
  corsOrigin: process.env.CORS_ORIGIN?.trim() || '',
  appUrl: process.env.APP_URL?.trim() || '',
  appBaseUrl: process.env.APP_BASE_URL?.trim() || process.env.APP_URL?.trim() || 'http://localhost:3000',
  adminPasscode: process.env.ADMIN_PASSCODE?.trim() || '',
  emailHost: process.env.EMAIL_HOST?.trim() || '',
  emailPort: Number(process.env.EMAIL_PORT || 587),
  emailUser: process.env.EMAIL_USER?.trim() || '',
  emailPassword: process.env.EMAIL_PASSWORD?.trim() || '',
  emailFrom: process.env.EMAIL_FROM?.trim() || '',
  isProduction,
};
