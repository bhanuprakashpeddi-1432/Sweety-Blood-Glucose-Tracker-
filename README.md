# Sweety · Blood glucose journal

Sweety lets patients record up to four glucose readings per day, review trends and see which doctors can read their reports. Doctors can view assigned journals without changing entries.

**[Download the captioned demo (MP4, 2 min 36 sec)](https://raw.githubusercontent.com/bhanuprakashpeddi-1432/Sweety-Blood-Glucose-Tracker-/main/Sweety-Demo.mp4)** · [Open the video on GitHub](Sweety-Demo.mp4)

| Time | What to look for |
| --- | --- |
| 0:03 | Registration and an empty journal |
| 0:17 | Validation, saving readings and the four-slot limit |
| 1:00 | Editing, deleting and reviewing daily history |
| 1:32 | Asha’s My Doctor section, monthly charts and daily averages |
| 2:07 | Dr Rao’s sign-in and read-only reports for an assigned patient |

All data in the video and screenshots is synthetic.

![Asha’s daily journal with three readings, a daily summary and Dr Rao listed under My Doctor](screenshots/assigned.png)

Built with React, Vite, Express, Prisma and PostgreSQL. Redis caches reports and BullMQ schedules daily reminder logs.

[Quick start](#quick-start-without-docker) · [Docker Compose](#docker-compose) · [Mobile and report screenshots](#using-sweety) · [Assignment](CHALLENGE.md)

### Local demo accounts

| Account | Email | Password | Access |
| --- | --- | --- | --- |
| Maya | `demo@example.com` | `SweetyDemo26` | Personal journal |
| Asha | `patient@example.com` | `PatientDemo26` | Personal journal shared with Dr Rao |
| Dr Rao | `doctor@example.com` | `DoctorDemo26` | Asha’s reports only |

Run the seed on a local demo database only. It preserves existing accounts and creates the assigned pair only when both emails are unused. Use separate browser profiles to compare patient and doctor views.

## Docker Compose

Run these commands in the project root with Docker running. Compose starts a separate PostgreSQL 16 database and a private Redis 7 service and applies the Prisma migration before serving the app.

```sh
docker compose up --build -d
docker compose exec app npm run seed
```

Open [Sweety on port 3001](http://127.0.0.1:3001/login) with the demo credentials above. If the app is still migrating, check `docker compose logs app` and retry the seed once startup completes. Use `docker compose down` to stop the stack and keep the named database volume. The database has no published host port. The default database password is for local demos only. Set COMPOSE_DB_PASSWORD to a random alphanumeric value before first startup to override it. Compose generates a fresh app session key at each startup.

To run alongside an older Compose stack, set `COMPOSE_APP_PORT=3010` in your shell and use `docker compose -p sweety-bonuses` for both commands. Open [the second stack](http://127.0.0.1:3010/login).

## Quick start without Docker
Use Node.js 22.18 or newer with npm. Run from the project root with DATABASE_URL unset. For an existing PostgreSQL installation, use the migration steps below before starting the updated app.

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

## Using Sweety

Create an account at `/register` or sign in at `/login`. The journal at `/dashboard` restores your session on reload.

| Sign in | Create an account |
| --- | --- |
| ![Sign-in page](screenshots/login.png) | ![Registration page](screenshots/register.png) |

### Log a reading

Choose a date and select **Add reading**. Enter a whole number from 40 to 600 mg/dl, check the time slot and save. The progress indicator counts the slots filled for that date. Use the pencil to edit a reading or the trash icon to delete it after confirmation.

| Daily journal | Add a reading |
| --- | --- |
| <img src="screenshots/mobile.png" width="320" alt="Mobile journal with three of four slots logged"> | <img src="screenshots/editor.png" width="320" alt="Reading form with date, time slot and glucose value"> |

[View the desktop journal without an assigned doctor](screenshots/dashboard.png)

### Review reports

**Daily** covers the selected date. **Month to date** starts on the first of that month and ends on the selected date. **Previous month** covers the entire preceding calendar month.

The summary averages all readings in the period. Each chart point represents a single day's average in mg/dl. Missing days break the line. Expand **View daily values** for a keyboard-accessible table of dates and averages.

![Month-to-date report with a point for each logged day](screenshots/monthly.png)

[View the expanded daily values table](screenshots/daily-values.png)

### My Doctor

Below the daily readings, patients can see each assigned doctor's name, email and read-only access status. If no one is assigned, the journal shows “No doctor assigned yet.” The list refreshes on focus and every minute while the tab is visible.

| Patient view on mobile | Doctor view on mobile |
| --- | --- |
| <img src="screenshots/assigned-mobile.png" width="320" alt="Asha’s journal listing Dr Rao under My Doctor"> | <img src="screenshots/doctor-mobile.png" width="320" alt="Dr Rao’s read-only report for Asha"> |

### Doctor access

Doctors choose an assigned patient and can review daily readings, month-to-date and previous-month results without editing entries. Public registration always creates a patient. A trusted database administrator manages doctor roles and assignments through Prisma Studio. Set the designated clinician account's role to `doctor`, then create an Assignment linking that doctor's ID to a patient ID. Delete the assignment to revoke future requests. The API checks the assignment before every cache lookup.

![Read-only doctor report](screenshots/doctor.png)

## Bonus APIs and background jobs

- `GET /api/readings?page=1&limit=20` returns the signed-in patient's history ordered by descending day and slot. Supply either parameter to enable pagination. Page numbers start at 1 and limits range from 1 to 100. The response includes `page`, `limit`, `total`, `totalPages` and `readings`. An optional `date=YYYY-MM-DD` restricts history to one day. Omitting both pagination parameters preserves the original journal response.
- `GET /api/me/doctors` returns only the names and emails of the signed-in patient’s assigned doctors.
- `GET /api/patients` lists assigned patients for the signed-in doctor. `GET /api/patients/:patientId/reports?date=YYYY-MM-DD` returns the selected patient's readings and three summaries.
- Compose connects Redis automatically. For standalone development set `REDIS_URL` to a private instance such as `redis://127.0.0.1:6379`. Without it, reports come directly from PostgreSQL and the reminder worker is disabled. Use a separate Redis instance per environment because each worker shares the queue with its own app database.
- Redis stores reports for up to five minutes. A database trigger rotates the patient's cache version on each insert, update or delete, including during outages. Old keys become unreachable immediately and expire automatically. Keep Redis private because reports contain glucose readings.
- BullMQ runs inside the server and schedules a check at 20:00 in the configured `TZ`. Each patient with fewer than four readings gets a reminder log containing only their internal ID and day. View it with `docker compose logs app`. No email, SMS or push notification is sent.

## Tests
- `npm test` runs the API suite and React Testing Library form tests. Run them separately with `npm run test:api` and `npm run test:ui`. The API suite uses isolated in-memory PostgreSQL, an in-memory cache and the reminder function by default.
- Set `TEST_REDIS_URL` to a dedicated test Redis instance before running `npm test` to exercise Redis and run an immediate BullMQ job in a unique test queue. The suite checks cache hits, offline changes, assignment revocation, pagination, validation and ownership.
- Run `npm run build` then `node smoke.mjs` with Google Chrome installed. Playwright starts a temporary isolated server, checks the journal and report flows, and refreshes all eleven screenshots in `screenshots/`.

## Notes
- Dates follow the server's Asia/Kolkata timezone by default. The previous month is relative to the selected day. The daily list stays on that day across report tabs.
- Morning (fasting), After breakfast, After lunch and After dinner are the only slots. Slot constraints and a unique user/date/slot key enforce the daily limit even with concurrent requests.
- Registration signs you in immediately. Passwords require eight characters and fit bcrypt's 72-byte limit. Sessions expire after 24 hours.
- With more time I would add per-user timezones, automated tests against standalone PostgreSQL, rate limiting and session revocation. This challenge demo uses synthetic data and has not been reviewed for clinical use.
