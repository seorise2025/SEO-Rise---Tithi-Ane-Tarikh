# Tithi ane Tarikh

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
| Server | `server/index.mjs` (site and API), `server/ai.mjs` (Claude) |
| Search pages | `server/site.mjs` (home, features, pricing, about, contact), `site.css`, `site.js`, `shots/`, `server/pages.mjs`, `server/export.mjs`, `server/festivals.mjs` (festival text), `pages.css`, `pages.js`, `icons/share.jpg` |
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

## Search pages

The app lives behind `#` links, which search engines read as one page. So the server also makes plain HTML pages in English and, under `/gu`, in Gujarati. They use the same engine as the app, so a date cannot differ.

- `/guide` lists them all. `/sitemap.xml`, `/robots.txt` and `/llms.txt` are made by the server.
- Set `SITE_URL` to your public address. Without it, the address in the request is used.
- Verify the site in Google Search Console and Bing Webmaster Tools (`GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`), then send both the sitemap.
- About 180 pages ask to be indexed. The rest work but say `noindex`. Add more in small batches, by adding cities to `EN` and `GU` in `server/pages.mjs`, once the first ones get visits.
- From November the pages move on to the next year by themselves.
- Change `REV` in `server/pages.mjs` when you change page text. It is the date shown on pages that do not change daily.

## Free website on GitHub Pages

`server/export.mjs` writes the app and all search pages as plain files. `.github/workflows/website.yml` builds them on each push to `main` and six times a day, soon after midnight in India, Dubai, the UK and the US east coast. It does nothing while Pages is off.

1. Settings, Pages, Source: **GitHub Actions**.
2. Optional: set your own domain on the same page before you tell search engines. On a `github.io` folder address, `robots.txt` and `llms.txt` are not at the root, so crawlers do not read them.
3. Actions, Website, **Run workflow**.
4. Optional: add `GOOGLE_SITE_VERIFICATION` and `BING_SITE_VERIFICATION` under Settings, Secrets and variables, Actions, Variables.

The website is at `/` and the app is at `/app`. There is no AI there. The contact form saves to the `enquiries` table in Supabase: read it in Table Editor and tick `done` when you have replied.

Sign in is built but off, so family dates stay on the visitor's device. To switch it on, first connect your own SMTP server in Supabase, because its built-in email only reaches your own team. Then add the repository variable `ACCOUNTS` with the value `on` and run the workflow.
 GitHub pauses timed runs after 60 days without a change to the repository. If that happens, open Actions, Website and turn it on again. Until then, "today" pages show a note that they are from another day.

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
