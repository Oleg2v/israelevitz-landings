# Landing 2 — licensed architect for a building permit (אדריכל מורשה להיתר)

Astro static site + Pages Functions (form endpoint, WhatsApp click tracking, leads panel) + D1.
Same engine as landing 1 (`sites/design`); `LANDING_ID = "architect"`.

- Texts: only from israelevitz.com/אדריכל-מורשה-להיתר (no blog), verbatim — `src/data/content.ts`, `src/data/hero.ts`.
- Photos: house facades from the client's site (`src/assets/projects/`); project facts checked against the site.
- Page order: hero + form → fast track → benefits → stages → projects → about → FAQ → contact.

```
# preview (Google Ads off, e-mails go to the Resend test inbox)
cd sites/architect
PUBLIC_REVIEW=1 SITE_URL=https://preview.israelevitz-architect.pages.dev npx astro build --outDir <out>
npx wrangler pages deploy <out> --project-name israelevitz-architect --branch preview

# production (only on an explicit release command)
SITE_URL=https://israelevitz-architect.pages.dev npx astro build --outDir <out>
npx wrangler pages deploy <out> --project-name israelevitz-architect --branch main
```
