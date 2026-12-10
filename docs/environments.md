# Environments

| | Cloudflare Pages project | URL | Purpose |
|---|---|---|---|
| Production | `israelevitz-design` | https://israelevitz-design.pages.dev | Address given to the agency for Google Ads. Interior design landing live since 2026-12-08. |
| Landing 2 | `israelevitz-architect` | https://israelevitz-architect.pages.dev (production, `main`); review: https://preview.israelevitz-architect.pages.dev | Licensed-architect / permit landing. In production since 2026-12-09. |
| Working | `lp-preview-j5v1` | https://lp-preview-j5v1.pages.dev | All development and previews. Includes the review layer. |

## Working project

- Built with `PUBLIC_REVIEW=1` (review dock, comments, design switcher are compiled in).
- D1 binding `DB` → `lp-preview-j5v1-db` (review comments; test leads later).
  Migrations: `db/migrations/preview/`.
- Pages env (secrets are set in Cloudflare, never in the repo):
  - `REVIEW_ENABLED=1`
  - `REVIEW_CODES` — `code:org` pairs (`koranga`, `client`), 6 digits each
  - `REVIEW_SECRET` — HMAC key for review sessions
- Open any page with `?review` (or just use the dock) → login with name + access code.

## Production project

- Built without `PUBLIC_REVIEW`: no review code ships. `/api/review/*` returns 404.
- The root address serves the landing itself (`/a/` serves the same page).
- D1 binding `DB` → `lp-preview-j5v1-db` (shared with the working project: the account is at
  its D1 database limit). Leads carry `landing`; test leads must be deleted after QA.
- Pages env: `LANDING_ID=design`; secrets `LEADS_SECRET`, `IP_SALT`, `LEADS_USERS` (`owner`, `agency`).
- Lead e-mails: `MAIL_PROVIDER=resend`, `MAIL_FROM=ישראלביץ אדריכלים - פניות <leads@mail.kesem3d.com>`
  (a domain already verified in the Resend account; the client does not add DNS records),
  `LEAD_EMAIL_TO=limor@israelevitz.com`; secret `RESEND_API_KEY` is a send-only key limited to
  that domain.
- Google Ads (production build only; defaults in `src/config.ts`): account AW-18450488791,
  lead conversion `pTyMCK_y5MMdENe78N1E` on /thank-you/ once per lead (transaction_id = lead id),
  WhatsApp conversion `lCMbCLPU5scdENe78N1E` (1 ILS). gtag.js loads on first interaction
  (or 3.5 s after load) on landing pages, at once on /thank-you/.

```
# production (only on an explicit release command)
cd sites/design
SITE_URL=https://israelevitz-design.pages.dev npx astro build --outDir <out>
npx wrangler pages deploy <out> --project-name israelevitz-design --branch main
```

## Copy to the agency leads panel (both landings, production)

Since 2026-12-10 every lead and WhatsApp click is also copied to the agency's shared panel
https://koranga-leads.pages.dev (repo Oleg2v/leads-hub, client `israelevitz`; the landing shows as
"עיצוב פנים" / "אדריכל מורשה היתר" there). The label follows the row's `landing` field: the copy always
carries the landing's permanent address (`LANDING_URL` in `functions/_lib/hub.ts`), whatever host the
page was opened on, so a custom domain added later does not change it. The copy runs after the visitor already has the answer
(`functions/_lib/hub.ts`); the row here, Limor's e-mail and the Google Ads conversions are unchanged.
The hub sends no e-mail of its own for this client.

- Production env of both projects: `HUB_URL=https://koranga-leads.pages.dev`, secret `HUB_API_KEY`
  (the client's key from the hub admin page). Without them (preview, working project) nothing is copied.
- Result per row in `hub_status` (migration `db/migrations/leads/0002_hub_status.sql`): `sent`,
  `duplicate`, `failed:<why>`; `test:` prefix for test traffic; NULL = not copied. Rows left `failed:`
  are copied later with `scripts/israelevitz-sync.sql` in the hub repo (no duplicates).
- Test mode: a request carrying the cookie `lp_test=<LEAD_TEST_KEY>` (secret, production only) is a
  test. Its e-mail goes to `TEST_EMAIL_TO` (`delivered@resend.dev`, never to Limor) with a `[בדיקה]`
  subject, and the hub stores it marked as a test. Delete test rows after QA (landing tables and hub).
- After a production deploy wait a minute before a test lead: for a few seconds some requests are
  still served by the previous version, which knows no test mode and e-mails Limor.
- WhatsApp clicks: a repeat tap from the same device (IP + browser, hashed) on the same landing within
  10 seconds of the last recorded click is not recorded again (`/api/track`). This applies to the old panel
  too, since both read the same table. The Google Ads WhatsApp conversion fires in the browser and is unchanged.
- The old panel `/leads/` keeps working until the owner says to switch it off. Status and note edits
  made there are not copied; at switch-off run `scripts/israelevitz-status-sync.sql` in the hub repo.

## Deploy

```
# working
cd sites/design
PUBLIC_REVIEW=1 SITE_URL=https://lp-preview-j5v1.pages.dev npx astro build
npx wrangler pages deploy dist --project-name lp-preview-j5v1 --branch main
```

## Landing 2 project (`israelevitz-architect`)

- Production branch `main` → https://israelevitz-architect.pages.dev (released 2026-12-09; `noindex, nofollow`
  and robots.txt exactly as on landing 1). Preview branch `preview`
  → https://preview.israelevitz-architect.pages.dev (built with `PUBLIC_REVIEW=1`: no Google Ads tags,
  `noindex`).
- D1 binding `DB` → the same shared database; leads and clicks carry `landing=architect`, so the
  leads panel of either landing shows both, with a landing filter.
- Both production and preview env are configured: `LANDING_ID=architect`, `MAIL_PROVIDER=resend`,
  the same `MAIL_FROM`; secrets `LEADS_SECRET`, `IP_SALT`, `LEADS_USERS`, `RESEND_API_KEY`
  (its own send-only key limited to the mail domain).
- `LEAD_EMAIL_TO`: production `limor@israelevitz.com`; preview `delivered@resend.dev` (Resend test inbox).
- Google Ads: same account and conversion actions as landing 1 (production build only; gtag.js loads
  lazily, on first interaction or after 3.5 s). The lead conversion is shared with landing 1 for now:
  when the agency sends a separate label for this landing, replace `conversionLabel` in
  `sites/architect/src/config.ts` and redeploy production.
- Production deploy:
  `SITE_URL=https://israelevitz-architect.pages.dev npx astro build --outDir <dir>`, then
  `wrangler pages deploy <dir> --project-name israelevitz-architect --branch main`.
