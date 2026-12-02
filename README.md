# Landing pages

Monorepo for two Google Ads landing pages (Hebrew, RTL, mobile first).

```
packages/brand     shared design tokens and self-hosted fonts
sites/stub         temporary production placeholder (home + /thank-you/)
sites/design       landing 1: interior design (penthouses, private houses)
sites/architect    landing 2: architecture & building permits (later)
db/                D1 schema and migrations (shared by both landings)
docs/              research and notes
scripts/           build / verification helpers
```

## Environments

| Purpose    | Cloudflare Pages project | URL                                   |
|------------|--------------------------|---------------------------------------|
| Production | `israelevitz-design`     | https://israelevitz-design.pages.dev  |
| Working    | preview project (see docs/environments.md) | used for all development and previews |

Production receives a new build only on an explicit release command.
