# Database (Cloudflare D1)

One database shared by both landings. Each lead row stores which landing it came from.
Migrations live in `db/migrations/` (added in stage 2).

## Leads (stage 2)

Migration: `db/migrations/leads/0001_leads.sql` (idempotent, `CREATE ... IF NOT EXISTS`).

| Table | Written by | Holds |
|---|---|---|
| `leads` | `POST /api/lead` (form) | name, phone (`05XXXXXXXX`), landing, page, first entry page, referrer, UTM, gclid, device, status (`new`/`talked`/`closed`), note |
| `clicks` | `POST /api/track` (WhatsApp beacon) | landing, page, first entry page, referrer, UTM, gclid, device |
| `rate_hits` | all of the above + panel login | throttle hits keyed by an HMAC of the client IP (raw IPs are never stored); rows older than a day are pruned |

Apply it to the database bound as `DB` in each Pages project that runs the functions:

```
# working project (shares the DB with review comments)
npx wrangler d1 execute lp-preview-j5v1-db --remote --file db/migrations/leads/0001_leads.sql
# production: same command with the production leads database name
```

Pages env (Settings → Variables and Secrets; secrets never go in the repo):

| Name | Kind | Purpose |
|---|---|---|
| `LEADS_USERS` | secret | panel users, `name:password,name:password` (one password per person; min 6 chars, no commas) |
| `LEADS_SECRET` | secret | HMAC key for panel sessions (long random string) |
| `IP_SALT` | secret | HMAC key for hashing client IPs used by throttling |
| `LANDING_ID` | var, optional | fallback landing id (`design` by default) |
| `MAIL_PROVIDER` | var, optional | `resend` turns lead e-mails on; unset = off |
| `RESEND_API_KEY` | secret | only with `MAIL_PROVIDER=resend` |
| `MAIL_FROM` | var | e.g. `Leads <leads@your-domain>` (domain verified in Resend) |
| `LEAD_EMAIL_TO` | var | comma-separated recipients |

Build-time (client): `PUBLIC_LEAD_ENDPOINT` (default `/api/lead`; empty = form skips sending),
`PUBLIC_TRACK_ENDPOINT` (default `/api/track`), `PUBLIC_GTAG_WA_CONVERSION` (WhatsApp click conversion label).

Panel: `/leads/` (password only; the name comes from the matching `LEADS_USERS` pair). Changing a
password logs that person out everywhere. Exports: `/leads/export.csv`, `/leads/clicks.csv` (same filters as the page).

Local test:

```
cd sites/design
# .dev.vars (gitignored): LEADS_USERS=..., LEADS_SECRET=..., IP_SALT=...
# a throwaway config outside the repo declaring d1_databases [{binding "DB", database_name/id "leads-local"}]
npx wrangler d1 execute leads-local --local --file ../../db/migrations/leads/0001_leads.sql -c /tmp/leads-wrangler.json --persist-to .wrangler/state
npx wrangler pages dev dist --d1 DB=leads-local --persist-to .wrangler/state
```
