# SideFX website: architecture analysis

**Scope:** the web app in this repo (server, views, content, styles), its storage and its delivery path.
**Lens:** separate **foundational invariants**, which are stable and enable everything downstream, from **variability**, where the end-user experience is expected to keep changing. Then define the **boundaries** and **contracts** between them.
**Method:** four independent analyses (boundaries and modules, invariants, variability, contracts), cross-checked against a computed import graph. Every defect listed under "Defects found" was re-verified against the code or the running app.

---

## 1. Summary

The core is in good shape where it matters most. The templating, HTTP, security and storage layers never import upward. HTML escaping is a small module with 27 dependents. One form schema drives both validation and rendering. Every page is checked against the CSP.

The problem is co-location. Several foundational invariants live in the same files as the copy, navigation and one-off features that change every week. So routine marketing edits land inside the blast radius of security-, routing- and storage-critical code. The worst cases:

- **`src/app.js`**: 552 lines with 17 responsibilities. User-facing copy, CSV headers and form-specific rules sit next to the CSRF, token, honeypot, rate-limit and admin-auth logic.
- **The server's startup path imports volatile content.** A typo in a nav label or changelog entry stops the process from starting, `/healthz` included.
- **The set of lead types is hand-copied in 8 places.** Miss one and leads still save, but they never appear in admin or the CSV. In production only.
- **Contracts are mostly prose.** Every file is `@ts-check`, but nothing runs a type check. The manual release path runs no tests at all.

The fix is mainly structural: move invariants into modules that volatile code depends on, never the reverse, and enforce that with fitness-function tests. The defects in section 5 should be fixed first. They are small.

---

## 2. System as built

```mermaid
flowchart TD
  entry[server.js<br/>bootstrap] --> app[src/app.js<br/>router + every controller]
  entry --> config[config.js]
  entry --> store[store/*<br/>memory · file · Azure Table]
  app --> lib[lib/*<br/>html · http · static · security · validate · token · rate-limit · csv · seo · logger]
  app -- "imports at startup" --> content[content/*<br/>site · forms · changelog]
  app -. "loads by path<br/>(site.js key)" .-> pages[views/pages/*<br/>23 modules, 2,700 lines of copy]
  pages --> layout[views/layout.js<br/>fan-in 23]
  pages --> components[views/components.js<br/>fan-in 24]
  pages --> content
  pages -- "4 stage pages" --> product[pages/product.js<br/>page used as a library]
  layout --> content
  layout --> components
  pages -. "class names, data-* hooks" .-> css[public/css · public/js]
  app -. "env names, /healthz, BUILD_ID" .-> deploy[Dockerfile · deploy-container.ps1 · CI · Bicep]
```

| Component | Files | Holds | Fan-in |
|---|---|---|---|
| Bootstrap | `server.js`, `config.js`, `lib/dotenv.js` | env → Config, wiring, lifecycle | 2 |
| HTTP edge | `lib/http`, `static`, `security`, `client-ip` | responses, compression, ETags, assets, CSP/HSTS, origin and IP | 1 |
| Orchestration | `app.js` | router, view loading, forms, admin, health, fallbacks | 1 |
| Form pipeline | `app.js` (POST handler), `lib/validate`, `form-token`, `rate-limit`, `content/forms`, `views/forms` | render → validate → anti-abuse → save → redirect | 2–4 |
| Lead store | `store/*` | Table REST/OData, managed-identity/CLI/shared-key auth, retries, row-key ordering | 1 |
| Templating | `lib/html.js` | escaping tagged templates | **27** |
| Design system | `views/layout.js`, `views/components.js`, `public/css/site.css`, `public/js/site.js` | shell, primitives, tokens, behaviour | **23 / 24** |
| Content | `content/*` (600 lines) | registry, nav, form schema, changelog, careers, integrations, demo | 1–4 |
| Pages | `views/pages/*` (2,700 lines) | one `render(ctx)` per page. Most copy is inline here | 0 |
| Delivery | `Dockerfile`, `scripts/*.ps1`, `.github/workflows`, `infra/*.bicep` | image, settings, health gating | — |

**Already right:** no import cycles. `lib/` and `store/` import nothing above them at runtime: the logger and config are injected, and the remaining references are type-only. Changelog, careers and integrations are data-driven. The CSP has no `unsafe-inline`. The outbound-link allowlist is enforced in four test files.

