# Deployment Guide (GitHub & Railway)

## 1. Required Environment Variables on Railway

Configure these variables in your Railway Web Service before deploying:

- `NODE_ENV`: `production`
- `PORT`: `3000` (or Railway's injected `$PORT`)
- `DATABASE_URL`: PostgreSQL connection string from your Railway PostgreSQL plugin (`${{Postgres.DATABASE_URL}}`)
- `SESSION_SECRET`: 64-character cryptographically random hex string (minimum 32 chars required)
- `ADMIN_PASSCODE`: Strong secret (minimum 12 characters; mandatory in production until the initial admin account is claimed)
- `APP_BASE_URL`: Your public Railway URL (e.g. `https://albayan-quran.up.railway.app`)
- `CORS_ORIGIN`: Comma-separated allowed frontend origins (e.g. `https://albayan-quran.up.railway.app`)
- `EMAIL_HOST`: SMTP host (e.g. `smtp.resend.com` or `smtp.gmail.com`)
- `EMAIL_PORT`: SMTP port (`587` for STARTTLS or `465` for SMTPS)
- `EMAIL_USER`: SMTP username
- `EMAIL_PASSWORD`: SMTP password / app secret
- `EMAIL_FROM`: Sender address (e.g. `"Al-Bayan Quran <no-reply@yourdomain.com>"`)

## 2. Database Migration & Seeding (Safe, Non-Destructive)

**Never run `prisma migrate reset` or `prisma db push --force-reset` against production.**

Run these safe, idempotent commands against your live PostgreSQL database:

```bash
npx prisma generate
npx prisma migrate deploy
npm run db:seed
```

If you have legacy data in `backend/data/store.json`, import it once safely into PostgreSQL:

```bash
npm run db:import-json
```

## 3. Build & Start Commands (Railway)

- **Build command**: `npx prisma generate && npm run build`
- **Pre-deploy / Start command**: `npx prisma migrate deploy && npm run db:seed && npm start`

## 4. Health Check

Configure Railway's Healthcheck Path to `/api/health`.
`/api/health` runs a live `SELECT 1` query against PostgreSQL and returns HTTP `200` only when PostgreSQL is connected (`503` otherwise).
