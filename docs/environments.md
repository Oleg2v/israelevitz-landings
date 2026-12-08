# Environments

| | Cloudflare Pages project | URL | Purpose |
|---|---|---|---|
| Production | `israelevitz-design` | https://israelevitz-design.pages.dev | Address given to the agency for Google Ads. Interior design landing live since 2026-12-08. |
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
- Lead e-mails: `MAIL_PROVIDER=resend`, `MAIL_FROM=ישראלביץ אדריכלים <leads@israelevitz.com>`,
  `LEAD_EMAIL_TO=limor@israelevitz.com`; secret `RESEND_API_KEY` is a send-only key limited to the
  israelevitz.com domain (Resend, region eu-west-1). Mail goes out once the domain's DNS records
  (DKIM `resend._domainkey`, MX/TXT on `send`, CNAME `rsend`) are added at the DNS host and verified.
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

## Deploy

```
# working
cd sites/design
PUBLIC_REVIEW=1 SITE_URL=https://lp-preview-j5v1.pages.dev npx astro build
npx wrangler pages deploy dist --project-name lp-preview-j5v1 --branch main
```