---

## 3. Target model: invariant core, variability shell

Dependencies point **inward only**. Variability may depend on invariants. Invariants never import variability.

```mermaid
flowchart LR
  subgraph R2["Ring 2 · Variability (changes weekly)"]
    copy[page copy · SEO text · nav · footer]
    data[changelog · careers · integrations · demo · stages · testimonials]
    feat[one-off features · Toptal badge · product mocks]
    pcss[page stylesheets]
    msgs[labels · notices · validation messages]
  end
  subgraph R1["Ring 1 · Contracts (change deliberately, versioned)"]
    routes[route registry schema]
    leadforms[lead-form schema: ids · fields · limits · option values]
    pctx[PageContext · FormState]
    env[env manifest · health payload]
    hooks[CSS/JS hook list · outbound allowlist]
  end
  subgraph R0["Ring 0 · Foundational invariants (rarely change)"]
    html[escaping · html/raw]
    sec[CSP · security headers · no inline code]
    edge[HTTP edge · static fingerprinting]
    pipe[anti-abuse pipeline · validation engine]
    store2[LeadStore · record shape · keys]
    tokens[design tokens]
  end
  R2 --> R1 --> R0
```

### Classification

| Element | Ring | Why |
|---|---|---|
| `html`/`raw` escaping semantics | 0 | Every view's safety depends on it. A behaviour change is a security change |
| CSP, security headers, no inline style or script | 0 | Every response depends on it, and the browser enforces it |
| HTTP edge: `send`, ETag, compression, asset fingerprinting | 0 | Every response depends on it |
| Anti-abuse order: origin → type → size → rate limit → honeypot → token → validate → save | 0 | Security behaviour. Must not move when a form's copy changes |
| LeadStore interface, record shape, PartitionKey/RowKey scheme | 0 | Persisted data outlives code. Changing it is a migration |
| Design tokens (`:root` custom properties) | 0 | Every stylesheet derives from them |
| Route registry *schema* (path, key, form id, sitemap, noindex) | 1 | Drives routing and sitemap. Entries change; the shape must not |
| Lead-form schema: form ids, field names, types, `max`, option *values* | 1 | Shared by validation, storage, CSV and admin. Field names are stored data |
| PageContext, FormState | 1 | Server ↔ view boundary |
| Env manifest, `/healthz` payload incl. `build`, `BUILD_ID` | 1 | App ↔ platform, deploy script and CI |
| CSS class and JS hook names, outbound-link allowlist | 1 | View ↔ stylesheet/behaviour, and a security policy |
| Page copy, SEO titles and descriptions, nav, footer | 2 | Marketing evolves continuously |
| Field labels, option labels, notices, validation messages | 2 | Copy, which also needs to be localizable |
| Changelog, careers, integrations, demo data, stages, testimonials | 2 | Content |
| Toptal badge, product mocks, page sections | 2 | Features come and go |
| Page stylesheets | 2 | Visual iteration |

---

## 4. Where invariants sit in the blast radius today

Ranked by risk. Each item names the coupling and the separation that removes it.

1. **`app.js` mixes security logic with copy and form-specific rules.**
   - Same file: the anti-abuse pipeline, admin authentication, user-facing copy (`NOTICES`, error-page text, CSV column headers like "First agent task"), and form-specific business rules (contact prefill defaults).
   - 17 responsibilities in 552 lines. Any form, field or lead-type change edits the security module.
   - **Separate:** `forms/pipeline.js` (Ring 0, dependencies injected), `admin/` (auth, list, CSV), `health.js`, a thin router, and `content/messages.js` (Ring 2).

2. **Volatile content is in the server's startup path.**
   - `app.js` statically imports `content/site.js` and `content/changelog.js`. Views load lazily; content does not.
   - A broken nav label or changelog entry therefore takes down the whole process, including liveness.
   - **Separate:** routing reads a contracts module (`contracts/routes.js`) that holds no copy. Load SEO text, nav and changelog lazily through the view or feed layer.

