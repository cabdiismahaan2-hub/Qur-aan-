# Deployment Guide (GitHub & Railway)

## 1. Environment Variables

Configure the following environment variables in Railway (or `.env` locally):

- `PORT`: `3000`
- `NODE_ENV`: `production`
- `DATABASE_URL`: PostgreSQL connection string provided by Railway Postgres service
- `SESSION_SECRET`: 64-character cryptographically random hex string
- `CORS_ORIGIN`: Your deployed frontend origin URL (e.g. `https://your-app.up.railway.app`)
- `ADMIN_PASSCODE` *(optional)*: Initial admin setup passcode

## 2. Database Migration & Seeding

```bash
npx prisma generate
npx prisma migrate deploy
npx tsx database/seed.ts
```

## 3. Build & Start Commands

- **Build command**: `npm run build`
- **Start command**: `npm start`

## 4. Health Check

Configure Railway's health check path to `/api/health`.
