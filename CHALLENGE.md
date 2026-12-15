# Sweety – Blood Glucose Tracker
Received 15 December 2026. Three days, estimated 10–15 hours. Fresher assignment. Prioritize working features, clean code, validation and meaningful tests. Document assumptions in README.

## Implementation plan and acceptance criteria
1. Set up Node.js, Express, PostgreSQL and React. Register by name, email and password. Hash with bcrypt. Log in and isolate each user's data.
2. Add, view, edit and delete dated readings in mg/dl. Show clear errors for missing values, non-integers, values outside 40–600, future dates, duplicate daily slots and attempts beyond four per day. Slots are Morning (fasting), After breakfast, After lunch and After dinner.
3. Report high, low, average (one decimal) and count, with friendly empty states. For 15 Oct 2026, daily lists slots on Oct 15, month-to-date covers Oct 1–15 and monthly covers Sep 1–30.
4. Connect the React interface, seed a demo account, test and capture screenshots or a 2–3 minute video.
5. Prepare regular Git commits, public GitHub link, .env.example without secrets and README covering installation, DB, server, client, tests, assumptions and improvements.

Optional after core features work: GET /readings pagination (?page=1&limit=20), monthly line chart, Docker Compose, React Testing Library form tests, invalidated Redis report cache, BullMQ reminders for incomplete days, assigned-patient doctor reports.
