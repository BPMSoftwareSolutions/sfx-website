# SideFX website

Marketing site and lead-capture service for **SideFX — the product development system for teams and agents**, built to run on **Azure App Service (Linux, Node 24 LTS)**.

**Critical product requirement: [estate-primary authoring and generic consumer DR](docs/authoring-flight-foundation.md).** OV3 and the estate operate the primary authoring and repair path without a required frontier model or external coding agent. The consumer is a generic, contract-driven DR backup for estate repairs and outages OV3 cannot yet fulfill. Shared qualified contracts govern both paths; no bespoke consumer repair behavior. This is a governing requirement with implementation/qualification still open, not a claim that the deployed editor completes it.

- **Zero runtime dependencies.** Plain Node.js (ESM). Running the site needs no `npm install` and no build step. Development tooling (Ajv, TypeScript) is dev-only and never ships.
- **Every boundary has a JSON Schema contract. No exceptions.** Inputs, outputs, policy, content, storage, external services and delivery settings are all governed by versioned schemas in `contracts/`. The editor validates data as you type, the server validates at runtime with generated validators, and CI validates everything else. Read [Architecture rules](#architecture-rules) before changing anything, and [docs/architecture.md](docs/architecture.md) for the full model.
- **Server-rendered pages** with a tiny escaped-by-default `html` template helper (`src/lib/html.js`).
- **Working forms** (Get started, Contact sales) with server-side validation, honeypot, signed time-trap token, per-IP rate limiting and origin checks. Submissions are stored in **Azure Table Storage** via managed identity (no secrets), or in a local JSON-lines file during development.
- **Admin view** at `/admin` (HTTP Basic auth, disabled unless `ADMIN_PASSWORD` is set) with CSV export.
- Strict **CSP** and security headers, compressed and fingerprinted static assets, `sitemap.xml`, `robots.txt`, Atom changelog feed, health endpoints.

[Retirement and private wealth integration workshop strategy](docs/retirement-wealth-workshop-strategy.md): researched curriculum, staged simulations, cloud labs and flight-based course delivery.

## Video production

Render an authored spatial scene with `npm run video -- render <production-id>`. Productions, format profiles, camera moves, narration and branch choices are configured in versioned JSON. The [video production guide](scripts/video/README.md) covers the local toolchain, camera scouting, batch workers and verified deliveries.

## Run locally

Requires Node.js 20.11 or newer. Node 24 (the production runtime) is recommended.

```powershell
node server.js                                # run the site: http://localhost:3000 (no install needed)
npm run dev                                   # same, restarting on changes
node scripts/proof/local.mjs                  # the local proof: you, signed in, against the real estate (docs/sdlc.md)
node scripts/contracts/generate.mjs           # after editing a schema, or data a generated file derives from
```

**A change that shows in the app is proven here before it is pushed** ([docs/sdlc.md](docs/sdlc.md)): `node scripts/proof/local.mjs` runs this working tree against the SideFX API and the estate database production uses, with your own sign-in, and keeps this app's own documents in `data/proof`. A push deploys to production, so it is never how a change is tried.

**Before a push, run what the change can affect, once.** CI runs every gate on every push, and any failure there blocks the merge and the deploy, so a local run exists to save a failed push, not to repeat CI ([docs/testing.md](docs/testing.md#1-what-runs)):

```powershell
npm ci                                                    # once: dev tooling (Ajv, TypeScript)
node scripts/contracts/generate.mjs --check               # generated files match their sources
npm run typecheck                                         # JSDoc types (tsc, no emit)
node scripts/contracts/compat.mjs                         # every contract change bumps its schema version
npm test                                                  # contract suite, outage-critical checks, Ring 0 guards: ONLY when behavior can change
```

- **Documents, contract annotations (`title`, `description`, `$comment`, `examples`) and comments:** the first three gates, about 16 seconds. Never `npm test`: it takes about six minutes and 3.3 GB of memory, and nothing in such a change can fail it.
- **Stylesheets (`public/css`):** the same three gates (the generation check reads the class names they define), never `npm test`. The owner, 2026-11-19, on a table-layout fix: “do not run any expensive processes to fix this simple bug.”
- **Code, schema rules, policy, content data, fixtures:** all four, with `npm test` once. Not again in a landing plan, and not “to be safe”.

Tool self-tests run only when you change the tool (CI does the same):

```powershell
node --test scripts/contracts/compat.selftest.mjs                                    # changed scripts/contracts/
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/tests/deploy-container.tests.ps1   # changed the deploy script
```

Locally, form submissions are written to `data/leads.jsonl` and published content to `data/content/`. To try the admin view and the content editor:

```powershell
$env:ADMIN_PASSWORD = 'change-me'; node server.js   # then open http://localhost:3000/admin (leads) or /admin/content (CMS); user: admin
```

All configuration is via environment variables. See [.env.example](.env.example). A `.env` file is optional.

## Architecture rules

**The governing principle: the experience is the first upstream contract** ([Scenario-Driven Architecture](docs/scenario-driven-architecture.md)). Every rule below is read through it. Each design starts from its experience contract (the service, its consumer and goal, and the canonical feature), every beat names the scenario it serves, and every build, refactor, modernization and integration traces upstream to that experience and downstream to the circuits and effects that fulfill it. Legacy work is evidence, never precedent.

The [Consumer Stability Contract](docs/consumer-stability-contract.md) defines the target boundary for the consumer app. The [implementation gap audit](docs/consumer-stability-audit.md) records what is already reusable, where estate decisions and release coupling remain in the consumer, and the initially red schema-driven conformance observations.

The [capability authoring port assessment](docs/capability-authoring-port-assessment.md) identifies which platform composition mechanisms became the website's generic authoring foundation (capability drafts, `/admin/workbench/author`, built 2026-11-14), which stay outside the consumer, and the six contract-driven observations that qualify it.

The [capability authoring lifecycle and flywheel](docs/capability-authoring-lifecycle.md) governs who uses authoring and composition, OV3's role, the open foundation/integration connections and the two real cycles required to prove reusable capability delivery without a consumer change.

The [authoring-flight foundation decision](docs/authoring-flight-foundation.md) governs the process those connections must implement: plan structure, deterministic composition/control, inference roles, estate declaration fidelity, durable recovery, outcome-view authoring and independent OV3 operation. The [conformance plan, section 8.2](docs/authoring-conformance-plan.md#82-consumer-owned-flight-foundation) defines qualification and the primary/DR boundary. Historical deployment and suite results do not qualify these new requirements.

[Composition is by reference](docs/composition-by-reference.md) (2026-11-16) defines capability composition as provider bindings to existing capabilities, records the major violation built in its place (a declaration imported whole, promotion by clone, a whole run copied into a composition), and sets rules CE1 to CE8 that keep all work cheap. The violation is recorded, not yet corrected.

These rules are mandatory, and tests and CI enforce them. The model behind them is in [docs/architecture.md](docs/architecture.md): Ring 0 holds the foundational invariants, Ring 1 the contracts (JSON Schemas), and Ring 2 the variability (content). Variability depends on invariants, never the reverse.

1. **Every boundary has a JSON Schema contract. No exceptions.** This covers:
   - inputs: form posts, editor posts, query parameters, request headers, environment;
   - outputs: page data, form state, headers, health, feeds, article structured data, media, CSV, logs;
   - policy, storage records and content documents (written and read back) and external responses (Azure identity, Table and Blob);
   - every content and design file, and delivery settings.

   A contract that isn't enforced doesn't count.
2. **Every contract is registered** in [`contracts/boundaries.json`](contracts/boundaries.json) with the boundary it governs and how it's enforced (`runtime-validator` in the server, `tool-validator` in a repository tool, `runtime-data`, `manifest-source`, `editor-bundle`, `observed`). The contract suite fails if:
   - an enforced contract is missing from the registry;
   - an authored schema is neither registered nor referenced by a registered one (an orphan);
   - an entry claims an enforcement that doesn't exist.
3. **Invariants are schema constraints,** not code checks or comments. Use `const`, `pattern`, `enum`, `not`, `contains` and bounds. Examples: the CSP schema forbids `'unsafe-inline'`, `/healthz` is a `const`, and retryable statuses exclude client errors. Weakening an invariant is then a schema change: a version bump and a review, not a data edit.
4. **No policy literals in code.** Limits, timeouts, paths, headers, cache rules, status codes, API versions and thresholds live in `src/policy/*.json`, each with a contract in `contracts/policy/`. `src/app.js` injects them into `src/server/*` and `src/lib/*`. Protocol facts (HTTP status meanings, date formats) are not policy.
5. **Dependencies point inward,** checked over the whole import graph, transitively:
   - `lib`, `store`, `generated`, `server` and `sfx-api` never reach `content/` or `views/`;
   - only the composition root imports `sfx-api` (the SideFX API client), and only it imports the API's contracts;
   - `lib` never reaches `policy/`;
   - pages never import pages;
   - `src/` never imports `scripts/` or `test/`.
6. **Generated, never hand-written.** Validators, enums, dispatches, editor bundles and token outputs come from `scripts/contracts/generate.mjs`. Don't edit `contracts/generated/`, `contracts/editor/`, `src/generated/` or a tool's `scripts/<tool>/generated/` by hand.
7. **Schemas are versioned and immutable.** The `$id` ends in `/vN.json`. Any rule change publishes `vN+1`; only annotation edits (`description`, `$comment`) keep the version. `compat.mjs` enforces this against `origin/main`.
8. **Contracts are the authority; tests are not.** See [docs/testing.md](docs/testing.md), the policy and the register of every check.
   - **No test restates a contract.** A rule a schema can state goes in the schema.
   - **Only three kinds of test exist:**
     - the generic contract suite, which checks every observed contract against one observation run of the running site;
     - the five owner-approved outage-critical checks;
     - Ring 0 guards for silent, severe failures no schema can express.
   - **Inputs are never typed by hand.** Fixtures are generated from contract `examples` (`exampleOf`), paths come from the registry and policy, and values from policy.
   - **A new check needs the owner's approval.**
9. **A change in the facts is a data edit, so the room for optionality persists.** Releases, roles, integrations, customers, quotes and numbers record the state of the world.
   - Their collections are 0..n, with an empty state as data.
   - Their status and provenance (evidence, availability, illustrative) are contracted fields from shared definitions, rendered generically.
   - Removing content never removes the capability to publish it again.
   - If a fact changing needs code or a new contract version, fix the boundary, not the instance. See [docs/architecture.md](docs/architecture.md), "Facts are variability".
10. **Reuse by reference, and keep it cheap.** See [docs/composition-by-reference.md](docs/composition-by-reference.md), CE1 to CE8.
    - A composition binds existing declared capabilities as providers. Nothing clones or regenerates a capability, and nothing copies a declaration or a run’s evidence into a stored document, a request, a page or a test case.
    - A document’s size follows what was authored, never what it refers to. Every stored member is closed and bounded.
    - A limit that ordinary use passes is a stop: it is never raised, excepted or drawn as a state.
    - A plan names what was read to establish that no existing mechanism serves, and states its cost, before it is approved.
    - Enforcement (`architecture/composition-economy`) is specified and not yet built; today’s composition contracts fail it.

**Adding a boundary, policy file or data file:**
1. Write the schema in `contracts/<area>/<name>.schema.json` with a versioned `$id`. Encode the invariants as constraints, and give the reason for each in a `$comment`.
2. Register it in `contracts/manifest.json`: under `sources` for a data file, `observed` for an output, or `validators` for a runtime input.
3. Add it to the right boundary in `contracts/boundaries.json`, or add a new boundary.
4. For a data file, start it with `"$schema": "<relative path>/contracts/editor/<area>/<name>.schema.json"` and load it through `loadData()` (`src/lib/data.js`). That validates it at startup and refuses files with no contract.
5. Run the generator, then the gates above.

## Project layout

```
server.js                 entry point (App Service runs `node server.js`)
src/app.js                composition root: wires config, store, policy, content and views into src/server/*
src/server/               router, rendering, form pipeline, admin, health, feeds (never reach content/views)
src/policy/*.json         policy as contracted data: http (CSP, headers, the workbench review's two response classes,
                          caching, limits), endpoints, crawlers, storage, cms, sfx-api (API client and admin session),
                          access (who may use which admin surface), estate-readings (which facts are read from the
                          SideFX estate, and how), workbench (the OV3 entry, the declared actions, the workbench's
                          limits, intervals and bounds)
src/config.js             environment configuration, validated at startup against contracts/env.schema.json
src/lib/                  html escaping, http, static assets, security headers, validation engine, tokens,
                          markdown (safe subset), image (type from bytes), multipart, editor paths, projection,
                          a workbench answer's classification and its resolution against an outcome view
                          (outcome.js, outcome-view.js); data.js loads every JSON data file and validates it
                          against its contract
src/store/                lead storage: memory (tests), file (dev), Azure Table Storage (prod);
                          records.js + migrations/ validate records written and read back
src/store/content/        CMS content storage: memory (tests), file (dev), Azure Blob (prod); documents.js validates
                          every document against its collection's contract before writing and after reading
src/server/cms/           publishing service (lifecycle, visibility, revisions), public delivery, editor (/admin/content),
                          estate readings (readings.js: capture, history, the latest for public pages)
src/server/session.js     admin identity: the sealed session, sign-in and sign-out (sign-in.js), the viewer (viewer.js)
src/server/workbench/     the agentic workbench (/admin/workbench): conversations (store.js), the turn lifecycle
                          (service.js), the follower of a running run (observe.js), declared services and provider
                          inspections (declarations.js), evidence and verified pages (review.js), declared actions
                          (actions.js, none declared yet), a program's board and the network's tabs (programs.js,
                          machinery.js), the answers as drawn (outcomes.js), the outcome views' lifecycle and editor
                          (views.js, views-admin.js), the view data (view.js), every route (admin.js)
src/sfx-api/              the SideFX API client, identity operations, estate and declaration reads, objective runs
                          (runs.js), a run's event stream (stream.js) and its retained evidence (events.js); only the
                          composition root imports it
src/content/*.json        content as data: site, routes, navigation, footer, forms copy, messages, changelog …
src/content/pages/*.json  every page's copy as an ordered list of typed blocks
src/views/                layout, primitives, icons, blocks (renderer), features (bespoke visuals), pages,
                          cms/ (article, listing and video pieces), admin/ (editor pieces), workbench/ (workbench pieces)
src/generated/            GENERATED: runtime validators (forms, queries, env, records, external responses,
                          every data file), lead-form bundle, design tokens
contracts/                JSON Schema contracts (Ring 1), by area: lead-form, content, cms (one per content
                          collection, cms/input per editor form), policy, query, external, observed, migrations,
                          design, ui, assets
contracts/manifest.json   what validates what, and what is generated from what
contracts/boundaries.json every boundary, its contracts and how each is enforced
contracts/editor/         GENERATED: self-contained bundles that data files' "$schema" points at
contracts/generated/      GENERATED: enums and dispatches derived from sources of truth (routes, forms, icons …)
designs/tokens.json       design tokens (generate the CSS variables, JS colors, favicon and web manifest)
designs/sign-in-experience/  the sign-in experience design: open index.html; edit walkthrough.json (steps, copy)
                          or page.html (layout), then run npm run design:sign-in to re-render it from the code
designs/agentic-workbench/  the agentic workbench design (approved 2026-11-11): open index.html; workbench.html is
                          the clickable prototype (sample data, never served or deployed)
designs/gcp-integration/  the GCP integration program's plan (docs/gcp-integration/) in the workbench (draft 1,
                          2026-11-11): open index.html; workbench.html is the clickable prototype (sample data,
                          never served or deployed)
designs/capability-composer/  the Capability Composer (docs/capability-composer-plan.md, section 6) in the
                          workbench (draft 1, 2026-11-13): open index.html; workbench.html is the clickable
                          prototype (32 screens, sample data, never served or deployed)
designs/incident-operations/  cloud reliability, incident operations and run inspection in the workbench
                          (docs/incident-operations-plan.md; draft 1, 2026-11-12): open index.html; workbench.html is
                          the clickable prototype (sample data and two real runs; never served or deployed)
public/                   CSS, JS, icons, social image
test/contracts/           the authority: generic manifest- and registry-driven suite; every observed contract
                          is checked against one observation run of the running site (test/helpers/observe.js)
test/critical/            the five owner-approved outage-critical checks
test/invariants/          Ring 0 guards: import direction, security, privacy, durable lead storage, credential
                          containment, outage isolation, public pages that don't vary by session, verified bytes
Dockerfile                production container (node:24-alpine + app files)
infra/                    Bicep for a fresh Azure environment: no new one is stood up; removed when the move to Google Cloud completes
infra/gcp-integration/    the GCP environment: environment.json (its facts, stated once) and its OpenTofu profile,
                          planned and applied only through the estate's infrastructure capabilities by owner-approved
                          flights (README.md there)
scripts/contracts/        generate.mjs (all generated outputs, --check), compat.mjs (version gate), lib.mjs
scripts/design/           sign-in-experience.mjs (renders the sign-in walkthrough from the running code)
scripts/records/          p0-2-evidence.mjs: the GCP integration plan's first evidence against the SideFX API,
                          run by the owner from a terminal (docs/records/README.md); its waits and thresholds are
                          p0-2-evidence.config.json
scripts/gcp-integration/  the GCP integration program's tooling, run by the owner: bootstrap/ (owner bootstrap
                          runbooks) and capabilities/ (the builder of the estate's GCP plan and apply capabilities
                          and their flights, carried out through the installed sfx-api CLI); limits.json (its
                          waits, timeouts and limits); every input, output and answer validated by its contract
scripts/deploy-container.ps1  build in ACR + deploy to the existing www.sidefx.io app
scripts/deploy.ps1        provision a fresh environment from Bicep + zip deploy
docs/architecture.md      architecture model: rings, boundaries, contract catalog
docs/mission-plan.md      mission implementation plan: phases, invariants, decisions, status
docs/sfx-api-integration-plan.md  SideFX API integration (editor identity, estate readings): invariants, decisions, phases
docs/cms.md               content management and distribution: collections, lifecycle, visibility, editor, delivery
docs/identity.md          admin sign-in with a SideFX identity: sessions, access, break-glass, one-time setup
docs/estate-readings.md   facts read from the SideFX estate: capture in the editor, provenance, public stats
docs/workbench.md         the agentic workbench as built: objectives, declared services, approval, OV3 runs followed
                          as they run, outcomes and the review, answers drawn through outcome views, conversations,
                          projects, providers, programs
docs/workbench-plan.md    the workbench's build plan: decisions WD1-WD6, invariants W1-W9, routes, contracts
docs/outcome-views-plan.md  outcome views: how a workbench answer is drawn (W10, V1-V9, VD1-VD9), stages, contracts
docs/gcp-integration-plan.md  GCP integration in the workbench: build plan and its status: decisions GD1-GD15, invariants X1-X11 and the ones it changes, contracts as built, items, upstream requests
docs/incident-operations-plan.md  cloud reliability and incident operations: proposal, nothing built: the circuit, invariants RI1-RI16 as schema constraints, design choices RD1-RD13, the brief for designs/incident-operations/, stages, upstream requests
docs/boot-camp-plan.md    multi-cloud agentic engineering boot camp: proposal, nothing built: the delegation boundary, comparisons and their evaluation, the terminology map (SideFX, Microsoft, Google Cloud), invariants BC1-BC14 as schema constraints, design choices BD1-BD17, streams and items, upstream requests
docs/boot-camp-azure-terminology.md, docs/incident-operations-gcp-terminology.md  the vendors' own terms, checked and dated, for the boot camp (Microsoft) and incident operations (Google Cloud); docs/boot-camp-plan.md section 4 maps them
docs/capability-composer-plan.md  the Capability Composer (composing capabilities on a canvas and with OV3, in the workbench): proposal, designed 2026-11-13, nothing built: the model, invariants CC1-CC16 as schema constraints, design choices CD1-CD18, the brief for designs/capability-composer/ (32 screens), stages, upstream requests U29-U37; its source is docs/workflow-capability-orchestration-composer.md
docs/gcp-integration/     the GCP integration program's plan set, maintained here: the implementation plan, its
                          realization and provider verticals, the owner's directions and sources; records/ holds
                          the dated records of its units
docs/records/             dated evidence records, one file per run (none yet); README.md describes the P0.2 record's format
docs/testing.md           testing policy and the register of every check (test-analysis.md: findings and decisions)
docs/deploy.md            deployment guide
```

### Editing content

All copy is data in `src/content/`. Each JSON file starts with a `"$schema"` pointer to a self-contained editor bundle of its contract (`contracts/editor/`). VS Code validates and autocompletes as you type, offline, including links to registered pages and known icons. The server validates every file as it loads: a bad edit stops startup with every violation listed, and `npm test` fails the same way.

- **Page copy:** edit `src/content/pages/<key>.json`. A page is an ordered list of typed blocks (`hero`, `section`, `featureGrid`, `steps`, `split`, `quote`, `ctaBand`, …). Reorder, add or remove blocks freely. Rich text is structured, with no raw HTML, and internal links must point to registered routes.
- **Navigation, footer, SEO titles and descriptions:** `navigation.json`, `footer.json`, `routes.json`.
- **Changelog, roles, integrations, form labels and messages:** `changelog.json`, `careers.json`, `integrations.json`, `form-copy.json`, `messages.json`.
- **Articles, blog posts, videos, authors, categories, images:** not files. Editors manage them at `/admin/content`, and they are stored content: create, preview, publish, schedule, update, unpublish and archive with no commit and no deploy. See [docs/cms.md](docs/cms.md). The copy around them is data as usual: `articles.json` (public pages, share targets) and `cms-admin.json` (the editor).
- **The workbench:** its copy is `workbench.json` (the signed-in workbench), `workbench-machinery.json` (the network's tabs and the program views) and `workbench-front-door.json` (`/workbench`). Its projects are declared in `workbench-projects.json`, the services it offers and the providers it shows in `workbench-services.json`, and its programs in `workbench-programs.json`. The outcome views' editor has its own copy, `workbench-views.json`. Conversations are stored content, private to each person; the provider inspections people read from the registry are stored content too, each shown with whose read it is; and the outcome views are stored content, edited and published on the OV3 network's Views tab with no commit and no deploy. See [docs/workbench.md](docs/workbench.md).

### Adding a page

1. Add it to `src/content/routes.json`. Routing, the sitemap and the link contracts pick it up. A form page can declare `prefill` rules. Each rule names a form field and a parameter in the page's query contract, and both are checked at startup.
2. Create `src/content/pages/<key>.json`: its blocks, plus optional `styles` and `headSpacing`. That's all. A page made only of blocks needs no code; only a page with behavior blocks can't express (admin) has a module in `src/views/pages/`.
3. If you need a new block type or a bespoke visual, add a block schema in `contracts/content/blocks/` (or a feature in `src/views/features/` with its props schema in `contracts/content/features/`), then run `node scripts/contracts/generate.mjs`.

No inline `style=` attributes or inline `<script>`: the Content-Security-Policy blocks them. Put styles in `public/css/` and behavior in `public/js/site.js`. Brand colors are design tokens (`designs/tokens.json`).

### Changing policy

Security headers, CSP, caching, limits, endpoint paths, robots rules and storage timeouts are data in `src/policy/*.json`. They are validated against `contracts/policy/*` in the editor and at startup. If the schema refuses a value, that refusal is the invariant doing its job. Changing an invariant means changing its schema: bump the version and get a review.

## Deploy to Azure

SideFX is moving to Google Cloud (decided 2026-11-30): this is how production deploys until the cutover. The plan is [designs/gcp-cluster](designs/gcp-cluster/README.md).

Production is the existing App Service `sidefx` in `sidefx_group` (www.sidefx.io). It runs as a container built in ACR `bpmaiengineacr`. With the Azure CLI logged in:

```powershell
./scripts/deploy-container.ps1 -WhatIf     # preview every change
./scripts/deploy-container.ps1             # first deploy: storage, identity, roles, image, settings
./scripts/deploy-container.ps1 -SkipInfra  # later releases
```

See [docs/deploy.md](docs/deploy.md) for details, CI/CD, and the Bicep templates for standing up a fresh environment.

A feature's one-time setup (a role, a container, an app setting) is done directly in Azure until the cutover, recorded in the feature's doc, and added to the migration's inventory the same day. It never changes the deployment: see [What changes the deployment](docs/deploy.md#what-changes-the-deployment).

## Before going public

Phase 0 of [docs/mission-plan.md](docs/mission-plan.md) tracks every public claim and its decision (appendix A there).

- **Every claim without evidence was removed on 2026-11-10.**
  - The "50k+" stat and the OpenAI-attributed quote are gone.
  - The changelog and careers are empty, with honest empty states.
  - Integrations are presented as planned, not available.
  - Every product mock is labeled "Illustrative".
- **They can't come back unevidenced.** A quote or stat needs an `evidence` record (`contracts/content/evidence.schema.json`); the editor, `npm test` and startup all reject one without it. Publishing a release, a role or an integration again is a data edit (architecture rule 9).
- **Still open:**
  - Counsel needs to review the legal pages (`/privacy`, `/terms`).
  - Confirm the legal entity for `legalName` in `src/content/site.json`.
