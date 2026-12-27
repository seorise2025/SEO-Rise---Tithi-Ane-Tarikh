# Tithi and Tarikh

A Gujarati panchang with its own calculation, a Postgres database, sign in and an AI helper.

## What is in here

| Part | Files |
| --- | --- |
| Calculation | `engine.js`, `festivals.js`, `data.js`, `astronomy.browser.min.js` (MIT) |
| Sources and methods | `sources.js`, shown in the app under Sources and science |
| AI tools and instructions | `tools.js`. The AI gets every date from these seven tools |
| Kundli, matching, tithi finder | `kundli.js` |
| Slow sums off the screen thread | `work.js` |
| Privacy and terms | `legal.js` |
| App | `index.html`, `app.css`, `app.js`, `cloud.js`, `sw.js` (offline), `app.webmanifest`, `icons/` |
| Server | `server/index.mjs` (pages and API), `server/ai.mjs` (Claude) |
| Database | `db/schema.sql`, `db/seed.mjs` |

The app launches as a claude.ai artifact. There it needs no server, no database and no API key: each visitor uses their own Claude account for the AI. The server and database are for running it on your own site later.

## Before launch

The owner and contact email are in `legal.js`. They show on the privacy and terms pages.

## Run it on your own site

1. The Supabase project in `.env.example` exists. Its tables, sources, rules and cities are in place, so step 4 only needs the seed line. Turn on email sign in. In the email templates for Magic Link and Confirm signup, show `{{ .Token }}` so people get a code. Use your own SMTP server before launch.
2. Use asymmetric JWT signing keys in Supabase (ES256 or RS256). The server reads the public keys and never needs the secret.
3. Copy `.env.example` to `.env` and fill it in. On a host, use its secret settings instead.
4. Create the tables and fill them:

   ```bash
   node --env-file=.env db/apply.mjs
   ```

   ```bash
   node --env-file=.env db/seed.mjs 2027 2029
   ```

5. Start it, or deploy the `Dockerfile` to any host that runs containers:

   ```bash
   node --env-file=.env server/index.mjs
   ```

One year for all 65 cities takes about 50 MB. The app does not need these rows to show dates, only `/api/day` reads them.

Run the seed again each year, and after any change to a rule. It replaces the years it is given.

## Tests

`npm test` needs an empty Postgres in `TEST_DATABASE_URL`. Never point it at the live database.

## Limits

- Plans live in the `plans` table: Free has 10 AI questions a month, Plus has 150. Change the numbers there.
- `AI_DAILY_LIMIT` stops AI spending for the whole app for the rest of the day.
- A paid plan is a row in `subscriptions` with `paid_until`. No payment provider is connected yet. Its webhook should write that row after checking the signature.

## Status

- The muhurat and festival rules have not been reviewed by a pandit yet. The app says so. After a review, fill `review` in `sources.js`.
- Mundan and Janoi dates have not been compared with any published list.

## Owner

Copyright 2026 SEO Rise. All rights reserved. See `LICENSE`. Parts made by others keep their own licence.
