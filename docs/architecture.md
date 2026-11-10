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

The fix has two parts:

- **Structure:** move invariants into modules that volatile code depends on, never the reverse.
- **Enforcement:** every contract becomes a **JSON Schema**, and **validation is the enforcement mechanism**. The schema is the single statement of the rule. The server uses it at runtime for untrusted input, the editor uses it while someone edits content, and CI validates every content file and every observed payload against it. Tests stop restating shapes by hand, because hand-authored assertions are themselves variability: they drift, and they need edits whenever content changes. See section 7.

The defects in section 5 should be fixed first. They are small.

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
| Design system | `views/layout.js`, `views/components.js`, `public/css/site.css`, `public/js/site.js` | shell, primitives, tokens, behavior | **23 / 24** |
| Content | `content/*` (600 lines) | registry, nav, form schema, changelog, careers, integrations, demo | 1–4 |
| Pages | `views/pages/*` (2,700 lines) | one `render(ctx)` per page. Most copy is inline here | 0 |
| Delivery | `Dockerfile`, `scripts/*.ps1`, `.github/workflows`, `infra/*.bicep` | image, settings, health gating | — |

**Already right:** no import cycles. `lib/` and `store/` import nothing above them at runtime: the logger and config are injected, and the remaining references are type-only. Changelog, careers and integrations are data-driven. The CSP has no `unsafe-inline`. The outbound-link allowlist is enforced in four test files.

---

## 3. Target model: invariant core, variability shell

Dependencies point **inward only**. Variability may depend on invariants. Invariants never import variability.

**Ring 1 is made of JSON Schema files, not code.** A contract exists when it has a schema, and holds when data validates against it. Ring 2 data (content JSON) and Ring 0 outputs (payloads, records, env) are both checked against Ring 1. Changing a contract means changing a schema, which is visible, versioned and review-gated.

