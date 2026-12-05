# Security Architecture

- **Password Hashing**: Uses Node's native `crypto.scryptSync` with 16-byte random per-user salt and constant-time `crypto.timingSafeEqual` verification.
- **Session & Token Authentication**: HMAC-SHA256 signed bearer tokens verified on every protected request; tokens are held strictly in client memory rather than `localStorage`.
- **Role-Based Access Control (RBAC)**: `/api/admin/*` endpoints verify `role === 'ADMIN'` server-side; users cannot self-elevate roles. First-run admin bootstrapping locks permanently once claimed.
- **HTTP Security Headers & CORS**: Configured via `helmet` (with `frameguard: false` only when embedded in preview iframes) and strict origin checking (`CORS_ORIGIN`).
- **Rate Limiting**: `express-rate-limit` protects `/api/auth` and general `/api` routes against brute-force and abuse.
- **Input Validation**: All request bodies and query parameters are validated with Zod (`shared/validation.ts`).
- **Parameterized Queries**: Prisma ORM and parameterized PostgreSQL queries prevent SQL injection.
