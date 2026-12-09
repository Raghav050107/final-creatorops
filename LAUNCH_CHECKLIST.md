# Launch checklist

A 22-point pre-launch review, last run on 8 December 2026. Each check was
tested against the running app (API, dev server and a production-mode run),
not only read in the code. It is a starting list, not proof that the app is
safe.

| # | Check | Result | How it holds / what was tested |
|---|-------|--------|-------------------------------|
| 1 | API keys stay on the server | Fixed | The YouTube key used to be typed into the browser and sent from it. Views are now looked up by `GET /api/youtube/video-stats` with `YOUTUBE_API_KEY` on the server. The production bundle contains no Google API call or key. |
| 2 | A signed-in user sees only their own data | Pass | Every query is scoped to the user's agency. A second agency could not read or edit the first agency's creators (404). |
| 3 | Never trust prices from the browser | Pass | Deal values and cuts are range-checked on the server (negative value or cut over 100% → 400). Invoice numbers are issued by the server and ignore any number the browser sends. |
| 4 | Debug mode off in production | Fixed | Demo shortcuts were keyed to a setting `.env` could switch on in a production build. They now depend on the build mode, and the production bundle has no demo login, test accounts or source maps. |
| 5 | Validate every form on the server | Pass | Each route accepts only listed fields with type, length and format checks. Wrong types, bad emails and `javascript:` links → 400. |
| 6 | Hide `.env` and secret files from the web | Fixed | The API never served them. The Vite dev server did serve `data/creatorops_db.json` (with password hashes) and server code; `vite.config.ts` now blocks `data/`, `server/`, `.env*`, `.git` and key files (403). |
| 7 | Hash passwords | Pass | bcrypt, cost 12. Every stored password is a hash. |
| 8 | Whole app over HTTPS | Fixed | In production, plain-HTTP requests behind the host's proxy are redirected to HTTPS (301; writes get 403). HSTS is sent for a year. Render and Netlify provide the certificates. |
| 9 | Rate-limit sign-in and password reset | Fixed | Limits are counted in the database (table `creatorops_rate_limits`, hashed keys only), so every Vercel instance shares them; tested across two separate instances. Sign-in (per IP and per account), sign-up, password and email changes, and pairing codes are limited (429 after the limit). There is no email-based password reset to limit. |
| 10 | Lock CORS to your own site | Pass | Only origins in `CORS_ORIGINS` get CORS headers; writes from other origins are refused (403). |
| 11 | Timeouts on external calls | Fixed | YouTube lookups time out after 8 s, database connections after 10 s and queries after 15 s, browser requests after 20 s; the server drops stalled clients after 30 s. |
| 12 | Never log tokens or passwords | Fixed | Production used to print a generated admin password to the log. It no longer creates one. Request logs record method, path and status only; the YouTube key is never logged. |
| 13 | Skeleton while content loads | Fixed | A placeholder in the shape of the app replaces the "Loading workspace" text. |
| 14 | Modern image formats | Pass | The app's own images are SVG. Photos come from links (Unsplash URLs use `auto=format`, which serves WebP/AVIF). There is no image upload to convert. |
| 15 | Paginate long lists | Fixed | Pipeline columns, reports and completed-deal lists show 20 at a time and creator deal tables 10, with "Show more". Tested with 25 deals in one column. |
| 16 | Move slow work off the request | Pass | No request sends email or does batch work. The slowest step is password hashing at sign-in (about 0.2 s), which has to happen in the request. |
| 17 | Lazy-load images below the fold | Fixed | Every image except the header avatar has `loading="lazy"` and `decoding="async"`. |
| 18 | Remove test accounts and debug flags | Fixed | A fresh production database used to be seeded with the demo agency, sample deals and two test accounts. It now starts empty; the owner signs up with "Create an agency". Demo data exists only locally. |
| 19 | No stack traces on error pages | Pass | Errors return a short JSON message; malformed JSON gives "Request body is not valid JSON". The UI error screen shows no error details. |
| 20 | Cap upload size and type | Pass | Requests are JSON only, at most 100 KB (413 above that; other content types are refused). There are no file uploads. |
| 21 | Directory listing off | Pass | `/assets/`, `/data/` and `/api/` return the app, 403 or JSON, never a file list. |
| 22 | Test the checks and report | Done | This file. 42 checklist probes and the 95-check security suite pass. |

## Also fixed

Second audit (8 December 2026):

- The agency cut was added twice (a 15% cut counted as 30%) in Overview,
  Revenue, roster statements and payout invoices, so invoices underpaid
  creators. Every screen now uses one cut.
- "Schedule a deliverable" on deal cards did nothing; it now opens the dialog
  for that deal.
- Calendar files did not escape semicolons in titles.
- Note times were formatted on the server (UTC on Vercel); they now show in
  the reader's time zone.
- The overdue digest now opens a draft in the user's email app instead of
  a button that sent nothing.
- Empty new workspaces show clear first steps; every form field and button
  has an accessible name.
- Five vulnerable server dependencies (one critical) and several build-tool
  ones were updated; `pnpm audit` reports none.
- Added a page description, link-preview image, `robots.txt`, `sitemap.xml`,
  `favicon.ico`, app icons and a web manifest. If the site moves to its own
  domain, update the address in `index.html`, `public/robots.txt` and
  `public/sitemap.xml`, and set `APP_URL` in Vercel.
- Forgot password sends a one-time reset link (30 minutes, single use, only a
  hash stored, same reply for unknown emails, signs out other sessions). It
  needs `RESEND_API_KEY` (and `MAIL_FROM` once a domain is verified in Resend)
  in Vercel's environment variables; until then the form says email isn't set up.

First audit:

- When no YouTube key was set, the "sync views" button used to make up view,
  like and comment counts from the video ID and save them as real numbers,
  which then appeared in reports. It now says the lookup isn't set up, and
  nothing is saved.

## Still open

- Sign-in tokens are kept in the browser's local storage. That is common, but a
  script injected into the page could read them. The strict Content Security
  Policy is the main defence.
- Older commits still contain a copy of the database with password hashes.
  Change the admin password once the live site is up.

## Re-running the checks

Start the API (`pnpm server`) and the dev server (`pnpm dev`), then sign in as
`admin@unseenhours.com` / `admin123` locally and repeat the probes in the table.
To try production behaviour locally, run the API with `NODE_ENV=production`,
`JWT_SECRET` set and `DATA_FILE` pointing at a scratch file.
