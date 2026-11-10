# SideFX website

Marketing site and lead-capture service for **SideFX — the product development system for teams and agents**, built to run on **Azure App Service (Linux, Node 24 LTS)**.

- **Zero runtime dependencies.** Plain Node.js (ESM). No `npm install`, no build step, nothing to patch.
- **Server-rendered pages** with a tiny escaped-by-default `html` template helper (`src/lib/html.js`).
- **Working forms** (Get started, Contact sales) with server-side validation, honeypot, signed time-trap token, per-IP rate limiting and origin checks. Submissions are stored in **Azure Table Storage** via managed identity (no secrets), or in a local JSON-lines file during development.
- **Admin view** at `/admin` (HTTP Basic auth, disabled unless `ADMIN_PASSWORD` is set) with CSV export.
- Strict **CSP** and security headers, compressed and fingerprinted static assets, `sitemap.xml`, `robots.txt`, Atom changelog feed, health endpoints.

## Run locally

Requires Node.js 20.11 or newer.

```powershell
node server.js            # http://localhost:3000
node --test               # run the test suite
```

`npm start`, `npm run dev` (auto-restart on changes) and `npm test` work too if npm is available.

Locally, form submissions are written to `data/leads.jsonl`. To try the admin view:

```powershell
$env:ADMIN_PASSWORD = 'change-me'; node server.js   # then open http://localhost:3000/admin (user: admin)
```

All configuration is via environment variables. See [.env.example](.env.example). A `.env` file is optional.

## Project layout

```
server.js                 entry point (App Service runs `node server.js`)
src/app.js                request handling: routing, static files, forms, admin, health, feeds
src/config.js             environment configuration
src/lib/                  html templating, security headers, tokens, rate limiting, logging …
src/store/                lead storage: memory (tests), file (dev), Azure Table Storage (prod)
src/content/              site registry + navigation, form definitions, changelog, careers, integrations
src/views/layout.js       document shell (head, nav, footer)
src/views/components.js   shared UI components
src/views/pages/<key>.js  one module per page (default export render(ctx))
public/                   CSS, JS, icons, social image
test/                     node:test suites
Dockerfile                production container (node:24-alpine + app files)
infra/                    Bicep for a fresh environment (App Service, Storage, App Insights, Log Analytics)
scripts/deploy-container.ps1  build in ACR + deploy to the existing www.sidefx.io app
scripts/deploy.ps1        provision a fresh environment from Bicep + zip deploy
docs/deploy.md            deployment guide
```

### Adding or editing a page

1. Register it in `src/content/site.js` (`path`, `key`, `title`, `description`). Routing and the sitemap pick it up automatically.
2. Create `src/views/pages/<key>.js` exporting `render(ctx)` that returns `layout(ctx, { body })`.
3. Build the body from `src/views/components.js`. Interpolations in `html\`\`` are escaped automatically. Use `raw()` only for trusted markup.

No inline `style=` attributes or inline `<script>`: the Content-Security-Policy blocks them. Put styles in `public/css/` and behavior in `public/js/site.js`.

### Editing content

Changelog entries, open roles and integrations are plain data in `src/content/`. Edit and redeploy.

## Deploy to Azure

Production is the existing App Service `sidefx` in `sidefx_group` (www.sidefx.io). It runs as a container built in ACR `bpmaiengineacr`. With the Azure CLI logged in:

```powershell
./scripts/deploy-container.ps1 -WhatIf     # preview every change
./scripts/deploy-container.ps1             # first deploy: storage, identity, roles, image, settings
./scripts/deploy-container.ps1 -SkipInfra  # later releases
```

See [docs/deploy.md](docs/deploy.md) for details, CI/CD, and the Bicep templates for standing up a fresh environment.

## Before going public

The site ships with starter copy. Review these before launch:

- **Legal pages** (`/privacy`, `/terms`) describe this site's actual data handling but need review by counsel. Set `legalName` in `src/content/site.js`.
- **Claims carried over from the original page**: the "50k+ product teams" stat and the quote attributed to a Staff Software Engineer at OpenAI. Publish them only if they are accurate and you have permission.
- **Sample content**: changelog entries, open roles (`src/content/careers.js`) and the integrations list are illustrative.