3. **The lead-type set is hand-copied 8 times.**
   - Locations: `content/forms.js` keys, `FormId` and `FORM_IDS` in `app.js`, the admin filters and counts in `app.js` and `views/pages/admin.js`, `LEAD_TYPES` in `store/keys.js`.
   - The table store only queries partitions listed in `LEAD_TYPES`. A new form saves leads that never appear in admin or the CSV, and only on Azure Table, not in development.
   - **Separate:** declare form ids once, in `contracts/lead-forms.js`, and derive everything else from them. The registry says `form: 'contact'` instead of `form: true`.

4. **`content/forms.js` mixes security policy with copy.**
   - Field `max` lengths and allowed option values (policy) live in the same objects as labels (copy).
   - For `role` and `teamSize`, the option value is also the label, so a copy edit changes stored data. `topics` already separates value from label correctly.
   - The record spreads form values after `type` and `createdAt` (`app.js:406-412`). A future field named `type` would overwrite the storage partition key. A field named `website` would collide with the honeypot and silently drop every real submission.
   - **Separate:** `contracts/lead-forms.js` holds ids, names, types, limits and option values, with a load-time check against reserved names (`id`, `type`, `createdAt`, `source`, `userAgent`, `website`, `_token`). `content/form-copy.js` holds labels, option labels and messages.

5. **`content/site.js` mixes routing schema, SEO copy, navigation, a personal profile and a security policy.**
   - Each registry line holds both routing fields and marketing copy.
   - The outbound-link allowlist, a security policy, is computed from the Toptal profile URL, so editing the profile edits the policy.
   - The rule that every form page needs a `/thanks` sibling exists only as string concatenation in `app.js`.
   - **Separate:**
     - `contracts/routes.js`: path, key, form id, flags, with load-time checks (unique paths and keys, thanks sibling present).
     - `content/seo.js`, `content/nav.js`, `content/footer.js`.
     - `contracts/outbound-links.js`: a literal list.

6. **`views/components.js` mixes primitives with one-offs.**
   - Stable primitives (section, button, grid, hero) share a file with the icon registry, product mocks, `errorHero` and the Toptal badge (one line is 3,260 characters).
   - `layout.js`, the shell of every page, depends on the badge.
   - Unknown icon names silently fall back to "spark".
   - **Separate:** `views/primitives.js` (Ring 0/1), `views/icons.js` (throws on an unknown name), `views/features/*`. The footer gets a slot, and the badge is passed in.

7. **`public/css/site.css` mixes tokens with page rules.**
   - The `:root` tokens sit next to home-only, admin-only and badge rules, in a stylesheet loaded on every page.
   - About 12 brand colours are hard-coded hex or rgba that bypass the tokens. JavaScript holds more copies (`components.js`, the `home.js` SVG, `site.js` `themeColor`).
   - **Separate:** `tokens.css` (only `:root`), `base.css` (primitives), `pages/home.css`, `admin.css`, `features/badge.css`. Add a test that every `var(--x)` is defined and that raw colours appear only in an allowlist.

8. **A page is used as a library.**
   - `intake`, `plan`, `agents` and `build` import `stageNav` from `pages/product.js`, a route module that also holds hub copy and SVGs.
   - The stage list exists in 4 places.
   - **Separate:** `content/stages.js` and `views/features/stage-nav.js`. Pages never import pages.

9. **The `raw()` trust boundary is a comment.**
   - `raw()` is called 26 times. Insights and home build SVG strings by interpolation, which is safe only because the inputs are constants today.
   - **Enforce:** an escaping `svg` tag, unit tests for `html.js`, and a lint test that `raw()` receives only literals or allowlisted helpers.

---

## 5. Defects found (verified)

