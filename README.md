# SideFX website

Marketing site and lead-capture service for **SideFX — the product development system for teams and agents**, built to run on **Azure App Service (Linux, Node 24 LTS)**.

- **Zero runtime dependencies.** Plain Node.js (ESM). Running the site needs no `npm install` and no build step. Development tooling (Ajv, TypeScript) is dev-only and never ships.
- **JSON Schema contracts** (`contracts/`) are the single source of truth for forms, stored leads, routes, settings, health responses, page data and content. The editor validates them as you type, the server validates untrusted input with generated validators, and CI validates everything. See [docs/architecture.md](docs/architecture.md) section 7.
- **Server-rendered pages** with a tiny escaped-by-default `html` template helper (`src/lib/html.js`).
- **Working forms** (Get started, Contact sales) with server-side validation, honeypot, signed time-trap token, per-IP rate limiting and origin checks. Submissions are stored in **Azure Table Storage** via managed identity (no secrets), or in a local JSON-lines file during development.
- **Admin view** at `/admin` (HTTP Basic auth, disabled unless `ADMIN_PASSWORD` is set) with CSV export.
- Strict **CSP** and security headers, compressed and fingerprinted static assets, `sitemap.xml`, `robots.txt`, Atom changelog feed, health endpoints.

## Run locally

Requires Node.js 20.11 or newer. Node 24 (the production runtime) is recommended.

```powershell
node server.js                                # run the site: http://localhost:3000 (no install needed)

npm ci                                        # once: dev tooling for tests and contracts
npm test                                      # contracts + behavior invariants
npm run typecheck                             # JSDoc types (tsc, no emit)
node scripts/contracts/generate.mjs           # after editing a schema or a content source it derives from
node scripts/contracts/generate.mjs --check   # what CI runs: fails if generated files are stale
```

`npm run dev` restarts on changes.

**Changing content or contracts:**
- **Content** (`src/content/*`) is validated against its schema in `contracts/`, so a bad edit fails `npm test` and names the field.
- **Schemas** are versioned (`$id` ends in `/vN.json`) and immutable per version. Any change to a contract's rules needs a version bump in its `$id`; description-only edits don't. `node scripts/contracts/compat.mjs` checks this against `origin/main`, and `npm test` and CI run the same check.
- **Generated files** live in `contracts/generated/` and `src/generated/`. They're never hand-edited: run the generator.

Locally, form submissions are written to `data/leads.jsonl`. To try the admin view:

```powershell
$env:ADMIN_PASSWORD = 'change-me'; node server.js   # then open http://localhost:3000/admin (user: admin)
```

All configuration is via environment variables. See [.env.example](.env.example). A `.env` file is optional.

## Project layout

```
server.js                 entry point (App Service runs `node server.js`)
src/app.js                composition root: wires config, store, content and views into src/server/*
src/server/               router, rendering, form pipeline, admin, health, feeds (never import content/views)
src/config.js             environment configuration, validated at startup against contracts/env.schema.json
src/lib/                  html escaping, http, static assets, security headers, validation engine, tokens …
src/store/                lead storage: memory (tests), file (dev), Azure Table Storage (prod)
src/content/*.json        content as data: site, routes, navigation, footer, forms copy, messages, changelog …
src/content/pages/*.json  every page's copy as an ordered list of typed blocks
src/views/                layout, primitives, icons, blocks (renderer), features (bespoke visuals), pages
src/generated/            GENERATED from contracts: validators, lead-form bundle, design tokens
contracts/                JSON Schema contracts + manifest (what validates what, what is generated)
design/tokens.json        design tokens (generate the CSS variables and JS colors)
public/                   CSS, JS, icons, social image
test/contracts/           generic, manifest-driven contract suite
test/invariants/          behavior tests (security, routing, forms, styles, structure …)
Dockerfile                production container (node:24-alpine + app files)
infra/                    Bicep for a fresh environment (App Service, Storage, App Insights, Log Analytics)
scripts/deploy-container.ps1  build in ACR + deploy to the existing www.sidefx.io app
scripts/deploy.ps1        provision a fresh environment from Bicep + zip deploy
docs/deploy.md            deployment guide
```

### Editing content

All copy is data in `src/content/`. Each JSON file starts with a `"$schema"` pointer to a self-contained editor bundle of its contract (`contracts/editor/`). VS Code validates and autocompletes as you type, offline, including links to registered pages and known icons. `npm test` validates every file against its contract in `contracts/`.

- **Page copy:** edit `src/content/pages/<key>.json`. A page is an ordered list of typed blocks (`hero`, `section`, `featureGrid`, `steps`, `split`, `quote`, `ctaBand`, …). Reorder, add or remove blocks freely. Rich text is structured, with no raw HTML, and internal links must point to registered routes.
- **Navigation, footer, SEO titles and descriptions:** `navigation.json`, `footer.json`, `routes.json`.
- **Changelog, roles, integrations, form labels and messages:** `changelog.json`, `careers.json`, `integrations.json`, `form-copy.json`, `messages.json`.

### Adding a page

1. Add it to `src/content/routes.json`. Routing, the sitemap and the link contracts pick it up.
2. Create `src/content/pages/<key>.json` (blocks) and a 3-line `src/views/pages/<key>.js` that renders it. Copy any existing page module.
3. If you need a new block type or a bespoke visual, add a block schema in `contracts/content/blocks/` (or a feature in `src/views/features/` with its props schema in `contracts/content/features/`), then run `node scripts/contracts/generate.mjs`.

No inline `style=` attributes or inline `<script>`: the Content-Security-Policy blocks them. Put styles in `public/css/` and behavior in `public/js/site.js`. Brand colors are design tokens (`design/tokens.json`).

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