```mermaid
flowchart LR
  subgraph R2["Ring 2 · Variability (changes weekly)"]
    copy[page copy · SEO text · nav · footer]
    data[changelog · careers · integrations · demo · stages · testimonials]
    feat[one-off features · Toptal badge · product mocks]
    pcss[page stylesheets]
    msgs[labels · notices · validation messages]
  end
  subgraph R1["Ring 1 · Contracts = JSON Schemas (versioned, change deliberately)"]
    routes[route.schema.json]
    leadforms[lead-form/*.schema.json · lead.schema.json]
    pctx[page-context · form-state schemas]
    env[env.schema.json · health.schema.json]
    hooks[tokens · content · outbound-links schemas]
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
| `html`/`raw` escaping semantics | 0 | Every view's safety depends on it. A behavior change is a security change |
| CSP, security headers, no inline style or script | 0 | Every response depends on it, and the browser enforces it |
| HTTP edge: `send`, ETag, compression, asset fingerprinting | 0 | Every response depends on it |
| Anti-abuse order: origin → type → size → rate limit → honeypot → token → validate → save | 0 | Security behavior. Must not move when a form's copy changes |
| LeadStore interface, record shape, PartitionKey/RowKey scheme | 0 | Persisted data outlives code. Changing it is a migration |
| Design tokens (`:root` custom properties) | 0 | Every stylesheet derives from them |
| Route registry *schema* (path, key, form id, sitemap, noindex) | 1 | Drives routing and sitemap. Entries change; the shape must not |
| Lead-form schema: form ids, field names, types, `max`, option *values* | 1 | Shared by validation, storage, CSV and admin. Field names are stored data |
| PageContext, FormState | 1 | Server ↔ view boundary |
| Env manifest, `/healthz` payload incl. `build`, `BUILD_ID` | 1 | App ↔ platform, deploy script and CI |
| CSS class and JS hook names, outbound-link allowlist | 1 | View ↔ stylesheet/behavior, and a security policy |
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
   - About 12 brand colors are hard-coded hex or rgba that bypass the tokens. JavaScript holds more copies (`components.js`, the `home.js` SVG, `site.js` `themeColor`).
   - **Separate:** `tokens.css` (only `:root`), `base.css` (primitives), `pages/home.css`, `admin.css`, `features/badge.css`. Add a test that every `var(--x)` is defined and that raw colors appear only in an allowlist.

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

**Target:** every row becomes a JSON Schema from the catalog in section 7.2. Rows that link two parties (lead types, PRG targets, nav links) become references to generated enums (section 7.3), not hand-written cross-checks.

---

## 7. Enforcement model: JSON Schema contracts

**Principle.** Every Ring 1 contract is a JSON Schema (Draft 2020-12) in `contracts/`. The schema is the only statement of the rule. Enforcement means validating data against it:

- Tests never restate a shape. They hand data, or a payload they observed, to the validator.
- Hand-written assertions are reserved for Ring 0 **behavior** (section 7.4), never for structure.

**Why.** A hand-authored contract test is variability in the safety net:

- It restates a shape the code already has, so the two drift apart.
- It needs edits when unrelated content changes. Today `design.test.js` pins the hero copy and demo ids next to the CSP checks, so a copy edit breaks an invariant test.
- Nothing else can reuse it. A schema states the rule once, and the server, CI and the editor all use the same file.

### 7.1 Where a schema is enforced

| Where | What | How |
|---|---|---|
| **Editor** | Content files (`content/*.json`) | Each file declares `"$schema"`, and VS Code validates and autocompletes while it's being edited. Mistakes appear before any commit |
| **Runtime** | Untrusted input crossing a trust boundary: form submissions and process env | Each POST is validated by a validator compiled from that form's schema, which replaces the hand-written rules in `lib/validate.js`. `config.js` validates the environment at startup and fails fast |
| **CI / tests** | Everything else: every content file, generated artifacts, and payloads observed during the test run (PageContext, FormState, saved lead records, `/healthz` bodies) | One generic suite iterates `contracts/manifest.json` (data file → schema). Integration tests call `assertContract(name, value)` on what they observe. Adding a contract means adding a schema and a manifest line, not a test |

### 7.2 Contract catalog

| Schema | Governs | Enforced at |
|---|---|---|
| `route.schema.json` | Route registry entries: path and key patterns, `formId` (generated enum), sitemap/noindex flags | CI |
| `lead-form/<form>.schema.json` | One per form. Field types, `maxLength`, `enum` option values, `required`, `additionalProperties: false`, `propertyNames` excludes reserved names (`id`, `type`, `createdAt`, `source`, `userAgent`, `website`, `_token`) | **Runtime** + CI |
| `lead.schema.json` | Stored record: system fields plus a `$ref` to the form schema; `additionalProperties: false` | CI (records saved during tests); optionally runtime before `store.save` |
| `page-context.schema.json`, `form-state.schema.json` | Server → view payloads, with `data` typed per view | CI (captured from integration runs) |
| `health.schema.json`, `health-ready.schema.json` | `/healthz` (incl. `build`) and readiness (incl. store kind) | CI (app output, plus the fixture the deploy-script tests use) |
| `env.schema.json` | Every env var: type, pattern, default, required-in-production; platform-injected names allowed by pattern | **Runtime** (startup) + CI (`.env.example`, Dockerfile `ENV`, deploy-script settings, Bicep settings) |
| `tokens.schema.json` | `design/tokens.json`, from which `tokens.css` and JS colors (theme color, SVG fills) are generated | CI |
| `content/*.schema.json` | Changelog, careers, integrations, demo, stages, nav, footer, SEO copy, testimonials, outbound links | Editor + CI |

### 7.3 Cross-references become generated enums

JSON Schema validates one document at a time, so it can't say "this nav `href` must be a registered route". The answer is not a hand-written cross-check. One generator script (`scripts/contracts/generate.mjs`) emits small schemas from the sources of truth, and the other schemas `$ref` them:

| Generated schema | Source | Referenced by |
|---|---|---|
| `generated/route-paths.schema.json` (enum) | route registry | nav, footer, CTAs, stage links, `/thanks` targets |
| `generated/form-ids.schema.json` (enum) | `lead-form/*` file names | `route.formId`, `lead.type`, admin filters |
| `generated/icon-names.schema.json` (enum) | icon registry | every content `icon` field (no more silent "spark" fallback) |
| `generated/role-slugs.schema.json` (enum) | careers content | contact prefill `role` (closes D2) |

Duplicated lists disappear because they are **derived**, not declared:
- `LEAD_TYPES`, CSV columns and admin columns come from the lead-form schemas.
- `/thanks` routes are generated from form routes.

Referential integrity then reduces to ordinary schema validation. CI regenerates and runs `git diff --exit-code`, so a stale generated file fails the build.

### 7.4 What JSON Schema can't express (kept small and explicit)

These are the only hand-authored checks that remain. Each guards a Ring 0 **behavior**, not a data shape, so content changes never touch them:

- **Escaping semantics** of `html`/`raw`. Unit tests plus a lint rule on `raw()` arguments.
- **Security pipeline behavior**: origin, type, size, rate limit, honeypot, token, validate, save, PRG. Also CSP safety of rendered markup: one `assertCspSafe` helper run over every route plus admin, 404, 500 and fallback pages.
- **Structure**:
  - Dependency direction (Ring 0 never imports Ring 2, pages never import pages), as one import-graph test.
  - View ↔ stylesheet class coverage, as one scan.
- **Delivery**:
  - Every image build passes `BUILD_ID`, and every smoke test compares `/healthz.build`.
  - The release script runs the test suite before building.

### 7.5 Validator choice: keep zero runtime dependencies

**Ajv** (the reference JavaScript implementation of JSON Schema) is added as a **devDependency only**:

- **CI and tests** use Ajv directly, in strict mode (unknown keywords are errors).
- **Runtime validators are generated, not written.** Ajv's standalone mode compiles each runtime schema (lead forms, env) into a plain ESM function under `src/generated/validators/`. The server imports those functions, so the production image still has no `node_modules`.
- **Guards** keep the generated code self-contained:
  - Schemas avoid keywords that need Ajv's runtime helpers: use `pattern`, not `format`.
  - CI asserts the generated files import nothing.
  - CI regenerates and diffs them, so they can't drift from the schemas.
- **Character counting:** for `maxLength`, choose deliberately between counting code points (today's behavior, which needs a small helper) and UTF-16 units (no helper). Record the decision in the schema's `$comment`.
- **Code types:** JSDoc typedefs for these payloads are generated from the schemas too, and CI runs `tsc --noEmit --checkJs`. Code types and contracts then have one source.
- **Local setup:** running the contract suite locally needs `npm ci`. The active local Node (20.19) has a broken npm; use Node 24, which matches production.

### 7.6 Governance: keeping the invariants hard to change

- **Versioned identity.** Every schema has an `$id` that includes its version, e.g. `https://www.sidefx.io/contracts/lead/v1.json`. A breaking change publishes a new version; it never edits a version in place.
- **Breaking-change gate.** CI compares changed schemas with `main` and fails on removed properties, narrowed types, tighter limits or new required fields, unless the version is bumped.
- **Ownership.** `CODEOWNERS` requires review for `contracts/**`, `src/generated/**`, `src/core/**` and `design/tokens.json`.
- **Test layout.** `test/invariants/` (behavior, section 7.4) and `test/contracts/` (the generic schema suite) are separate. No copy-pinning tests at all: content correctness is a schema question.
- **What a routine change looks like.** An edit in `content/*.json`: the editor validates it as it's typed, CI validates it again, and no test is touched.

---

## 8. Layout (as built)

Runtime data lives under `src/`, because the production image copies only `package.json`, `server.js`, `src/` and `public/`. Content JSON is therefore in `src/content/`, not a top-level `content/` folder.

```
contracts/                        Ring 1: JSON Schemas only (versioned $id)
  manifest.json                   what is validated against what, and what is generated from what
  lead-form/*.schema.json         one per form (fields, limits, options); the set of files IS the set of forms
  lead.schema.json  route.schema.json  page-context.schema.json  form-state.schema.json
  health.schema.json  health-ready.schema.json  env*.schema.json  lead-form-definition.schema.json
  content/*.schema.json           whole-file contracts for every content JSON file
  content/blocks/*.schema.json    one per page block type (hero, section, steps, ctaBand, quote, ...)
  content/features/*.schema.json  props contract per named feature
  design/tokens.schema.json
  generated/                      GENERATED: enums (route paths, form ids, role slugs, icons, block types,
                                  feature names, footer features, outbound links, env names), dispatches
                                  (lead type -> fields, block type -> block, feature -> props), fieldsets
                                  (form copy must cover exactly each form's fields)
design/tokens.json                design tokens: generates the :root region of public/css/site.css and src/generated/tokens.js
src/
  app.js                          composition root: the only server module that imports content; injects it
  server/                         Ring 0 server modules (router, render, forms pipeline, admin, health, feeds,
                                  respond, views, url, text); may not import content/ or views/ (tested)
  lib/                            Ring 0 primitives: html escaping, http, static, security, validation engine, tokens ...
  store/                          LeadStore implementations (memory, file, Azure Table); LEAD_TYPES derived from contracts
  config.js                       env validated at startup by the generated env validator
  generated/                      GENERATED: lead-forms.js (schemas + validators), validators/env.js, tokens.js
  content/                        Ring 2 DATA (each file starts with "$schema" for editor validation)
    site.json routes.json navigation.json footer.json outbound-links.json form-copy.json messages.json
    changelog.json careers.json integrations.json demo.json stages.json
    pages/<key>.json              each page = ordered list of typed blocks; no raw HTML (structured rich text)
    *.js                          thin loaders/derivations with stable exports (pages, forms, findRole, ...)
    load.js                       loadContent(): read + parse only (validation happens in CI)
  views/
    layout.js                     document shell; footer features rendered from content via a name -> renderer map
    primitives.js  icons.js       stable building blocks; icon() throws on unknown names
    components.js                 barrel re-exporting primitives, icons and shared features
    blocks/                       block renderer, safe rich-text renderer, renderContentPage()
    features/                     named bespoke visuals (mocks, charts, forms, stage nav, Toptal badge); registry.js
    forms.js                      form fields rendered from the lead-form contracts + form copy
    pages/<key>.js                ~400-byte modules: load pages/<key>.json and render it (admin.js stays code)
public/css/                       site.css (tokens region generated), product.css, company.css
scripts/contracts/                lib.mjs (contract engine), generate.mjs (all generated outputs, --check), sources/
test/
  contracts/                      generic manifest-driven suite + observed payloads (crawl)
  invariants/                     Ring 0 behavior only (deps, CSP, styles, pages, views, assets, server, forms, ...)
```

**Change paths, as built:**
- **Copy, sections, nav, changelog, roles, testimonials, SEO, form labels:** edit `src/content/**/*.json`.
- **A new page:** an entry in `routes.json`, a `pages/<key>.json` file, and a 3-line page module.
- **A new block type:** a schema file in `contracts/content/blocks/` plus a renderer entry. It is registered automatically through the generated dispatch.
- **A new form:** a schema file in `contracts/lead-form/` plus its copy in `form-copy.json`. Storage, admin, CSV, the lead contract and the form-copy contract all derive from it.
- **A brand color:** `design/tokens.json`, then run the generator.

## 9. Roadmap

**Status (2026-11-10):** Phases 0, 1 and 2 are implemented. All defects D1–D5 are fixed. Phase 2 was a pure refactor: all 44 rendered page states are identical to the pre-refactor baseline, and no behavior test changed except for import paths.

**Phase 2 delivered:**
- **Content:** all copy and structured content is schema-validated JSON in `src/content/`, including every marketing page as a block list.
- **Server:** `app.js` is decomposed into `src/server/*`, behind an import rule.
- **Design system:** components split into primitives, icons and features, and the footer features are content-driven.
- **Design tokens:** data that generates the CSS variables and JS colors.
- **Derived rules:** the form copy ↔ form contract coverage and the footer feature names now come from generated schemas.

**Former limits, now resolved:**
- **Editor validation is complete and offline.**
  - Each content file's `$schema` points at a generated, self-contained editor bundle of its contract in `contracts/editor/`, with every reference to another document inlined.
  - The contract suite proves each bundle compiles with no other schemas loaded and accepts its file. Spot checks confirm a bundle and its contract reject the same broken content.
  - `editorTargets()` derives the pointers from the manifest, and a test fails if a file points anywhere else.
- **Brand colors have a single source.**
  - `public/favicon.svg` and `public/site.webmanifest` are generated from `design/templates/*` with `{{token:name}}` placeholders.
  - `scripts/assets/generate-images.ps1` reads `design/tokens.json`; the regenerated PNGs are byte-identical.
  - The orbit gradient uses the new `accent-light` and `accent-dark` tokens.
  - The only remaining literals are neutral white in the image script and Toptal's own badge colors, which belong to Toptal.
- **Schema versions are enforced (section 7.6).**
  - `scripts/contracts/compat.mjs` compares every authored contract with the base branch. A same-`$id` change to anything other than annotations, or a non-increasing version move, fails.
  - It runs in `npm test` (`test/contracts/versions.test.js`, against `origin/main`) and in CI (against the PR base or the previous push).
  - Its first run caught three block contracts that had silently changed a reference; they are now bumped.

**Remaining governance (needs repository admin):** a `CODEOWNERS` file naming the GitHub users or teams that must review `contracts/**`, `src/server/**`, `src/lib/**` and `design/tokens.json`, plus branch protection on `main` requiring the CI checks. Both need decisions and permissions outside this repo's files.

- **What's enforced by schemas today:**
  - Contracts: lead forms (plus a meta-contract over the form schemas themselves), stored leads, routes, settings and their drift across `.env.example`, Dockerfile, deploy script and Bicep, health and readiness, page data and form state (observed across a full crawl).
  - Content: changelog, careers, integrations, demo, navigation, stages, outbound links.
- **What's generated:**
  - Lists: form ids, role slugs, route paths, icon names, setting names.
  - Rules: the lead type → form-fields mapping.
  - Code: dependency-free runtime validators.
- **What remains hand-written:** behavior checks in `test/invariants/` (import direction, the security policy on every rendered state, stylesheet coverage, page structure, assets, the security pipeline, the store, admin, health).
- **Not yet done:** the repository-admin half of Phase 3 (CODEOWNERS and branch protection; see below). The breaking-change gate is implemented.

**Phase 0: fix the defects** (small; do now)
1. CI: pass `--build-arg BUILD_ID=<tag>` and poll `/healthz` until `build` matches (D1).
2. Prefill: one implementation, slug semantics, and contact's `role` renamed to `position`; reconcile the two tests (D2).
3. Production storage: fail readiness (and the deploy) unless the store is `azure-table` (D3).
4. Release gate: `deploy-container.ps1` runs `node --test` first (D4).
5. Mark the Bicep as fresh-environment only in `infra/README`, or align it to the container model (D5).

**Phase 1: JSON Schema contracts become the enforcement layer** (no structural moves yet)
1. Add Ajv as a devDependency. Add `contracts/manifest.json`, the generic contract suite, `assertContract()`, and `scripts/contracts/generate.mjs`, with CI steps for regenerate-and-diff and `npm ci`.
2. Runtime-critical schemas first:
   - `lead-form/*` and `lead`. The generated validators replace `lib/validate.js`.
   - `env`, validated at startup.
   - `health` and `health-ready`.
3. `route.schema.json`, plus the generated enums (route paths, form ids, role slugs). This removes the 8 hand-copied lead-type lists and fixes D2 by construction.
4. Observed payloads: `page-context` and `form-state`, validated in integration runs. Generate types from the schemas and add `tsc --checkJs`.
5. Delete hand-written tests that restate shapes or pin copy (exact hero copy, demo ids, testimonial count, field-name lists). Their coverage now comes from schemas.
6. Add the remaining behavior checks from section 7.4: dependency direction, CSP over every route, class coverage, build identity, release gate.

**Phase 2: separate invariants from variability** (one area per change; the contract suite stays green throughout)
1. Move content to `content/*.json` with `$schema`, starting with the most-edited files: changelog, careers, nav, SEO copy.
2. Split `site.js` into `routes.json` and content files.
3. Split `forms.js` into schemas and `form-copy.json`.
4. Decompose `app.js` into pipeline, admin and health modules.
5. Split `components.js`.
6. Move to design tokens as data, with `tokens.css` generated.
7. Move page copy out of page modules, page by page.

**Phase 3: governance**
`CODEOWNERS` and branch protection on `contracts/**`, `src/core/**` and `src/generated/**`, plus the schema breaking-change gate (section 7.6).

**Expected outcome.**
- Routine changes become data-only edits in `content/*.json`: copy, nav, changelog, roles, testimonials, SEO, form labels. The editor validates them as they're typed, CI validates them again, and no test needs editing.
- Those edits can't reach the security pipeline, storage keys, routing schema or delivery contracts.
- Changing a foundation means deliberately changing a versioned, review-gated JSON Schema. The tests follow automatically, because they validate against it rather than restate it.