| # | Defect | Evidence | Impact |
|---|---|---|---|
| D1 | **CI images have no build identity.** `az acr build` passes no `--build-arg BUILD_ID`, and the smoke test accepts any 200 | `.github/workflows/ci-cd.yml:62`, `:82` | CI can report success while the old container is still serving. CI-built tags can't be verified on rollback. Same failure mode `deploy-container.ps1` was fixed for |
| D2 | **Contact prefill has two implementations that disagree.** The server accepts any `?role=` and forces topic `careers`; the view fallback accepts only known slugs but never runs in production. The tests contradict each other | `app.js:335-344` vs `views/pages/contact.js`; `forms.test.js` vs `pages-company.test.js`. Reproduced: `/contact?topic=evil&role=not-a-role` renders topic `careers` and a hidden `role=not-a-role` | Arbitrary strings are stored as the careers role. Escaped, so not an injection risk |
| D3 | **Storage falls back silently to an ephemeral disk.** Without `AZURE_STORAGE_TABLE_ENDPOINT`, the store becomes a JSON file at `/app/data`. The container's disk is wiped on restart, yet `/healthz/ready` still reports ok | `store/index.js:65`; `Dockerfile` `DATA_DIR=/app/data`; `deploy-container.ps1` disables `/home` storage | A missing app setting loses leads without any signal |
| D4 | **The manual release path skips all tests**, and no type check runs anywhere | `deploy-container.ps1` has no test step; `package.json` has no `tsc` | Every contract in section 6 is enforced only when someone runs `npm test` |
| D5 | **Two delivery definitions diverge.** Bicep provisions a code-based app and owns the whole app-settings set. The container script sets `WEBSITES_PORT`, `DOCKER_REGISTRY_SERVER_URL` and `CANONICAL_HOST` | `infra/resources.bicep`; `scripts/deploy-container.ps1` | Re-running Bicep against `sidefx` would wipe the container settings |
| D6 | **CSS contract gaps.** 16 classes used in views have no rule. Some dead rules are *required* by a test (`.tag-list`). Dynamic `p-bar-${…}` classes are invisible to checks | class scan across `views/**` vs the stylesheets each page loads | A class-name typo passes CI |
| D7 | **Minor.** `role` means a job function in one form and a careers slug in the other, sharing one CSV column. Admin "counts" are capped at 500 by the list query. The deploy-test mock returns a `/healthz/ready` body unlike the real one | `content/forms.js`; `app.js` admin handler; `scripts/tests/deploy-container.tests.ps1` | Data quality and misleading admin totals |

---

## 6. Contracts between boundaries

| Contract | Between | Defined at | Enforced by | Status |
|---|---|---|---|---|
| PageContext | app → views | `views/layout.js` typedef (`data: any`) | stub-view tests | JSDoc only. Not type-checked |
| FormState | app → form views | `content/forms.js` typedef | forms tests | OK, but a runtime type defined inside a content file |
| Field schema (names, `max`, options) | views ↔ validation ↔ store | `content/forms.js` | rendered-fields-match-schema test, integration round-trip | **Good.** Single source |
| Hidden fields `_token`, `website` | views ↔ app | string literals in `views/forms.js` and `app.js` | integration test | Move into the schema as constants |
| PRG target `${path}/thanks` | app ↔ registry | string concatenation | form tests only | Needs a registry load-time check |
| Lead-type set | content ↔ app ↔ store ↔ admin | 8 hand-written lists | nothing | **High risk** (section 4, item 3) |
| LeadStore and record | app ↔ store | `store/keys.js` typedef (`describe` missing) | store tests | Record shape implicit ("plus form fields") |
| Env var names | app ↔ `.env.example` ↔ Dockerfile ↔ ps1 ↔ Bicep | comment: "don't rename" | nothing | **High risk.** Needs a manifest diff test |
| Port 8080 | Dockerfile ↔ `WEBSITES_PORT` | 3 literals | nothing | Assert equal |
| `/healthz` payload incl. `build` | app ↔ deploy script ↔ CI | `app.js` health handler | server tests; PS mock is hand-written | CI ignores `build` (D1) |
| CSS classes and JS hooks | views ↔ CSS/JS | convention | design test (5 files, `site.css` only) | Partial (D6) |
| CSP vs markup | security ↔ views | `lib/security.js` | integration crawl (style and script); inline handlers on 3 pages only | Unify into one helper over every page |
| Outbound links | views ↔ policy | `content/site.js` | 4 test files | Good, but the list is derived from content |
| Content shapes | content ↔ views | JSDoc | changelog tested; icons fall back silently | Partial |

---

## 7. Making invariants hard to change: fitness functions

Each rule below becomes a test or a CI step. Changing an invariant then means deliberately changing its test, which is visible in review.

