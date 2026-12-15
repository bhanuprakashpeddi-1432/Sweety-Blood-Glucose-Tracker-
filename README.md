# Sweety
A React glucose log with an Express API and PostgreSQL. Record up to four readings per day and review daily, month-to-date and previous-month reports.

![Desktop dashboard](screenshots/dashboard.png)

[Mobile screenshot](screenshots/mobile.png) · [Assignment and implementation plan](CHALLENGE.md)

## Quick start
Use Node.js 22.18 or newer with npm. Run from the project root.

```sh
npm ci
npm run seed
npm run dev
```

Open http://127.0.0.1:3000 and sign in with **demo@example.com** and **SweetyDemo26**, or create an account. Seed only a local demo database. The seed creates 42 days of synthetic data and skips an existing demo email.

With DATABASE_URL unset, Prisma uses embedded PostgreSQL via PGlite in .data/. Stop the server before running the seed again because this directory supports one process at a time. Switching database connections does not transfer records.

## PostgreSQL with Prisma
1. Create a database with `createdb sweety` using a PostgreSQL account that can create databases, or use an existing empty database.
2. Copy .env.example to .env. Set DATABASE_URL to `postgresql://USER:PASSWORD@localhost:5432/sweety`. The connecting role needs permission to create tables in the active schema.
3. Set JWT_SECRET to a private random string to keep sessions valid across restarts. Generate one with `node -p "require('crypto').randomBytes(32).toString('hex')"`. If omitted, the server generates an ephemeral key.
4. Optionally adjust PORT and TZ. With PostgreSQL running, execute the following commands from the project root.

```sh
npm ci
npm run db:deploy
npm run seed
npm run dev
```

Installation runs `prisma generate`. Deploy applies committed migrations to an empty or Prisma-managed database. Baseline existing non-Prisma schemas before deploying. Use `npm run db:studio` to inspect the local database. After changing prisma/schema.prisma, run `npx prisma migrate dev --name change_name` in a development database with shadow database access, then `npx prisma generate`. Keep .env private.

## Client and server
`npm run build` compiles client/ into dist/ with Vite. `npm start` serves the compiled UI and /api from Express on loopback. `npm run dev` does both. Rebuild after changing client code. Restart after changing server code. Production mode (NODE_ENV=production) requires HTTPS for session cookies.

## Tests
- `npm test` runs Node and Supertest against isolated in-memory PostgreSQL. Covers auth, ownership, invalid input, limits, edits, deletes and report boundaries.
- `npm run build` then `node smoke.mjs` uses installed Google Chrome through Playwright. It starts a temporary isolated server, exercises the UI and refreshes both screenshots.

## Notes
- Dates follow the server's Asia/Kolkata timezone by default. The previous month is relative to the selected day. The daily list stays on that day across report tabs.
- Morning (fasting), After breakfast, After lunch and After dinner are the only slots. Slot constraints and a unique user/date/slot key enforce the daily limit even with concurrent requests.
- Registration signs you in immediately. Passwords require eight characters and fit bcrypt's 72-byte limit. Sessions expire after 24 hours.
- With more time I would add per-user timezones, automated tests against standalone PostgreSQL, rate limiting and session revocation. This challenge demo uses synthetic data and has not been reviewed for clinical use.