| Rule | Check |
|---|---|
| Dependency direction | Test parses imports: `lib/`, `store/`, `contracts/` never import `content/` or `views/`; pages never import pages; nothing in Ring 0 imports Ring 2 |
| Lead-form contract | `LEAD_TYPES` equals the form ids; every form page has a `/thanks` route; no field uses a reserved name; CSV and admin columns derived from the schema |
| Env manifest | `config.js` exports `ENV`; a test diffs it against `.env.example`, Dockerfile `ENV`, the deploy script's settings and Bicep's settings, with a platform-only allowlist |
| Build identity | A test asserts every `az acr build` (CI and scripts) passes `BUILD_ID`, and every smoke test compares `/healthz.build` |
| Production storage | In production, refuse to start (or fail readiness) unless the store is `azure-table`; `/healthz/ready` reports the store kind |
| CSP safety | One `assertCspSafe` helper (no `style=`, `<style>`, inline script, `on*=`, external resources) run over every registry page plus admin, 404, 500 and the fallback pages |
| Styling contract | Every class emitted by any view (including `bodyClass` and computed classes) has a rule in a stylesheet that page loads; no unused rules; every `var(--x)` is defined |
| Types | `npx -p typescript tsc --noEmit --checkJs` in CI (dev-time only; no runtime dependency) |
| Release gate | `deploy-container.ps1` runs `node --test` before `az acr build`; CI gains a Windows job for `scripts/tests/deploy-container.tests.ps1` |
| Ownership | `CODEOWNERS` requires review for `src/core/**`, `src/contracts/**`, `lib/security.js` and `public/css/tokens.css` |
| Test layout | `test/invariants/**` (Rings 0–1) separate from `test/content/**`, so copy edits never touch invariant tests. Today `design.test.js` pins hero copy and demo ids next to CSP checks |

---

## 8. Proposed layout

```
src/
  core/                      Ring 0: review-gated; imports nothing from content/ or views/pages
    html.js                  escaping (+ svg tag)
    http/                    http, static, security, client-ip
    forms/pipeline.js        anti-abuse order + validation engine (deps injected)
    health.js                /healthz, /healthz/ready (+ store kind)
    config.js                + ENV manifest
  contracts/                 Ring 1: pure data and shapes, validated at load
    routes.js                path, key, formId, sitemap, noindex
    lead-forms.js            form ids, fields, limits, option values, RESERVED
    outbound-links.js
    types.js                 PageContext, FormState, Lead (typedefs)
  store/                     Ring 0 implementation of the LeadStore contract
  admin/                     auth, list, CSV (columns derived from contracts)
  app.js                     thin router: wires core + contracts + views
  content/                   Ring 2: copy and data only
    seo.js  nav.js  footer.js  messages.js  form-copy.js  stages.js
    changelog.js  careers.js  integrations.js  demo.js
  views/
    layout.js                shell with slots (footer extras injected)
    primitives.js  icons.js  forms.js
    features/                toptal-badge, stage-nav, product mocks
    pages/                   one module per page; pages never import pages
public/css/
  tokens.css  base.css  pages/*.css  features/*.css
```

---

## 9. Roadmap

**Phase 0: fix the defects** (small; do now)
1. CI: pass `--build-arg BUILD_ID=<tag>` and poll `/healthz` until `build` matches (D1).
2. Prefill: one implementation, slug semantics, and contact's `role` renamed to `position`; reconcile the two tests (D2).
3. Production storage: fail readiness (and the deploy) unless the store is `azure-table` (D3).
4. Release gate: `deploy-container.ps1` runs `node --test` first (D4).
5. Mark the Bicep as fresh-environment only in `infra/README`, or align it to the container model (D5).

**Phase 1: lock the invariants** (fitness functions in section 7; no structural moves yet)
Add the dependency-direction, lead-form, env-manifest, build-identity, CSP and styling tests, plus `tsc --checkJs` in CI. These make the current structure safe to refactor.

**Phase 2: separate invariants from variability** (one area per change, tests green throughout)
`site.js` → `contracts/routes.js` + `content/seo|nav|footer.js` → `forms.js` split → decompose `app.js` (pipeline, admin, health) → `components.js` split → CSS tokens and page stylesheets → `content/stages.js`.

**Phase 3: governance**
`CODEOWNERS` and branch protection on Ring 0 and Ring 1 paths. Split `test/invariants` from `test/content`.

**Expected outcome.** Routine changes become data-only edits in `content/` or page modules: copy, pages, nav, changelog, roles, testimonials, badges, styling. They can't reach the security pipeline, storage keys, routing schema or delivery contracts. Changes to those require deliberately editing a contract and its test.
