# SideFX website: architecture analysis

**Critical product foundation (2026-11-14):** [estate-primary authoring and generic consumer DR](authoring-flight-foundation.md) is mandatory for authoring work. OV3 and the estate are primary; the consumer is a generic DR backup for repairs and outages OV3 cannot yet fulfill. Both use shared qualified contracts and existing execution mechanisms without a required frontier model. This requirement is open and is not established by the as-built claims below.

**Consumer target (2026-11-14):** [Consumer Stability Contract v1](consumer-stability-contract.md) establishes the stronger estate/Host API/consumer ownership boundary. The [gap audit](consumer-stability-audit.md) measures the current consumer against it and registers initially red contract observations. The as-built claims below do not establish conformance to that target.

**Architecture violation recorded (2026-11-16):** [composition is by reference](composition-by-reference.md). Capability composition was built as copying: a declaration imported whole and promoted as a clone, then a whole run copied into the candidate. The owner named it a major violation and set the policy that governs all work from that date: reuse what exists, keep cost proportional to what is authored, and stop when a limit is passed. The violation is recorded and not yet corrected; the as-built claims below do not establish conformance to that rule.

**Scope:** the web app in this repo (server, views, content, styles), its storage and its delivery path; and, outside the image, the repository's operator tooling (the GCP integration's scripts and the P0.2 evidence script), the GCP environment's OpenTofu profile and the records they keep, whose boundaries are contracted like every other (section 3, Classification).
**Lens:** separate **foundational invariants**, which are stable and enable everything downstream, from **variability**, where the end-user experience is expected to keep changing. Then define the **boundaries** and **contracts** between them.
**Method:** four independent analyses (boundaries and modules, invariants, variability, contracts), cross-checked against a computed import graph. Every defect listed under "Defects found" was re-verified against the code or the running app.

**Status (2026-11-12):** section 1 summarizes the system today and the original analysis. Sections 3, 7, 8 and 9 describe the system as built, content management ([cms.md](cms.md)) the GCP integration's workbench journey ([gcp-integration-plan.md](gcp-integration-plan.md)) and the workbench's outcome views ([outcome-views-plan.md](outcome-views-plan.md), stages 1–3) included; the two were built in parallel and merged on 2026-11-12. Sections 2, 4, 5 and 6 are the original analysis (2026-11-10) that the restructuring acted on; each ends with its outcome. Section 9 lists what is still open.

---

## 1. Summary

**Today:** the model in section 3 is built. Ring 0 code (`src/lib`, `src/server`, `src/store`, `src/sfx-api`) never reaches content or views, even transitively (guard G1). Every boundary has a registered, enforced JSON Schema contract: 50 boundaries, 282 authored contracts (section 9). Editors sign in with a SideFX identity through the declared SideFX API ([identity.md](identity.md)), and capture estate readings with it: facts read from the SideFX estate, stored with their provenance and rendered on public pages from the store, never the API ([estate-readings.md](estate-readings.md)). In the agentic workbench, people state an objective or start from a service the estate declares, approve it, and OV3 pursues it with their own SideFX session; the website follows the run's events on the server, and each conversation keeps the run's real turns, its declared outcome and its evidence; each answer is drawn through the view published for its outcome contract, generically, or as Markdown ([workbench.md](workbench.md)). Content is data: JSON files in `src/content/`, or stored documents (articles, videos, authors) edited at `/admin/content` with no commit and no deploy. Section 9 lists what is still open.

**The original analysis (2026-11-10):**

The core is in good shape where it matters most. The templating, HTTP, security and storage layers never import upward. HTML escaping is a small module with 27 dependents. One form schema drives both validation and rendering. Every page is checked against the CSP.

The problem is co-location. Several foundational invariants live in the same files as the copy, navigation and one-off features that change every week. So routine marketing edits land inside the blast radius of security-, routing- and storage-critical code. The worst cases:

- **`src/app.js`**: 552 lines with 17 responsibilities. User-facing copy, CSV headers and form-specific rules sit next to the CSRF, token, honeypot, rate-limit and admin-auth logic.
- **The server's startup path imports volatile content.** A typo in a nav label or changelog entry stops the process from starting, `/healthz` included.
- **The set of lead types is hand-copied in 8 places.** Miss one and leads still save, but they never appear in admin or the CSV. In production only.
- **Contracts are mostly prose.** Every file is `@ts-check`, but nothing runs a type check. The manual release path runs no tests at all.

The fix has two parts:

- **Structure:** move invariants into modules that volatile code depends on, never the reverse.
- **Enforcement:** **every boundary has a JSON Schema contract, with no exceptions** (section 3). **Validation is the enforcement mechanism**, and coverage is enforced through a boundary registry. The schema is the single statement of the rule. The server uses it at runtime for untrusted input, the editor uses it while someone edits content, and CI validates every content file and every observed payload against it. Tests stop restating shapes by hand, because hand-authored assertions are themselves variability: they drift, and they need edits whenever content changes. See section 7.

The defects in section 5 should be fixed first. They are small.

**Outcome:** done in that order. Phase 0 fixed the defects, Phase 1 made the contracts the enforcement layer, and Phase 2 separated the invariants from the variability (section 9).

---

## 2. System as analyzed (before the restructuring)

This is the system the analysis found. Today `src/app.js` is a 231-line composition root, page copy is JSON in `src/content/pages/`, and `src/views/pages/` holds only the admin, editor and CMS views. The current layout is in section 8.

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

**The governing principle, established 2026-12-22: the experience is the first upstream contract** ([Scenario-Driven Architecture](scenario-driven-architecture.md)). It stands above everything in this model. Every artifact traces upstream to the experience it exists to fulfill and downstream to the contracts, responsibilities, circuits and physical effects that fulfill it, and evidence returns through those same identities. The invariant core and the variability shell below are both downstream of an experience contract; a scene that holds several scenarios is a service; and code is decomposed by the obligations it fulfills, never by its shape. What this document records from before that date is evidence of what exists, never precedent against the principle. The owner: “That needs to be our gospel throughout the entire ontology, throughout the entire architecture.”

**Planned work invariant (owner clarification, 2026-11-15):** this applies to every foundational invariant OV3 uses for variable work, not only authoring. The capability composer turns declared intent and valid authorization into a deterministic retained flight plan. Existing execution machinery runs that plan. Landing records actual outcomes, evidence and deviations, including failed or unresolved work. Governed promotion can then turn qualifying work into a reusable workflow/composed capability for subsequent flights. A plan alone proves neither completion nor promotion. Unplanned work is an unaudited system vulnerability; ad hoc calls must not be retrospectively relabeled as planned execution. Variable work changes declared composition data within shared foundational contracts. Both the primary OV3/estate path and the generic consumer DR path obey this invariant.

**Ring 0 rule, established 2026-11-14: sfx-api is a stable foundation, not a feature backlog for the consumer.** The website uses established sfx-api operations. New reads of the estate, identity data or providers are declared estate capabilities invoked through existing authorized admission and run/output/evidence operations. The consumer must not invent an HTTP operation or response contract, even as an optional or fake-only implementation, and then request that sfx-api implement it. “API only” and a closed website policy were insufficient: that policy could itself grow. The independent [`architecture/sfx-api-boundary`](../contracts/architecture/sfx-api-boundary.schema.json) now governs shipped, schema-permitted and test-exercised operation surfaces through the generic contract suite. See [the boundary decision and its limits](sfx-api-foundation-boundary.md). A consumer feature does not authorize changing this invariant.

**Ring 0 rule, established 2026-11-16: composition is by reference, and cost is part of the model.** A composition is a scenario whose operations bind existing declared capabilities as providers. It names what it uses (identity, namespace, revision, digest) and never copies, re-expresses or regenerates a capability’s declaration or a run’s evidence: those stay where the estate retains them and are read by identity. A stored document’s size follows what the person authored, never what it refers to, and every member is closed and bounded so the whole document crosses every boundary it must. A limit that ordinary use passes is a stop, not a state to draw. Before a mechanism is proposed, the plan names what was read to establish that none exists, and states its cost: bytes per item, per revision, per request and per page, reads per view and per action, and how each grows. When the cheap path is missing, the work stops and goes to the owner; the expensive path is never built in its place. Importing a declaration whole, promoting by clone and capturing a whole run were built against this between 2026-11-15 and 2026-11-16, under approved plans that did not name them as departures. See [the decision, the violation as recorded and rules CE1 to CE8](composition-by-reference.md). A feature, a deadline or an earlier approval does not authorize changing this invariant.

**Ring 0 authoring invariant (clarified 2026-11-15): OV3 and the estate are primary; the consumer is generic DR only.** Its generic versioned grammar, schema evaluation, deterministic candidate/plan construction, typed bindings, transition semantics, projection, durable revisions and evidence acceptance must remain usable while the estate changes or is unavailable. Capability identity, subject, provider, language, producer forms and compatible profile/recipe definitions enter as data. The estate performs primary orchestration, effects, admission and domain fulfillment. Neither primary nor DR operation can bypass qualified contracts or minimum evidence requirements. Local construction grants none of those external authorities. The owner, 2026-11-17: “we need full ability to author a capability in the estate database without dependency on the estate itself” ([authoring-flight foundation](authoring-flight-foundation.md)). Built 2026-11-17: the website declares a capability directly in the estate database, and composition promotion uses it ([lifecycle, 2.7](composition-lifecycle.md#27-promote-the-consumer-declares-the-composition-as-a-capability)).

**The [authoring-flight foundation decision](authoring-flight-foundation.md) is mandatory:** qualify shared generic semantics before relying on them in either primary operation or DR. Consumer repair details and capability identities remain declaration data; no bespoke consumer path is allowed. The application/network must handle normal authoring without a frontier model, external coding agent or manual operator. Frontier assistance may repair an actual foundation defect through an explicit versioned release. Inference providers supply contracted proposals/judgments inside declared steps; they cannot rewrite control semantics or waive proof. This expanded invariant is an open implementation requirement, not covered by earlier deployment claims.

The [capability authoring lifecycle](capability-authoring-lifecycle.md) governs the complete process and its users: people establish intent and authorization; OV3 composes, initiates, supervises, resumes and returns authoring flights within that scope; the consumer provides generic DR construction, inspection and evidence verification; declared estate operations check, admit and execute. Exact checker delivery is a deterministic invocation responsibility. The flywheel is proven only when a subsequent objective successfully reuses the first cycle's admitted capability through the autonomous network, with traceable evidence and the same consumer artifact and Host operation surface. Foundation deployment is recorded separately from that end-to-end qualification.

Verification requires a consumer-owned minimum plus the producer schema associated with execution, retained with identity, revision, bytes and digest. Current metadata cannot reinterpret an earlier result. Exact request correlation alone is unverified; absent validation or provenance must never render as bound/stale verification. Profile definitions are reusable, but assessment and fulfilled obligations belong to the exact candidate, request, profile revision and invocation. Semantic edits invalidate current applicability even when the profile ID stays the same. Complete delivery is measured after projection, escaping and envelope serialization; an open payload schema or fixed size allowance is not forwarding proof.

**As built (2026-11-14, the authoring conformance build).** Ring 0 modules added: `src/lib/authoring-evidence.js` (final-call correlation and the verification minimum), `authoring-projection.js` (the one data-only projection), `authoring-profile.js` (definitions and candidate-scoped assessment), `admission-body.js` (the admission body, built and measured by the same function) and the consumer's own evaluator in `json-schema.js`; `src/lib/outcome.js` gains `structuredFit`, shared by retention and drawing. Server modules `authoring-evidence.js`, `authoring-requests.js` and `authoring-profiles.js` follow the same rule (handed what they read; no API client). `policy/workbench` v9 members: `authoring.projection`, `grammarForms`, `delivery` (`attachmentMaxBytes`, `admissionMaxBytes`), `verification`, `profilesKept`, `ov3.payloadContract`, and `retained.structuredPointer` and `structuredMaxBytes`; the evaluation profile is `policy/authoring-evaluation` v1. Registry entries added: `authoring-check`, `authoring-profile` (collection `authoring-profiles`), `author/checks`, `author/profile`, `author/requests`, `input/author-forms`, `workbench/authoring-verification`, `workbench/retained-result`, `workbench/retained-outcome`, `workbench/program-decision`, `workbench/input/program-decision`, `external/sfx-api/action-program-decision`, the estate contracts `program-decision-request`, `-read` and `program-decision`, and the observed contracts `consumer-decision-delivery`, `consumer-decision-cases`, `authoring-validation-corpus`, `authoring-verification`, `authoring-profile-scope` and `authoring-local-stability`. Versions advanced additively: `authoring-draft` v2 (accepts every v1 document), `conversation` v6 (turn attachment), `admission` v3, `workbench/view` v8 and `page-context` v17. No Host API operation was added and no guard was added or extended.

The [component port assessment](capability-authoring-port-assessment.md) records the historical partial implementation. The [conformance plan](authoring-conformance-plan.md) resolves the five review findings; [authoring governance](authoring-governance.md) records the deployed foundation, passing controlled observations and open live qualification. Registered JSON Schema contracts and the existing generic HTTP observations enforce local stability, execution snapshots, profile scope and measured transport behavior. Missing lifecycle coverage and live evidence remain explicit work under LC1–LC4; a green controlled suite is not full consumer or lifecycle conformance.

> **The mandatory rule: every boundary has a JSON Schema contract. No exceptions.**
> These principles apply to everything in the system: code, content, configuration, policy, inputs, outputs, storage, external services and delivery. Nothing crosses a boundary or carries policy without a contract. A contract that isn't enforced doesn't count.

What counts as a boundary (all of these need a contract):

| Boundary | Examples |
|---|---|
| **Inputs** | form submissions, editor posts, query parameters, request headers we interpret, environment and settings |
| **Outputs we produce** | rendered page data, form state, JSON responses (health), response headers, CSV exports, feed data, article structured data, served media, log records, the web manifest |
| **Storage** | records we write, records we read back (including older versions, through declared migrations), content documents and media |
| **External services** | every response we consume (managed-identity tokens, Azure Table queries, Azure Blob listings, SideFX API answers and refusals) and every entity we send (including the SideFX API sign-in body) |
| **Policy** | security headers, CSP, caching, limits, timeouts and thresholds. Policy is data with a contract, never a literal in code |
| **Content and design** | every content file, design tokens, editor bundles, client DOM hooks |
| **Delivery** | settings across Dockerfile, deploy script, Bicep and CI; health and build identity |

The deployment changes only when how the site is built, shipped or verified changes. A feature that needs infrastructure once (a role, a storage container, an app setting) gets it once, directly in Azure until the cutover to Google Cloud, and the feature's doc records it. The deployment gains no step and no check for it ([deploy.md](deploy.md#what-changes-the-deployment)).

How a contract is enforced:
- **At runtime** whenever data crosses a trust or process boundary: inputs, policy, content and settings at startup, storage reads and writes, external responses. Validators are generated from the schema; none are hand-written.
- **In tests** for every output we produce, checked against what the running app actually emits (`observed` in the manifest).
- **In CI** for every data file (manifest `sources`), for generated files (`--check`) and for contract versions (the version gate).
- **Coverage is itself a contract.** `contracts/boundaries.json` lists every boundary, the contract ids that govern it and how each is enforced. The generic suite fails if a listed contract is missing or not enforced.

Dependencies point **inward only**. Variability may depend on invariants. Invariants never import variability.

**Ring 1 is made of JSON Schema files, not code.** A contract exists when it has a schema, and holds when data validates against it. Ring 2 data (content JSON) and Ring 0 outputs (payloads, records, env) are both checked against Ring 1. **Foundational invariants are encoded in the schemas as constraints.** For example, the HTTP policy schema forbids `'unsafe-inline'` and requires `frame-ancestors 'none'`, so weakening an invariant takes a schema change, which means a version bump and a review, not a data edit. The workbench's delivered document is such a change: the one response that may carry inline styles and be framed by this origin, pinned value by value in `policy/http` v2 and reviewed by the owner (GD12 in [gcp-integration-plan.md](gcp-integration-plan.md)). Changing a contract means changing a schema, which is visible, versioned and review-gated.

```mermaid
flowchart LR
  subgraph R2["Ring 2 · Variability (changes weekly)"]
    copy[page copy · SEO text · nav · footer]
    data[changelog · careers · integrations · demo · stages · testimonials]
    feat[one-off features · product mocks]
    pcss[page stylesheets]
    msgs[labels · notices · validation messages]
    stored[articles · videos · authors · categories · media<br/>stored content, edited at /admin/content]
  end
  subgraph R1["Ring 1 · Contracts = JSON Schemas (versioned, change deliberately)"]
    routes[route.schema.json]
    leadforms[lead-form/*.schema.json · lead.schema.json]
    pctx[page-context · form-state schemas]
    env[env.schema.json · health.schema.json]
    hooks[tokens · content · outbound-links schemas]
    policy[policy/* schemas<br/>http · endpoints · crawlers · storage · cms]
    cms[cms/* collections · cms/input/* editor posts]
  end
  subgraph R0["Ring 0 · Foundational invariants (rarely change)"]
    html[escaping · html/raw]
    sec[CSP · security headers · no inline code]
    edge[HTTP edge · static fingerprinting]
    pipe[anti-abuse pipeline · validation engine]
    store2[LeadStore · record shape · keys]
    tokens[design tokens]
    cstore[ContentStore · publishing lifecycle · visibility]
    md[Markdown subset · image type from bytes · multipart]
  end
  R2 --> R1 --> R0
```

### Classification

| Element | Ring | Why |
|---|---|---|
| `html`/`raw` escaping semantics | 0 | Every view's safety depends on it. A behavior change is a security change |
| CSP, security headers, no inline style or script | 0 | Every response depends on it, and the browser enforces it. One response class aside: the delivered document, below |
| The workbench review's two response classes: the delivered document (a sandbox with no allowances, no script source, inline styles and `data:` images only, framed by this origin only) and the review page that frames it (the site's set with `frame-src 'self'`); every other response keeps the site-wide set | 0 | A delivered page is the API's bytes, never the website's: it must run nothing, load nothing and send nothing ([workbench.md](workbench.md)) |
| Verified bytes: the review's page route serves a delivered page only when its SHA-256 equals a digest the run's retained outcome named | 0 | A wrong page looks like a page, and would claim a verified delivery (G14) |
| HTTP edge: `send`, ETag, compression, asset fingerprinting | 0 | Every response depends on it |
| Anti-abuse order: origin → type → size → rate limit → honeypot → token → validate → save | 0 | Security behavior. Must not move when a form's copy changes |
| LeadStore interface, record shape, PartitionKey/RowKey scheme | 0 | Persisted data outlives code. Changing it is a migration |
| ContentStore interface and document layout (`<collection>/<id>.json`, `binary/<id>`) | 0 | Stored content outlives code. Every store validates a document before writing it and after reading it |
| Publishing rules: unique slugs that freeze on publication, references that exist, allowed transitions, visibility computed on read, stale edits refused | 0 | Permanent URLs, and what readers can see, depend on them ([cms.md](cms.md)) |
| Editor post order: same-origin → content type → body limit → signed token → input contract | 0 | Security behavior, like the form pipeline |
| Admin sign-in order: same-origin → content type → body limit → shared admin lockout → signed token → input contract → SideFX API → access policy → sealed session | 0 | Security behavior; the editor post order with the lockout added, because it comes before authentication ([identity.md](identity.md)) |
| The SideFX API client: named operations only, every request and answer validated, no redirects, timeouts, a size cap, retries only for retryable reads, value-free logs | 0 | The only way the website reaches estate and identity data (plan H1: API projections only, never a database). **Owner exception, 2026-11-17:** authoring declares in the estate database directly (see the approval row below) |
| The established sfx-api transport boundary stays unchanged as estate capabilities vary; optional operations and fake responses cannot enlarge it | 0 | Estate declarations supply new reads and behavior through existing authorized operations. `architecture/sfx-api-boundary` independently constrains configured, permitted and exercised surfaces; a consumer policy version bump cannot authorize a new Host operation |
| Composition by reference: a composition binds existing declared capabilities as providers and carries pins and bindings only; no declaration, DSL, step or run evidence is copied into a stored document, a request, a page or a test case | 0 | A copy grows with what it copies, goes stale against its source and cannot be undone by removing a reference. Reuse is what keeps the estate’s 800 and more capabilities one set ([CE1, CE2, CE7](composition-by-reference.md#3-the-policy)). Not held as built: import, clone promotion and whole-run capture are the recorded violation |
| Cost as part of the model: every stored member closed and bounded, a document’s size proportional to what was authored, a plan’s cost stated before its approval, a limit passed in ordinary use treated as a stop | 0 | An expensive design is paid on every read, every revision and every page from then on, by every later feature. The bound is where it shows first ([CE3 to CE6](composition-by-reference.md#3-the-policy)) |
| The sealed admin session (AES-256-GCM, validated after unsealing, rechecked against the API within policy bounds), and the admin gate (one lockout, roles) | 0 | Who may change content and read leads. A stolen cookie is an admin session on this site only, never an API session |
| Estate readings: read with the editor's own SideFX session (never a machine credential), the answer validated by its contract, one value by a closed projection, stored immutable with its provenance (SHA-256 digest of the answer, origin, operation, observed time, who captured it); public pages render the stored value, never the API | 0 | A public number from the estate carries its evidence (plan H12), and the public site stays independent of the API (H6, H7) ([estate-readings.md](estate-readings.md)) |
| Authorization and explicit approval before admission, once, through the established Host operation. **Owner exception for authoring, 2026-11-17:** a composition's promotion is declared in the estate database; the person's signed post is the explicit approval and the declaration runs under the website's database identity, with no admission and no sfx-api call | 0 | A run spends the person's session. The current implementation pins OV3 and a closed action map in `policy/workbench`; that is an as-built limitation, not a foundational requirement to hard-code every capability identity. Runtime admitted declarations must preserve authorization/approval; the migration is F05 in the [consumer audit](consumer-stability-audit.md) |
| The workbench's follower: one per running run per process, reading the run's event stream with the person's bearer, bounded by policy, handed read functions only, holding the bearer in memory no longer than the person's session | 0 | Observation is not execution (X2), and the bearer never outlives its session (X11) |
| The Scene Builder's composition worker (`src/server/workbench/scene-compositions.js`): the driver of the consumer's agent loop (AGENTS.md rule 20), started by one approval and running in the process that took it. It admits the recipe's station calls one at a time, each written with its idempotency key before it is sent (W2), within the person's hourly admissions and one running composition per person (W7). It holds the person's bearer in memory only while it runs and stops before its next admission or read when their session ends (X11, through the same signal that stops the follower). A composition whose worker stopped without recording a result (a restart, a deploy) is recorded uncertain when it is next read, as a stranded turn is | 0 | One approval is the person's consent to the recipe's runs and no others, and the bearer never outlives its session. The owner kept the worker, 2026-11-21: “Proceed with the fixes, keep the worker, and take the publish, editions, and lesson picker out of the change.” |
| Markdown subset (raw HTML never passes through), image type decided from the bytes, multipart parser | 0 | Everything an editor writes reaches readers through them |
| Outcome classification, pointer resolution and revision lifecycle | 0 | Published presentation can change without affecting retained outcome data or run state |
| Capability authoring: grammar v1's construction (`src/lib/authoring.js`): the candidate's digest over the document only, artifacts in named digest domains, diagnostics, each check's request text and the binding of estate evidence by that exact text | 0 | Every draft, whatever its capability, subject, provider or profile, goes through the same mechanism; a rename never changes a candidate, and estate evidence is about this candidate only when the estate received exactly its request |
| Declared-schema evaluation (`src/lib/json-schema.js`): a draft's declared schema held to the supported vocabulary's contract, then evaluated completely in a time-bounded vm context | 0 | A declared schema varies with every capability, so no validator can be generated for it without putting each capability into the build (C08). This evaluates an author's data; the website's own contracts keep their generated validators. `observed/authoring-validation` holds it to Ajv |
| Design tokens (`:root` custom properties) | 0 | Every stylesheet derives from them |
| Route registry *schema* (path, key, form id, sitemap, noindex) | 1 | Drives routing and sitemap. Entries change; the shape must not |
| Content meta-rules: every block and feature has a closed props contract; rich text is safe; links resolve to registered routes or the outbound allowlist; assets exist; claims carry evidence; fact collections are 0..n | 1 | Every page and feature depends on them. They change only through a reviewed decision |
| Per-feature and per-block props contracts (`contracts/content/features/*`, `contracts/content/blocks/*`), including their layout limits | 2 | Feature-owned. They version like every contract, and a bump is a feature change made by whoever changes the feature (decided 2026-11-10, [test-analysis.md](test-analysis.md) section 3) |
| Lead-form schema: form ids, field names, types, `max`, option *values* | 1 | Shared by validation, storage, CSV and admin. Field names are stored data |
| PageContext, FormState | 1 | Server ↔ view boundary |
| Content collections (`cms/*`), editor input (`cms/input/*`), publishing policy (`policy/cms`) | 1 | Shared by the content store, the publishing service, the editor and public delivery |
| SideFX API contracts (`external/sfx-api/*`), client and session policy (`policy/sfx-api`), the sealed session, sign-in posts and view data (`identity/*`), the recorded actor (`identity/actor`) | 1 | Shared by the client, the session, the gate, the editor and stored content |
| Estate reading contracts: the circuit catalog answer (`external/sfx-api/circuits`), the reading kinds (`policy/estate-readings`), the stored reading (`cms/estate-reading`), the capture post (`cms/input/reading`), the evidence kind `estate-reading` (`content/evidence`) | 1 | Shared by the client, the readings service, the editor and public pages |
| Who may use which admin surface (`src/policy/access.json`) | 2 | Editors come and go; currently a data edit and a deploy. Any future authoritative grant facts must use the established Host boundary and estate declarations, not a consumer-requested API extension |
| Which estate readings exist (`src/policy/estate-readings.json`), and the readings themselves | 2 | Facts. A new kind is a data edit; a reading changes with the estate and is captured in the editor, with no commit and no deploy |
| Which services, providers and programs the workbench offers (`src/content/workbench-services.json`, `workbench-programs.json`) | 2 | Facts, 0..n. Currently bundled data and therefore release-coupled. U10 now asks the estate to declare offering-discovery capabilities consumed through existing Host operations; it does not ask sfx-api for a new read. The runtime-declaration migration remains open ([consumer audit](consumer-stability-audit.md)) |
| Env manifest, `/healthz` payload incl. `build`, `BUILD_ID` | 1 | App ↔ platform, deploy script and CI |
| CSS class and JS hook names, outbound-link allowlist | 1 | View ↔ stylesheet/behavior, and a security policy |
| Page copy, SEO titles and descriptions, nav, footer | 2 | Marketing evolves continuously |
| Field labels, option labels, notices, validation messages | 2 | Copy, which also needs to be localizable |
| Demo data, stages, page composition (which blocks, in what order) | 2 | Content |
| **Facts:** releases, open roles, integrations, customers, quotes, numbers | 2 | They record the state of the world. Their count and status change with reality, not with design (below) |
| Footer features, product mocks, page sections | 2 | Features come and go |
| Page stylesheets | 2 | Visual iteration |
| Articles, blog posts, videos, authors, categories, media, publishing settings | 2 | Stored content: edited at `/admin/content`, with no commit and no deploy |
| Outcome view declarations | 2 | Stored content edited on the OV3 network's Views tab. Publishing changes the presentation of retained outcomes without a deploy. [Outcome views plan](outcome-views-plan.md) |
| Capability drafts and their kept revisions | 2 | Stored content, one person's, edited at `/admin/workbench/author` with no commit and no deploy. A new capability, subject or profile is a draft, never a consumer change ([port assessment](capability-authoring-port-assessment.md)) |

**Operator tooling, outside the image.** The repository also holds tooling the owner runs from a terminal: the GCP integration's runbooks, capability builder, plan script and qualification (`scripts/gcp-integration/`) and the P0.2 evidence script (`scripts/records/`), with the GCP environment's OpenTofu profile (`infra/gcp-integration/`). None of it is in the image, and nothing under `src/` imports it (G1); it imports inward only (`src/lib`, and the website's own API client for P0.2). The rules above apply to it as to the site: every input and output it reads, writes or sends has a contract, and its facts and bounds are data, never literals in code.

| Element | Ring | Why |
|---|---|---|
| The tooling's code: runbooks, builder, plan script, qualification, P0.2 evidence script | outside the rings | Owner-run, never shipped. It reads the environment's facts and its own waits, timeouts and limits from the data below, never from literals in its code, and validates each value it reads, writes or sends before it uses it (tool-validator, section 7.2) |
| The tooling's configurations and the environment's facts (`scripts/gcp-integration/**/*.json`, `infra/gcp-integration/environment.json`), its waits, timeouts and limits (`scripts/gcp-integration/limits.json`, `scripts/records/p0-2-evidence.config.json`), and the records it keeps (`docs/gcp-integration/records/`, `docs/records/`) | 2 | Facts and policy as data: a project, a workspace, a vault reference, a bound or a record changing is a data edit, validated where it is read and in CI (manifest directory sources). Records are 0..n |
| The tooling's contracts (`contracts/gcp-integration/`, `contracts/external/sfx-estate/`, `contracts/records/`), the gcloud and Kubernetes answers among them | 1 | Shared by the tool that validates and the records CI validates; weakening one is a version, as for every contract |
| The OpenTofu profile (`infra/gcp-integration/revision-*`) | 2 | Environment data: planned and applied only through the estate's infrastructure capabilities, and only a saved plan whose digest the owner approved is applied; never deployed with the site. Its backend and its project and region must be the ones `environment.json` states, or plan-revision.mjs sends nothing |

### Facts are variability: the room for optionality must persist

Some Ring 2 data records facts about the world: releases, open roles, integrations, customers, quotes and numbers. How many there are, and what state each is in, changes with reality. **A change in the facts must be a data edit.** Examples: no open roles right now; a planned integration becoming available; a quote arriving with written permission. If a change like that needs code or a new contract version, the boundary between invariant and variability is in the wrong place.

**The evidence.** Removing the unevidenced claims (mission plan, Phase 0) took more than data in three places:
- **Fact collections were declared non-empty.** The changelog and careers contracts had `minItems: 1`, so the contracts asserted that a release and a role exist. Emptying them needed new contract versions and new code paths.
- **Derived lists assumed facts exist.** The generated role-slug list had no form for "no roles".
- **State lived outside the data.** Whether a mock is illustrative, or an integration is available, was carried by prose and by renderer code, not by contracted fields.

**The rules:**
1. **Fact collections are 0..n.** The feature that renders a collection carries its empty state as data, and the renderer handles the empty case generically.
2. **A fact's status and provenance are contracted fields from shared definitions.** These are evidence (`content/evidence`), availability (available or planned) and illustrative. Renderers show them generically, so a fact changing state is a field edit.
3. **Removing content never removes capability.** The block type, feature, route, feed and contract stay in place, so publishing again is a data edit. Today's honest "none" must not close tomorrow's option.
4. **Generated lists derived from facts handle the empty set** (they accept nothing). The generator does this once, for every derived list, not case by case.
5. **Non-empty constraints remain right for composition.** A block that's present must have content: a steps block with no steps is meaningless, and the author removes the block instead. The test: does the count describe the world (a fact, so 0..n), or the page's structure (composition, so `minItems` is fine)?

### Flights: foundation invariant, mission variability

**Owner decision, 2026-11-15 (flight `frontier-flight-foundation-consumer-20261115`).** Every flight is composed from two parts, and only one of them belongs to the flight.

- **The flight foundation** is the invariant. It is versioned, contracted (`contracts/flight/foundation`) and identical for every flight:
  - **Open:** read the exact plan revision, verify SHA-256 of `objective + NUL + stepsJson`, approve that digest, begin the recording.
  - **Step obligations:** every step has a typed input, a pinned action with its input and output contracts (an estate capability, or a Frontier script at its digest), validation of its complete bound input before any effect, explicit acceptance, and its runs retained.
  - **Transitions:** a closed set.
  - **Close:** retain local work, attach every run, complete the recording with actual outcomes and deviations, read it back.
  - **Determinism:** canonical serialization (object keys by UTF-16 code units, strings and numbers as `JSON.stringify` writes them, digests over the canonical bytes). A schema judge that cannot finish makes no claim: the answer is `unavailable`, never a refusal.
  - **Executors:** a plan whose steps are all estate steps is flown by `fly-flight-plan`; any other plan is flown by its Frontier executor under the same foundation.
  - **Classes:** each class fixes required steps; `authoring` fixes the eight authoring stages.
- **The mission** is the variability. It carries only what makes this flight this flight: objective, identities, inputs, steps (purpose, dependencies, executor, pinned action, input, output contract, acceptance), obligations and outputs (`contracts/flight/mission`). Identities and values are data.

**The rules:**
1. **A plan is composed, never hand-written.** `src/lib/flight.js` `composeFlight` composes the mission and the pinned foundation into a plan with a canonical digest, and projects it into the existing estate recording format (`estate-flight-plan.v1` header and steps, the `flight-promise.v1` promise). The same mission and foundation give the same bytes. The authoring flight is the `authoring` class of the same composer; there is no second composer. Its answer holds to `contracts/flight/composition`, and its one entry point (`src/lib/flight-release.js` `composeRequest`) is what the DR tool and the estate call. The two foundation flights that build and declare the first release are recorded by the existing recorder, because the release they build does not exist until they land; every plan recorded after that is composed.
2. **A plan carries only its variability.** The foundation appears in a plan only as its pin (id, version, digest). A mission cannot declare or change open, close, step obligations or transitions; the composer refuses it (`ENVELOPE_OVERRIDE`).
3. **No fallbacks, defensive branches, recovery routes or retries.** A step meets its acceptance, or the flight stops with the step's actual state (failed, refused, uncertain) retained. `recover`, `retry`, `fallback`, `waitWhen` and alternate routes are refused at composition (`ROUTE_NOT_PERMITTED`). There are no alternate read paths. Different work is a successor revision of the plan.
4. **Refusal is exact.** A mission that misses an obligation yields its refusal code and no plan. Each code is listed in the foundation contract.
5. **Changing the foundation is a release.** An envelope or obligation change is a new foundation version, qualified on the shared case corpus before adoption, then declared in the estate. An active plan keeps the foundation it pinned.
6. **One release, two places.** The consumer is the normative source and the DR backup. A release is identified by its release document (`contracts/flight/release`, `scripts/flight/release.mjs`): the foundation pin, the contracts, the entry point and every module it loads, the case corpus and the composition context, all by digest at one commit. The estate declares the same release as the primary path by running that same entry point, and is measured byte-identical on the release's cases (flight `frontier-flight-foundation-estate-20261115`).

---

## 4. Where invariants sat in the blast radius (the original analysis)

Ranked by risk. Each item names the coupling and the separation that removes it. The outcome of each follows the list.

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

**Outcome (as built):**

| # | Outcome |
|---|---|
| 1 | Done. `src/app.js` is the composition root (231 lines). The form pipeline, admin, admin authentication and health are modules in `src/server/`; notices and form copy are data (`messages.json`, `form-copy.json`) |
| 2 | Resolved by contracts instead of lazy loading. Content is JSON that its contract checks in the editor, in `npm test` and at load, so a broken file fails CI before it can reach production. `src/app.js` is the only server module that imports content (G1) |
| 3 | Done. The form ids are the files in `contracts/lead-form/` (generated `form-ids`); `LEAD_TYPES`, the CSV columns and the admin counts derive from them |
| 4 | Done. Field names, types, limits and option values are the lead-form contracts, labels are `form-copy.json`, and the meta-contract `lead-form-definition` refuses the reserved names |
| 5 | Done. `routes.json`, `navigation.json`, `footer.json`, `outbound-links.json` (a literal list) and `site.json`. A form route declares its thanks page, and the thanks path is derived from the form's path |
| 6 | Done. `primitives.js`, `icons.js` (an unknown name throws) and `features/*`, the Toptal badge among them; the footer renders its features from content |
| 7 | Partly. Brand colors are tokens (`designs/tokens.json`) that generate the `:root` region of `site.css`, the JS colors, the favicon and the web manifest. Not built: splitting `site.css` (home and admin rules are still in it), and a check that every `var(--x)` is defined and raw colors appear only in an allowlist |
| 8 | Done. `features/stage-nav.js` and `content/stages.json`; pages never import pages (G1) |
| 9 | Open. `raw()` is used in 21 view files, there is no escaping `svg` tag, and nothing checks what `raw()` receives. G5 checks end to end that visitor-supplied values are escaped. A check on `raw()` would be a new Ring 0 guard, which needs the owner's approval ([testing.md](testing.md)) |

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

**Outcome:** D1–D5 were fixed in Phase 0. D6: every class a page renders must be styled or be a declared hook (`observed/rendered-classes`). D7: the contact form's careers field is now `position`; admin counts still cover only the most recent `admin.listLimit` leads (policy), and the view says so when the listing reaches that limit; the deploy script's self-test serves health bodies from `test/fixtures/`, which are validated against the health contracts.

---

## 6. Contracts between boundaries (the original analysis)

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
| CSP vs markup | security ↔ views | `lib/security.js` | observation tests (style and script); inline handlers on 3 pages only | Unify into one helper over every page |
| Outbound links | views ↔ policy | `content/site.js` | 4 test files | Good, but the list is derived from content |
| Content shapes | content ↔ views | JSDoc | changelog tested; icons fall back silently | Partial |

**Target:** every row becomes a JSON Schema from the catalog in section 7.2. Rows that link two parties (lead types, PRG targets, nav links) become references to generated enums (section 7.3), not hand-written cross-checks.

**Outcome:** built. Every row is governed by a contract in the catalog (section 7.2). The hidden fields' names are reserved by the lead-form meta-contract, and port 8080 and the setting names are checked across `.env.example`, the Dockerfile, the deploy script and Bicep (`env-ports`, `env-settings`).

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
| **Editor** | Content files (`src/content/**/*.json`) | Each file declares `"$schema"`, and VS Code validates and autocompletes while it's being edited. Mistakes appear before any commit |
| **Runtime** | Everything that crosses a trust or process boundary: form submissions, query parameters, the environment, every policy and content file at load, lead records and content documents written and read back, editor posts, and responses from Azure | Generated validators run on each crossing. `config.js` validates the environment at startup and fails fast. `src/lib/data.js` validates every data file as it loads and refuses a file with no contract |
| **CI / tests** | Everything else: every content file, generated artifacts, and every observed contract (page context, form state, leads, health, headers, feeds, CSV, logs, Table entities, rendered classes) | One generic suite iterates `contracts/manifest.json` (data file → schema). One observation run (`test/helpers/observe.js`) produces the values of every observed contract, and the suite validates them. Adding a contract means adding a schema and a manifest line, not a test ([testing.md](testing.md)) |

### 7.2 Contract catalog

The catalog as built. Every row is listed in the boundary registry (`contracts/boundaries.json`), which names the boundary, the contract ids and how each is enforced. The contract suite fails if a listed contract is missing, unregistered, or claims an enforcement it doesn't have.

**Enforcement modes** (the registry's `enforcedBy` values):
- **runtime-validator**: a generated, dependency-free validator runs in the server on every crossing (`src/generated/**`: a manifest validator, or a bundle generated into `src/generated/`).
- **tool-validator** (registry v4): a generated, dependency-free validator that a repository tool calls on its own crossings, before it uses, writes or sends the value (a bundle generated into `scripts/<tool>/generated/`, never in the image). The suite tells the two apart by where the bundle is generated.
- **runtime-data**: the file is validated when it's loaded (`src/lib/data.js` via `src/generated/data-contracts.js`). An invalid file stops startup and lists every violation. A data file with no contract is refused.
- **manifest-source**: the generic suite validates the file in CI (`contracts/manifest.json` `sources`).
- **editor-bundle**: the file's `$schema` points at a self-contained bundle, so VS Code validates it as it's typed.
- **observed**: integration tests validate what the running app actually emits.

| Boundary | Contracts | What the schema pins (invariants as constraints) | Enforced by |
|---|---|---|---|
| **Inputs** ||||
| Form submissions | `lead-form/contact`, `lead-form/getStarted`, meta-contract `lead-form-definition` | Field types, `maxLength`, option `enum`s, `required`, `additionalProperties: false`; reserved names (`id`, `type`, `createdAt`, `source`, `userAgent`, `website`, `_token`) are refused by the meta-contract | runtime-validator, manifest-source |
| Query parameters | `query/contact`, `query/admin`, `query/asset`, `query/articles`, `query/editor`, `query/workbench` | Only declared parameters are read; role slugs and topics are generated enums; `?v` is an 8-hex fingerprint. Views never receive the raw query string | runtime-validator, observed |
| Request headers | `request/headers` | Every header server code interprets, with its bounds (hosts, forwarding headers, origin, referer, content type and length, credentials, conditional and encoding headers, user agent). The edge removes a violating value before any code reads it; undeclared headers are never read | runtime-validator (the observation tests prove the edge applies it) |
| Environment and settings | `env`, `env-settings`, `env-ports`, `env-proof` | Every variable's type, pattern and production requirement; setting names and ports agree across `.env.example`, Dockerfile, deploy script and Bicep; the local proof's settings (`.env.proof`, [sdlc.md](sdlc.md)) are valid and hold no secret and no Azure storage | runtime-validator (startup), manifest-source |
| Editor input | `cms/input/*` (article, restore, delete, author, category, video, settings, upload) | Every form post of the content-management interface, read only after the same-origin check, the content-type and body limits and a signed token bound to the editor | runtime-validator, observed |
| Workbench input | `workbench/input/*` (objective, service, approve, action, cancel, restore, rename, move, pin, archive, delete, inspect; the Capability Composer's `compose-*`) | Every workbench post, read only after the same-origin check, the content-type and body limits (`policy/workbench` `formBodyBytes`) and a signed token bound to the viewer. An objective is bounded and never blank; a move names a declared project or none. A service post names a declared service and an input within that service's own rule (the generated dispatch `workbench-service-inputs`), and an inspect post a declared provider. The notice a redirect carries is a closed set (`query/workbench`) ([workbench.md](workbench.md)) The Capability Composer's posts (docs/capability-composer-plan.md 7.5) are closed per intent: a layout edit has no member for meaning and a change of meaning none for a position (CC2); placing names a capability and a position only, never a name, digest or port (CC3); every edit of meaning carries the candidate revision its form showed, and a form for an earlier one changes nothing. | runtime-validator, observed (the action post, which no declared action can reach yet: runtime-validator only) |
| **Policy** (data, never literals in code) ||||
| HTTP policy | `policy/http` | The site-wide CSP may never contain `'unsafe-inline'` and must include `frame-ancestors 'none'`, with `X-Frame-Options: DENY`. v2 (GD12) adds two response classes, every value `const`: the delivered document (`sandbox` with no allowances, `default-src 'none'`, inline styles and `data:` images only, `frame-ancestors 'self'` and `SAMEORIGIN`, `private, no-store`) and the review page (the site-wide set with `frame-src 'self'`). HSTS minimum; cache classes; body, rate, token and admin limits with bounded ranges; health readiness timeout | runtime-data, manifest-source, editor-bundle |
| System endpoints | `policy/endpoints` | `/healthz`, `/healthz/ready`, `/robots.txt` and `/admin` are `const` (deployment and crawler contracts); every other endpoint may never shadow a registered page; `adminCsv` must stay under `/admin`; aliases must target registered pages | runtime-data, manifest-source, editor-bundle |
| Crawler policy | `policy/crawlers` | `robots.txt` rules must contain a `*` rule that disallows `/admin` | runtime-data, manifest-source, editor-bundle |
| Storage client policy | `policy/storage` | Azure API versions and the token resource are `const`; page size ≤ 1000 (Azure's limit); retryable statuses limited to 408, 429 and 5xx, so a conflict or precondition failure is never retried | runtime-data, manifest-source, editor-bundle |
| Publishing policy | `policy/cms`, `policy/youtube-csp` | Listing, search and feed bounds; the public read cache is at most 300 s, so an unpublish takes effect everywhere within it; the media limit sits below the media contract's ceiling and every accepted type has exactly one extension; the YouTube origins are `const`, and the CSP must frame only the embed origin and allow the thumbnail origin | runtime-data, manifest-source, editor-bundle |
| Workbench policy | `policy/workbench` | The OV3 entry (capability, namespace, input contract) is `const`, so pointing the workbench at another capability is a schema change; so are the declared actions, a closed map that v3 leaves empty until an action's capability and input contract are declared. Every limit (W7), poll and cache interval, the unsettled-admission timeout and the post bound has a bounded range, and so does each bound v2 and v3 add: the outcome views' (`outcomes`: parse depth and members, blocks, bindings, maps, labels, table rows, nesting, a view's and a document's size, the view cache) and the reply kept (`retained.replyMaxChars` up to 64,000, VD6); the follower's (`observe`), what a finished turn keeps (`evidence`), the delivered page's size and time in memory (`review`), the declaration cache, and the provider inspection's allow-listed result sets and sizes (`inspection`) (X4) v4 adds `compose`: the Capability Composer's bounds, each with a range within its stored contract's, and `compose.roles`, which contract roles are a card's inputs and products (the literal moved out of the declarations' code, CC14). | runtime-data, manifest-source, editor-bundle |
| **Outputs we produce** ||||
| Rendered pages | `route`, `page-context`, `form-state`, `cms/editor-view`, `workbench/view` (shared `workbench/journey`) | Route paths, keys, unique titles, form ids and declarative prefill rules (each rule names a form field and a declared query parameter); the data every view receives. Every optional block of the workbench's view data has an explicit state, and every word about a service, a step, an outcome, a basis row or a provider fact arrives as data, never from the copy (X1, X8) | manifest-source, observed (full observation run) |
| Workbench state | `workbench/state` | The answer an open conversation polls while a turn is admitting or running: phases, run states, elapsed time and, for a running turn, its progress revision and observation state (v2, GD9); never content or credentials. Validated before it is sent | runtime-validator, observed |
| Workbench views | `workbench/outcome-view`, `workbench/outcome-model`, `workbench/view-record`, `workbench/view-revision`, `workbench/primitives/*`, `workbench/input/view-*` | A closed vocabulary of primitives with pointer bindings. Declarations, display models and revision snapshots have their own contracts. Preview samples come from the editor's own retained outcomes | runtime-validator, observed |
| Response headers | `observed/response-headers` | Security headers and cache classes on every response, as the HTTP policy defines them; no response sets a cookie. v4: the delivered document's class with its own pins; every other class keeps the site-wide ones, the review page's included | observed |
| Health | `health`, `health-ready` | `/healthz` carries `build`; readiness carries the lead and content store kinds and both checks | observed, manifest-source (deploy-script fixture) |
| Feeds | `observed/robots`, `observed/sitemap`, `observed/atom-feed`, `observed/articles-feed` | Each feed is served as the exact serialization of a contracted model; the sitemap lists every listed article | observed |
| Articles: structured data and media | `observed/article-jsonld`, `observed/media-response` | The JSON-LD each article page emits (Article, VideoObject, BreadcrumbList); media served with immutable caching, `nosniff` and a sandbox CSP | observed |
| CSV export, logs | `observed/csv-export`, `observed/log-record` | Column set derived from the lead forms; structured log record shape. No record carries lead content, a credential, an objective, a reply, a view declaration, label or bound value (log-record v4, V8), a feedback answer or a page; `bytes` is only a count (log-record v5, X9) | observed |
| Web manifest | `assets/webmanifest` | Generated from design tokens | manifest-source |
| Classes and client hooks | `ui/hooks`, `observed/rendered-classes` | The hooks each client script depends on, one hooks file per script (`site.js`, `workbench.js`, `workbench-door.js`, `workbench-views.js`, `workbench-compose.js`, which also sets declared SVG geometry attributes and never `style` or an event handler: `ui/hooks` v4); every class a page renders, or the script adds, is styled (generated `css-classes`) or is a declared hook (generated `ui-hook-classes`); the script uses exactly the declared hooks | manifest-source, editor-bundle, observed |
| **Storage** ||||
| Writes | `lead`, `external/table-entity` | Stored record: system fields plus exactly one form's fields | runtime-validator, observed |
| Reads | `lead`, `migrations/lead`, `observed/lead-check-report` | Older records are upgraded only through declared migrations; anything else is reported, never silently dropped | runtime-validator, runtime-data, observed |
| Content writes and reads | `cms/article`, `cms/revision`, `cms/author`, `cms/category`, `cms/video`, `cms/media`, `cms/settings`, `cms/estate-reading` (shared definitions `cms/defs`; the recorded actor `identity/actor`: a Basic user name or a SideFX identity) | Every content store validates each document before writing it and after reading it. Scheduled and published articles have a body and an author; anything that has been public has a publication date. The publishing service adds what one document can't show: unique slugs that freeze on publication, references that exist, allowed transitions, stale edits refused | runtime-validator, observed |
| Workbench conversations | `workbench/conversation` (shared `workbench/defs`, `workbench/journey` and `workbench/compose-defs`) | One person's conversation, keyed under their principal (W6). A turn's fields follow its phase: a running turn has its run id, a finished one its bounded result with the run id, the digest of the answer and when it was read (W5). v2: a reply and a summary of up to 64,000 characters, and a cut reply recorded (`replyOmitted`, `workbench/defs` v2). v3: a turn may also keep the declared service it was composed from, the follower's progress snapshot, the run's declared outcome and its evidence, and a conversation the program unit it was started for; every member v2 and v3 add is optional and nothing is narrowed, so every v1 and v2 document validates unchanged (X10). Every change is a conditional write v4: a conversation started from a composition keeps it, and a turn composed from one keeps the candidate revision and digest it carried and the instruction. | runtime-validator, observed |
| Capability drafts | `workbench/authoring-draft`, `workbench/authoring-revision` (shared `workbench/authoring-defs`); an import's `workbench/authoring-document`; the supported vocabulary `workbench/authoring/vocabulary`; the view data `workbench/author-view`; posts `workbench/input/author-*`; `query/workbench-author`; `content/workbench-author`; `policy/workbench` v7 `authoring` | One person's drafts, keyed under their principal (W6): the grammar v1 document, the candidate constructed from it (digest over the document only, artifacts in named digest domains, 26 diagnostic codes, schema and case states), immutable create-only revisions, and checks with the estate's evidence. Closed at every level: an import with a member the grammar does not declare (a pasted receipt) is refused with its pointer; an unsupported grammar is an explicit result. No member for readiness, admission or equivalence. Evidence requires `binding: exact` with the call's and result's digests | runtime-validator, observed (`observed/authoring-*`, over the cases in `test/fixtures/authoring-cases`) |
| Workbench compositions | `workbench/composition`, `workbench/composition-revision` (shared `workbench/compose-defs`); the view data `workbench/compose-view` and its parts `workbench/compose/*` | One person's composition, keyed under their principal (CC12): its candidate (cards and bindings, with a revision and the SHA-256 of its canonical form) apart from its layout (positions, expanded cards, with a revision of its own: CC2), the last check kept and the undo history; a kept revision is written once. Closed: no member for a run, a schedule or an admission (CC1); a card is `kind` `const` and pins a definition digest (CC3); a binding has no member for validity (CC4). A binding's ends naming cards of the candidate is Ring 0 structure (`src/lib/composition.js`), checked before every write. Validated before every write and after every read | runtime-validator, observed |
| Provider inspections | `workbench/inspection` (shared `workbench/journey`) | One read of a declared provider's inspection: whose read it was, when, the answer's digest, and only the result sets `policy/workbench` allows, bounded. Every capture is kept; the network's Providers tab renders the latest | runtime-validator, observed |
| **External services** ||||
| SideFX API (identity) | `external/sfx-api/signin`, `session`, `whoami`, `signout`, `refusal` (shared `external/sfx-api-defs`); `policy/sfx-api` | The body sent is checked before it leaves; every answer and both refusal shapes are validated (refusal v2: a failed dispatch's message may be null), and a violating answer counts as the API being unavailable. The operations are a closed set with const methods and paths; a path or query parameter is sent only when its pattern accepts it; a POST is never retried; the session cookie's attributes are const ([identity.md](identity.md)) | runtime-validator, runtime-data, observed |
| SideFX API (estate) | `external/sfx-api/circuits`; `policy/estate-readings`; `policy/sfx-api` `readCircuits` | The catalog is read with the signed-in person's own bearer and the read's own response bound, and never while a public page renders (H6). When an editor captures a reading: the answer is validated before a value is projected from it, and a violating answer is the API being unavailable, never a stored zero. When a person opens the workbench's network page: the validated answer is counted by namespace, reused for that person for `catalogCacheSeconds` (`policy/workbench`) and never stored, and a violating answer shows as unavailable. When a person opens the workbench home, chooses a service or posts one: the declared services are resolved against it, reused for that person for `declarationCacheSeconds` and never stored ([workbench.md](workbench.md)). In the Capability Composer, the same cached read answers the catalog panel and resolves each card (its definition digest), and v2 types the members the panel shows, each optional. Kinds name a declared read and a projection from a closed set, and each kind's projection is computed from its read's example answer at startup ([estate-readings.md](estate-readings.md)) | runtime-validator, runtime-data, manifest-source, editor-bundle, observed |
| SideFX API (runs) | `external/sfx-api/admission`, `admitted`, `run`, `output`; `policy/sfx-api` `admitRun`, `readRun`, `readRunOutput` | The admission body is pinned to the OV3 entry and checked before it leaves; a declared action's body is pinned the same way (`external/sfx-api/action-<id>`), and the shipped policy declares one, `retrieve-page` (U8). `admitRun` is the only operation that POSTs to `/runs`. It carries the turn's idempotency key, and the client never retries it (`retry` is `const false`); a same-key retry by an explicit post waits for evidence that the live admission honors the key (P0.2(h), GD13). 202 is its accepted answer. Reads take a validated run id as their only path parameter, and an answer about another run is never used (H4). Always with the person's own bearer (W3; [workbench.md](workbench.md)) | runtime-validator, runtime-data, observed |
| SideFX API (observation) | `external/sfx-api/event`, `streamend`, `sessionend`, `events`, `graph`, `retained`; `policy/sfx-api` `streamRunEvents`, `readRunEvents`, `readRunGraph`, `readRetainedRun` | Reads only, each a `const` GET with the person's own bearer (X2). The stream: every frame validated before it is read, each event naming this run and the next cursor; bounded by `policy/workbench` `observe` (frame size, events, seconds, silence); never retried by the transport, resumed by the follower after its last cursor and never after `session-ended`. The retained events: chunks contiguous from cursor 1, each SHA-256 checked, decompressed within `readRunEvents.maxDecodedBytes`, every event validated; any failure makes the whole read unavailable, never partly used (H4). The graph: null for every run the declared API executes, an answer, not a failure. The retained run is read by the P0.2 evidence script; the workbench does not read it yet | runtime-validator, observed |
| SideFX API (declarations) | `external/sfx-api/details`, `scenario`, `inspection`; `policy/sfx-api` `readCircuitDetails`, `readCircuitScenario`, `readProviderInspection` | Reads only, with the person's own bearer: a capability's details when the workbench shows a declared service (cached per person for `declarationCacheSeconds`), a provider's inspection only on the inspect post (its own timeout, never retried), and the scenario read: by the P0.2 evidence script (with `?detailId=`), and by the Capability Composer when a card is expanded (cached per person for `declarationCacheSeconds`). The composer also resolves each card it places or re-pins from the details read. Strict on what the workbench shows, tolerant of the rest; an answer must name the capability or provider asked for. Only the inspection's allow-listed result sets are ever stored | runtime-validator, observed |
| Workbench review | `external/sfx-api/action-retrieve-page`, `external/sfx-estate/retained-artifact`; `policy/workbench` `actions.retrieve-page` | **Migrated 2026-11-14 (U8):** the consumer-invented `readRunPage` and `external/sfx-api/page` are removed. The delivered page comes from the person's own approved run of the declared estate capability `read-retained-artifact`, admitted through `admitRun` (its body pinned like any declared action) and read through `readRunOutput`; the outcome is the estate's, its declared text matching the recorded schema digest. Byte/digest verification and sandboxing remain required (X3, G14): bytes are served only when their SHA-256 is the digest the delivered outcome named, never stored | runtime-validator, observed |
| Azure identity | `external/msi-token`, `external/azure-cli-token` | Token responses; errors never echo the token | runtime-validator |
| Azure Table | `external/table-query` | Query response shape; a violating response is rejected | runtime-validator |
| Azure Blob | `external/blob-list` | List Blobs pages as the content store parses them, continuation included; a violating response is rejected | runtime-validator, observed |
| Admin session and access | `identity/session`, `identity/input/signin`, `identity/input/signout`, `query/signin`, `policy/access`, `content/identity` | The sealed session is validated after unsealing like a stored record; the return path stays in the admin URL space; an empty access list admits nobody; the roles are one closed list (`content`, `leads`, `workbench`, `views`, `operations`; `policy/access` v4; `views` only with `workbench`) that the view data and the workbench's projects refer to, so nothing can name a role the gate doesn't know; every sign-in outcome has its own message | runtime-validator, runtime-data, editor-bundle, observed |
| **Content and design** ||||
| Site content | `content/*` (site, routes, navigation, footer, outbound links, form copy, messages, changelog, careers, integrations, demo, stages, articles, cms-admin, workbench, workbench-front-door, workbench-projects, workbench-services, workbench-programs, workbench-machinery), `content/pages/page`, `content/blocks/*`, `content/features/*` | Every link targets a registered route or an allowlisted outbound URL; icons, block types and feature names are generated enums; form copy covers exactly each form's fields. The workbench's copy holds the chrome's words only: a string shaped like a capability id is refused (X1). A project may name a declared program and roles from the access contract's list; a declared service's input rule becomes a schema constraint (the generated dispatch `workbench-service-inputs`) | runtime-data, editor-bundle |
| Design tokens | `design/tokens` | The single source of brand colors for CSS, JS, favicon and web manifest | manifest-source, editor-bundle |
| Sign-in experience design | `design/walkthrough`, `design/walkthrough-screens` | The design's copy, steps and frame sizes are data; its screens are captured from the running code, never drawn. A captured page carries no script, no live form token and no local origin, and there is exactly one screen per sign-in message | manifest-source, editor-bundle |
| The Observational Lens | `content/lens`, `content/pages/method-page`, `content/blocks/embodiment` | The method as data (each definition stated once). Method pages may link only within the lens; SideFX appears only inside one labeled embodiment block (mission invariant M1) | runtime-data, editor-bundle |
| **Published** ||||
| Lens record format | `method/observation-record` | Served at its own `$id` URL as a self-contained bundle (manifest `published`). Every characterization cites existing observations and every decision cites existing characterizations (`x-refersTo`, M4); no client identifiers, and a permission basis is required (M3) | manifest-source (the worked example) |
| **GCP integration tooling** (owner-run scripts, `scripts/gcp-integration/`; P0.2, `scripts/records/`; every contract below is a tool-validator, called by the tool before it uses, writes or sends the value) ||||
| Project bootstrap, step 1 (to Google Cloud) | `gcp-integration/bootstrap-step-1-config`, `gcp-integration/bootstrap-step-1-record` (shared `gcp-integration-defs`), `gcp-integration/limits` | The configuration is validated before anything runs: project, region, bucket, service and role names by pattern, no character a quoted `cmd.exe` argument does not keep literal; it must name the project, region and state bucket `environment.json` names. How long it waits for IAM, and how much a command may print, are `limits.json`'s. A record is validated before it, or its Markdown, is written: each step from the runbook's own list, inspect mode never acting and execute mode never only saying, `INCOMPLETE` exactly when a step was blocked or failed, every evidence a SHA-256; the billing account by its SHA-256 only, and no text may hold a billing account id, key material or a JWT | tool-validator (the scripts import `scripts/gcp-integration/generated/gcp-integration.js` through `scripts/gcp-integration/contracts.mjs`), manifest-source (directory sources, manifest v7: neither the runbook's directory nor the records' holds a JSON file without a contract), editor-bundle |
| Cluster bootstrap, step 2 (to the cluster) | `gcp-integration/bootstrap-step-2-config`, `gcp-integration/bootstrap-step-2-manifest`, `gcp-integration/bootstrap-step-2-record` (v2), `gcp-integration/limits` | The configuration and the six Kubernetes objects are validated, and checked against each other, before any call. Each kind is held to the fields the manifest uses, in apply order: the assessor's Role only gets, lists and watches named resources, never secrets; its binding names that Role and the assessor alone; no pod or account mounts a token; the subject's image is pinned by digest, and its pods are listed by the Deployment's own selector; the token Secret can carry no `data` or `stringData`. A record keeps that the token's value was never read, and is `COMPLETED` only with the token Secret filled, the subject available and every access review as expected. v2: an access review whose answer violated its contract is `unreadable`, beside a failed `access review` step | tool-validator, manifest-source (directory sources), editor-bundle |
| Answers from Google Cloud (to the tooling) | `gcp-integration/gcloud-*` (the active account, the project, the billing account and the project's billing, the enabled services, the budgets, the state bucket, the infrastructure account, an IAM policy, gcloud's version, the cluster, the owner's access token, the account's keys and the key file just made), `gcp-integration/k8s-*` (an object read back, the token Secret as metadata, a refusal, the Deployment's status, its pods, an access review, the token Secret with its token) | Every answer the bootstrap runbooks and the credential scripts act on is validated before any member of it is read: strict on what is read, tolerant of the rest. One that violates its contract is never partly used: its step records `failed` with the contract's verdict, which names places and rules, never a value. The key file and the token Secret are validated on the members read only (the key's id; the Secret's type, that its token is the base64 of a JWT, and its uid) | tool-validator |
| Vault credential (to the estate) | `gcp-integration/store-credential-request`, `gcp-integration/store-credential-receipt`, `gcp-integration/infrastructure-key-record` (v2), `gcp-integration/assessor-token-record`, `gcp-integration/environment`, `gcp-integration/limits` | Every request is validated before anything is made or read and again before it is sent, and a violation never shows its secret; a reference must be one a plan can use, and the key's is `environment.json`'s. An answer that violates the receipt contract is no receipt, so the key just made, or the token Secret, is deleted. A record keeps run ids, receipts and the key's or the Secret's id, never the key or the token. v2: a key list or key file that violated its contract is a failed step with its verdict. The first assessor-token record is registered with it: the records directory refuses a record no source accepts | tool-validator, manifest-source (the infrastructure key's records; the environment and the limits), editor-bundle (the environment and the limits) |
| Estate build (to the estate) | `gcp-integration/wiring`, `gcp-integration/dependency-operations`, `gcp-integration/estate-read-request`, `gcp-integration/dependency-read`, `gcp-integration/estate-call`, `gcp-integration/flight-plan`, `gcp-integration/flight-promise`, `gcp-integration/build-manifest`, `gcp-integration/apply-manifest`, `gcp-integration/limits` | Every capability input `build.mjs` writes, held to what its capability takes (a dispatch by capability id, shared with each flight's steps; a plan or apply input is the estate's own request contract); flight promises and plans before they are serialized; estate reads are read-only statements. Nothing is written unless every file and the manifest hold. The dependency read and the DEPENDENCY operations are validated before they are used. A flight's size and the estate's DSL limit are `limits.json`'s; `wiring.json` `firstCall` is the input flight F3 flew, kept as flown | tool-validator, manifest-source (wiring, operations, the dependency read request, the limits), editor-bundle (wiring, the limits) |
| Infrastructure plan and apply (to the estate) | `gcp-integration/environment`, `external/sfx-estate/gcp-infrastructure-plan-request`, `external/sfx-estate/gcp-infrastructure-apply-request`, `external/sfx-estate/infrastructure-plan`, `external/sfx-estate/infrastructure-apply`, `gcp-integration/limits` | The environment's facts are stated once, in `infra/gcp-integration/environment.json`: the project and region, the state bucket and prefix, the workspace the estate plans in now and the ones it left (with why), and the infrastructure key's vault reference; `plan-revision.mjs` and `build.mjs apply` take the workspace and the reference from it, and `plan-revision.mjs` sends nothing for a revision whose backend, or whose project and region defaults, differ from it. The contracts the estate declares keep their meaning exactly as flown: `build.mjs` derives the declared text from them (identity and annotations removed) and checks it against the DSL and the recorded schema digests. Every request is validated before it is written or sent (`build.mjs`, `plan-revision.mjs`, the qualification), including the configuration guard's `not`-pattern, which the estate's admission does not enforce: a configuration with a line that sets `credentials` or `access_token` is refused here. An outcome that violates its contract is not used or written | tool-validator (`scripts/gcp-integration/generated/gcp-integration.js` and `sfx-estate.js`), manifest-source and editor-bundle (the environment, the limits) |
| Qualification and catalogue records (from the estate) | `gcp-integration/non-disclosure-record`, `gcp-integration/catalogue-baseline`, `gcp-integration/limits` | The non-disclosure qualification in step order, its verdict only after all four steps, qualified only when the marker appeared nowhere, the probe plan failed and the wrong digest was refused before apply; Q3 as recorded on 2026-11-12 (sent) or as written since (refused before it is sent). How long the CLI waits for a run is `limits.json`'s. The catalogue baseline: identities, digests and published reads only | tool-validator (the qualification), manifest-source (directories of dated records) |
| P0.2 evidence (from the API) | `records/p0-2-evidence`, `records/p0-2-evidence-config`, `records/cli-session` | The P0.2 record, validated before it is written: every answer's shape is a structure of kinds (a code, a length, `uuid`, never a value), a session or sign-out answer keeps no shape, and every other member is closed, so no token, session, typed identifier or objective's text has a place. A record that violates it is not written. `docs/records` is a closed directory (manifest v7 `closedDirectories`): the first record cannot be committed without its source. Its waits and thresholds are `p0-2-evidence.config.json`'s. With `--cli-session`, the installed SideFX CLI's user session (party `sfx-cli`, the established credential custody path) is opened from the module the `sfx-api` command on PATH launches, which must be `%LOCALAPPDATA%\sfx\api-client\<hex>\sfx-api.mjs`, and its endpoint and bearer are validated before either is used: the environment contract's rules for `SFX_API_ORIGIN`, the API's bearer rule | tool-validator (`scripts/records/generated/records.js`), manifest-source and editor-bundle (the config) |
| **The contract system itself** ||||
| Manifest, registry | `manifest`, `boundaries` | What is validated against what; every boundary and its enforcement. Manifest v7: a source may name a directory (dated records, a tool's inputs) with a pattern over file names; every file it accepts is validated, and a JSON file that no source of its directory accepts fails the suite, as in a `closedDirectories` entry before its first record; a bundle only a tool runs is generated into `scripts/<tool>/generated/`. Registry v3: the party `gcp`. Registry v4: the party `sfx-cli`, and the enforcement mode `tool-validator`, proven by a bundle generated into `scripts/<tool>/generated/`, apart from `runtime-validator`, proven by `src/generated/` | suite, manifest-source, editor-bundle |

Generated schemas (`contracts/generated/`: route paths, form ids, role slugs, icon names, block types, feature names, setting names, dispatches and fieldsets) are referenced by the rows above; see section 7.3.

### 7.3 Cross-references become generated enums

JSON Schema validates one document at a time, so it can't say "this nav `href` must be a registered route". The answer is not a hand-written cross-check. One generator script (`scripts/contracts/generate.mjs`) emits small schemas from the sources of truth, and the other schemas `$ref` them:

| Generated schema | Source | Referenced by |
|---|---|---|
| `generated/route-paths.json` (enum) | route registry | nav, footer, CTAs, stage links, `/thanks` targets |
| `generated/form-ids.json` (enum) | `lead-form/*` file names | `route.formId`, `lead.type`, admin filters |
| `generated/icon-names.json` (enum) | icon registry | every content `icon` field (no more silent "spark" fallback) |
| `generated/role-slugs.json` (enum) | careers content | contact prefill `role` (closes D2) |

Duplicated lists disappear because they are **derived**, not declared:
- `LEAD_TYPES`, CSV columns and admin columns come from the lead-form schemas.
- `/thanks` routes are generated from form routes.

As built, `contracts/generated/` holds 28 files, all listed in the manifest: 21 enums (the four above, plus block types, feature names, feature schemas, footer features, outbound links, env names, query names, public assets, CSS classes, UI hook classes, estate reading kinds, the outcome views' primitive types, and the workbench's project, service, provider, program and action ids), 6 dispatches (lead type → fields, block type → block, an outcome view's block type → block and an outcome model's, feature → props, and declared service → the rule of its one input) and 1 fieldset (form copy covers exactly each form's fields). Since manifest v6 a dispatch may come from a declared list a module exports, not only from a directory of schemas: that is how a limit written as data, a service's input bound, reaches validation as a schema constraint rather than as code applying it. An enum whose source is empty, such as the workbench's action ids today, accepts no value.

Referential integrity then reduces to ordinary schema validation. CI runs the generator with `--check`, so a stale generated file fails the build.

### 7.4 Tests: the contracts are the authority

[testing.md](testing.md) is the policy and the register of every check that exists. In short:

- **The contract suite** (`test/contracts/`) is generic over the manifest and the boundary registry.
  - It validates every data file and editor bundle.
  - It validates every **observed** contract against what one observation run of the running site emits (`test/helpers/observe.js`).
  - A contract that is never observed fails, so an `observed` claim can't be empty.
  - A JSON file in a folder the manifest closes must have a contract, and every folder source must match a file.
- **Outage-critical checks** C1–C5: approved by the owner, and the only ones.
- **Ring 0 guards** G1–G14: behavior no schema can express, whose failure is silent and severe.
  - The guards cover import direction, security, privacy, durable lead storage, credential containment, outage isolation, public pages that don't vary by session, and verified bytes (G14: the workbench's review never serves a page whose digest differs from the one its outcome named).
  - They are written generically: paths from the registry and policy, fixtures generated from the contracts (`exampleOf`), values from policy.
  - No UX change touches them.
- **Tool self-tests** (the version gate, the deploy script and the GCP capability builder) run only when their tool changes. Every gate runs once in CI.

A test never restates a contract. A rule a schema can state goes into the schema. Adding a check needs the owner's approval, recorded in the register. A check that a plan the owner asked for names is approved with that plan (7.6), and the register says so.

### 7.5 Validator choice: keep zero runtime dependencies

**Ajv** (the reference JavaScript implementation of JSON Schema) is added as a **devDependency only**:

- **CI and tests** use Ajv directly, in strict mode (unknown keywords are errors).
- **Runtime validators are generated, not written.** Ajv's standalone mode compiles every runtime schema into plain ESM in `src/generated/`: bundles for the lead forms, queries, request headers, editor input, admin sign-in posts, workbench posts and the SideFX API's requests, answers and stream frames; `data-contracts.js` for every data file; and one module per record or response in `validators/` (env, leads and their migrations, the content collections, the workbench's conversations and provider inspections, its state answer, the sealed admin session, Azure tokens, Table and Blob responses). The server imports those functions, so the production image still has no `node_modules`.
- **Operator tooling** compiles its validators the same way, outside `src/`: the GCP integration's runbooks, capability builder and plan script use `scripts/gcp-integration/generated/`, and the P0.2 evidence script uses `scripts/records/generated/` (the registry's `tool-validator`). They never reach the image, which carries only `src`, `public`, `server.js` and `package.json`. The tooling has no runtime dependency either: Node's own modules, its generated validators and `src/lib/validate.js`; the P0.2 evidence script also opens the installed SideFX CLI's session in its process, from the module the `sfx-api` command launches, and validates what it takes before it uses it (`records/cli-session`).
- **Guards** keep the generated code self-contained:
  - Schemas avoid keywords that need Ajv's runtime helpers: use `pattern`, not `format`.
  - CI asserts the generated files import nothing.
  - CI regenerates and diffs them, so they can't drift from the schemas.
- **Character counting:** `maxLength` counts Unicode code points, as the lead-form contracts state in their `$comment`.
- **Declared schemas are data, not contracts.** A capability draft's declared input or outcome schema varies with every capability. Generating a validator for each would put each capability into the consumer's build (C08). So the server holds it to `workbench/authoring/vocabulary` (generated, bundled with its keyword list in `src/generated/workbench-authoring.js`), then evaluates it with `src/lib/json-schema.js`, which implements exactly that vocabulary. It runs in a vm context with `policy/workbench` `authoring.evaluationMs` as its timeout. The website's own contracts keep their generated validators. `observed/authoring-validation` compares the evaluator's verdicts with Ajv's on every case the observation tests submit.
- **Code types:** every module in `src/` is `// @ts-check` with JSDoc types, and CI type-checks them (`npm run typecheck`: tsc, no emit). The types are written by hand, not generated from the schemas; the generated validators enforce the contracts.
- **Local setup:** the gates need the dev dependencies (`npm ci`); see [README, Run locally](../README.md#run-locally).

### 7.6 Governance: keeping the invariants hard to change

- **What needs the owner's decision: a violation of this model, and nothing else.** In the owner's words (2026-11-14): "as long as we're not violating the target architecture model, we're good." Work that holds to the target model of section 3 goes ahead without asking. That covers everything a plan the owner asked for names (its screens, contracts and version bumps, its checks and guard extensions, its reviews), every choice its invariants, contracts or evidence already settle, and every Ring 2 data edit. What needs the owner is a change that would violate the model. Examples: weakening a Ring 0 invariant or the schema constraint that states it; a boundary without an enforced contract; a dependency pointing outward (G1); a policy value as a literal in code; a runtime dependency in the image; a public page that varies by session; an admission without an approval; a copy of a declaration or of a run’s evidence in a stored document, a request, a page or a test case; a member with no bound, or a bound sized to fit a copy; a limit raised, excepted or drawn as a “does not fit” state because ordinary use passed it; a new mechanism where an existing one serves ([composition by reference](composition-by-reference.md), CE1 to CE8). A plan names each statement it changes, with the contract version that carries it, and asking for that plan to be built decides them. It decides only what the plan names as a change to the model: a departure the plan presents as ordinary progress, or does not state at all, is not decided by its approval (the import, clone promotion and whole-run capture of 2026-11-15 and 16 entered that way). A violation found while building, which no requested plan names, goes to the owner before it is made, with the invariant it would break. Releases are separate: a push to `main` deploys to production and waits for the owner's word ([deploy.md](deploy.md)), and so does anything that spends on the owner's accounts or grants a role.
- **Versioned identity.** Every schema has an `$id` that includes its version, e.g. `https://www.sidefx.io/contracts/lead/v1.json`. A breaking change publishes a new version; it never edits a version in place.
- **Breaking-change gate.** `scripts/contracts/compat.mjs` compares every authored contract with a base: in CI the PR's target branch or the commit before the push, locally `origin/main`. Under the same `$id`, any change except annotations (`title`, `description`, `$comment`, `examples`) fails, and so does a version that doesn't increase.
- **Ownership (not yet in place).** A `CODEOWNERS` file requiring review for `contracts/**`, `src/generated/**`, `src/lib/**`, `src/server/**` and `designs/tokens.json`. It needs a repository admin (section 9).
- **Test layout.** `test/contracts/` (the generic schema suite), `test/critical/` (C1–C5) and `test/invariants/` (the guards, section 7.4) are separate. No copy-pinning tests at all: content correctness is a schema question.
- **What a routine change looks like.** An edit in `src/content/**/*.json`: the editor validates it as it's typed, CI validates it again, and no test is touched. Articles, videos and authors are not files: they are edited at `/admin/content`, with no commit and no deploy ([cms.md](cms.md)).

---

## 8. Layout (as built)

Runtime data lives under `src/`, because the production image copies only `package.json`, `server.js`, `src/` and `public/`. Content JSON is therefore in `src/content/`, not a top-level `content/` folder.

```
contracts/                        Ring 1: JSON Schemas only (versioned $id)
  manifest.json                   what is validated against what, and what is generated from what
  boundaries.json                 every boundary, its contracts and how each is enforced
  lead-form/*.schema.json         one per form (fields, limits, options); the set of files IS the set of forms
  lead.schema.json  route.schema.json  page-context.schema.json  form-state.schema.json
  health.schema.json  health-ready.schema.json  env*.schema.json  lead-form-definition.schema.json
  content/*.schema.json           whole-file contracts for every content JSON file
  content/blocks/*.schema.json    one per page block type (hero, section, steps, ctaBand, quote, ...)
  content/features/*.schema.json  props contract per named feature
  content/evidence.schema.json    evidence that quote blocks and stats items must carry (permission or public
                                  source, opaque ref, date; validated, never rendered), or an estate reading the item
                                  cites, whose provenance is rendered (mission invariant M2, plan H12)
  design/tokens.schema.json  design/walkthrough.schema.json  design/walkthrough-screens.schema.json
  cms/*.schema.json               one per content collection (article, revision, author, category, video, media, settings,
                                  estate-reading),
                                  shared definitions (defs), editor view data (editor-view)
  cms/input/*.schema.json         one per editor form post
  policy/*.schema.json            one per policy file (http, endpoints, crawlers, storage, cms, sfx-api, access,
                                  estate-readings, workbench), plus youtube-csp
  identity/                       admin identity: shared defs, the sealed session, view data, the recorded actor,
                                  and input/ (sign-in and sign-out posts)
  workbench/                      the agentic workbench: shared defs, the journey's definitions, the stored conversation
                                  and provider inspection, the view data, the state answer, and input/ (one per post)
  query/  request/                the query parameters each page reads; the request headers server code interprets
  external/                       Azure responses (managed-identity and CLI tokens, Table queries, Blob listings),
                                  Table entities; sfx-api/ (the SideFX API's sign-in body, answers and refusals, the
                                  circuit catalog, objective runs: the admission, its answer, the run, its output; a
                                  run's stream frames, retained events, graph and retained run; a capability's details
                                  and scenario, a provider's inspection; a delivered page's byte carrier);
                                  sfx-estate/ (contracts the estate declares, as flown: the GCP plan and apply requests
                                  and outcomes)
  gcp-integration/                the GCP integration tooling: every configuration, the environment's facts, the tooling's
                                  limits, every record, estate input, manifest and answer it reads, writes or sends, the
                                  gcloud and Kubernetes answers among them (gcloud-*, k8s-*; shared definitions in
                                  gcp-integration-defs)
  records/                        the P0.2 evidence script's contracts: its dated record, its waits and thresholds, and the
                                  installed SideFX CLI's session it may open
  observed/                       what the running site emits, checked against one observation run (headers, feeds, CSV, logs, ...)
  migrations/  method/            lead-record migrations; the published observation record format
  ui/  assets/                    client hooks (one file per client script); the web manifest
  editor/                         GENERATED: self-contained bundles that data files' "$schema" points at
  generated/                      GENERATED: enums (route paths, form ids, role slugs, icons, block types,
                                  feature names, footer features, outbound links, env names, the workbench's declared
                                  ids, ...), dispatches (lead type -> fields, block type -> block, feature -> props,
                                  declared service -> its input's rule), fieldsets (form copy must cover exactly each
                                  form's fields)
designs/tokens.json               design tokens: generate the :root region of public/css/site.css, src/generated/tokens.js
                                  and, through designs/templates/, the favicon and web manifest
designs/sign-in-experience/       the sign-in experience design: walkthrough.json (steps, copy, frame sizes) and
                                  page.html (layout) are authored; screens.json (the real screens) and index.html (the
                                  page to open) are GENERATED by scripts/design/sign-in-experience.mjs
designs/agentic-workbench/        the agentic workbench design (approved 2026-11-11, built per docs/workbench-plan.md):
                                  index.html (the review page) and workbench.html (the clickable prototype with sample
                                  data; never served or deployed)
designs/gcp-integration/          the GCP integration program's plan (docs/gcp-integration/) in the workbench (draft 1,
                                  2026-11-11; its eight decisions were taken on 2026-11-12 as GD1-GD8 of
                                  docs/gcp-integration-plan.md, which builds it): index.html (the review page) and
                                  workbench.html (the clickable prototype with sample data; never served or deployed);
                                  css/site.css and css/workbench.css are snapshots of the live stylesheets
designs/capability-composer/      the Capability Composer (draft 1, 2026-11-13, by docs/capability-composer-plan.md,
                                  section 6): index.html (the review page) and workbench.html (the clickable prototype:
                                  32 screens and their variants, sample data; never served or deployed); css/site.css,
                                  workbench.css, workbench-views.css and workbench-machinery.css are snapshots of the
                                  live stylesheets
designs/incident-operations/      cloud reliability, incident operations and run inspection in the workbench (draft 1,
                                  2026-11-12, by docs/incident-operations-plan.md section 6): index.html (the review
                                  page) and workbench.html (the prototype: records drawn through view declarations in
                                  js/records.js, two of the owner's real runs among them; never served or deployed);
                                  css/ holds snapshots of the live stylesheets and operations.css, the new components
docs/gcp-integration/             the GCP integration program's plan set, maintained here: the implementation plan
                                  (fifth revision), its realization and provider verticals, the superseded first plan,
                                  the owner's directions, the source material and the catalogue baseline; records/
                                  holds the dated records of the units carried out through the estate. The workbench
                                  that runs its units is built by docs/gcp-integration-plan.md
infra/gcp-integration/            the GCP environment: environment.json (its facts, stated once: project, region, state
                                  bucket and prefix, the current and earlier workspaces, the infrastructure key's vault
                                  reference) and its OpenTofu profile (revision-1a/, revision-1b/, revision-1c/), planned
                                  and applied only through the estate's infrastructure capabilities, by owner-approved
                                  flights; never deployed with the site
src/
  app.js                          composition root: the only server module that imports content; injects content
                                  and policy into every server module
  policy/                         contracted policy DATA: http.json (CSP, headers, the review's two response classes,
                                  caching, limits), endpoints.json, crawlers.json, storage.json, cms.json (publishing
                                  bounds, YouTube origins), sfx-api.json (SideFX API client and session, its operations
                                  and parameter patterns), access.json (who may use which admin surface),
                                  estate-readings.json (which facts are read from the estate, and how), workbench.json
                                  (the OV3 entry, the declared actions, the workbench's limits, intervals and bounds);
                                  no policy literals anywhere in code
  server/                         Ring 0 server modules (router, render, forms pipeline, admin, admin-auth, health, feeds,
                                  respond, views, url, text); may not reach content/ or views/ (tested, transitively)
  server/cms/                     publishing service (lifecycle, visibility, revisions), public delivery, editor, and
                                  readings.js (estate readings: capture, history, the latest for public pages)
                                  server/session.js, sign-in.js, viewer.js: the sealed admin session, sign-in, sign-out,
                                  break-glass and the viewer the admin gate resolves (identity.md)
  server/workbench/               the agentic workbench (workbench.md): store.js (conversations under the person's
                                  principal), service.js (the turn lifecycle: one admission per approval, run reads,
                                  retained results, outcomes and evidence), observe.js (the follower of a running run),
                                  declarations.js (declared services, scope, provider inspections captured), review.js
                                  (evidence at a run's end, verified page bytes), actions.js (declared actions: none yet),
                                  programs.js and machinery.js (a program's board, the network's tabs; pure),
                                  outcomes.js (each answer as drawn), views.js and views-admin.js (the outcome views'
                                  lifecycle and editor), view.js (view data, the state answer), admin.js (every route);
                                  none imports the API client, each is handed the reads it needs (tested)
  sfx-api/                        Ring 0: the SideFX API client, identity operations, estate and declaration reads,
                                  objective runs (runs.js), a run's event stream (stream.js) and its retained evidence
                                  (events.js); only the composition root imports it, and it never reaches policy/ (tested)
  lib/                            Ring 0 primitives: html escaping, http, static, security, validation engine, tokens,
                                  markdown (safe subset), image (type from bytes), multipart, editor-paths, workbench-paths,
                                  seal (AES-256-GCM),
                                  projection (one value from a validated answer), outcome and outcome-view (a workbench
                                  answer's classification and its resolution against a view, pure, bounds injected),
                                  data.js (the contract-validating data loader); never reaches policy/ (tested)
  store/                          LeadStore implementations (memory, file, Azure Table); LEAD_TYPES derived from contracts
  store/content/                  ContentStore implementations (memory, file, Azure Blob); documents.js validates every
                                  document against its collection's contract before writing and after reading
  config.js                       env validated at startup by the generated env validator
  generated/                      GENERATED: bundles (lead-forms.js, query.js, request.js, cms-input.js, identity-input.js,
                                  workbench-input.js, sfx-api.js), data-contracts.js (every data file), validators/ (env,
                                  leads, migrations, content collections, the sealed session, the workbench's
                                  conversations, provider inspections and state answer, Azure responses), tokens.js
  content/                        Ring 2 DATA (each file starts with "$schema" for editor validation)
    site.json routes.json navigation.json footer.json outbound-links.json form-copy.json messages.json
    changelog.json careers.json integrations.json demo.json stages.json lens.json articles.json cms-admin.json
    estate-readings.json          how a public page states where an estate reading comes from
    workbench.json  workbench-front-door.json  workbench-machinery.json
                                  the workbench's copy, the front door's, and the machinery and program views'
    workbench-projects.json  workbench-services.json  workbench-programs.json
                                  the declared projects, services and providers, and programs
    pages/<key>.json              each page = ordered list of typed blocks; no raw HTML (structured rich text)
    *.js                          thin loaders/derivations with stable exports (pages, forms, findRole, ...)
    load.js                       loadContent(): delegates to lib/data.js, which validates against the file's contract
  views/
    layout.js                     document shell; footer features rendered from content via a name -> renderer map
    primitives.js  icons.js       stable building blocks; icon() throws on unknown names
    components.js                 barrel re-exporting primitives, icons and shared features
    blocks/                       block renderer, safe rich-text renderer, renderContentPage()
    features/                     named bespoke visuals (mocks, charts, forms, stage nav); registry.js
    forms.js                      form fields rendered from the lead-form contracts + form copy
    pages/                        page modules only where behavior blocks can't express: admin, the editor
                                  (admin-content*), the CMS views (articles, article, videos), the workbench views
                                  (workbench-*) and its front door (workbench); a page made only of blocks is just its
                                  content file (A1)
    cms/  admin/                  shared pieces of the CMS views and of the editor views
    workbench/                    the workbench's pieces: shell (rail, sidebar, top bar, palette), conversation, turns,
                                  composer, menus, forms, lists, icons; the journey's (services, scope, progress,
                                  outcome, actions, the review panel with basis and timing); the machinery's and the
                                  program's (network tabs, providers, service levels, program, after); the outcome
                                  views' (outcome/: the primitive renderers and the generic view; views-editor,
                                  views-navigation)
public/css/                       site.css (tokens region generated), product.css, company.css, observe.css, articles.css,
                                  admin-content.css, admin-sign-in.css, workbench.css, workbench-machinery.css,
                                  workbench-views.css, workbench-door.css
public/js/                        site.js, workbench.js, workbench-views.js, workbench-door.js, workbench-compose.js: progressive enhancement only, each using
                                  exactly the hooks its contracts/ui/*hooks.json declares
scripts/contracts/                lib.mjs (contract engine), generate.mjs (all generated outputs, --check), sources/,
                                  compat.mjs (schema version gate) and its self-test
scripts/records/                  p0-2-evidence.mjs: the GCP integration plan's first evidence against the API, run by
                                  the owner from a terminal; its record format is docs/records/README.md, its contracts
                                  contracts/records/; p0-2-evidence.config.json (its waits and thresholds); cli-session.mjs
                                  (the installed SideFX CLI's session, from the module the sfx-api command launches);
                                  generated/ (GENERATED: records.js, its validators; never shipped)
scripts/gcp-integration/          the GCP integration program's tooling, run by the owner: bootstrap/ (the owner
                                  bootstrap runbooks, with the owner's own Google identity) and capabilities/ (the
                                  offline builder of the estate's GCP plan and apply capabilities and their flights,
                                  plan-revision.mjs, the qualification; carried out through the installed sfx-api CLI);
                                  limits.json (its waits, timeouts and limits); config.mjs (the environment's facts and
                                  the limits, read and validated); contracts.mjs (every input and output, every gcloud
                                  and Kubernetes answer among them, validated at its boundary) and generated/ (GENERATED:
                                  gcp-integration.js, sfx-estate.js; never shipped: the image carries src/ only);
                                  records go to docs/gcp-integration/records/
test/                             policy and register: docs/testing.md
  contracts/                      AUTHORITY: generic manifest- and registry-driven suite, and every observed contract
                                  checked against one observation run of the running site (helpers/observe.js)
  critical/                       the five owner-approved outage-critical checks (C1–C5)
  invariants/                     Ring 0 guards G1–G14: import direction, security, privacy, durable storage,
                                  credential containment, outage isolation, public pages that don't vary by session,
                                  verified bytes
  helpers/                        observation drivers, contract-generated fixtures (exampleOf), fake Table and Blob services, the
                                  fake SideFX API
  fixtures/                       health bodies for the deploy script's self-test, validated against the health contracts
```

**Change paths, as built:**
- **Copy, sections, nav, changelog, roles, testimonials, SEO, form labels:** edit `src/content/**/*.json`.
- **A new page:** an entry in `routes.json` and a `pages/<key>.json` file. No code.
- **A new block type:** a schema file in `contracts/content/blocks/` plus a renderer entry. It is registered automatically through the generated dispatch.
- **A new form:** a schema file in `contracts/lead-form/` plus its copy in `form-copy.json`. Storage, admin, CSV, the lead contract and the form-copy contract all derive from it.
- **A brand color:** `designs/tokens.json`, then run the generator.
- **An article, blog post, video, author, category or image:** the editor at `/admin/content`. It is stored content, not code: no commit, no deploy ([cms.md](cms.md)).
- **A workbench project, declared service, provider or program:** a data edit in `src/content/workbench-projects.json`, `workbench-services.json` or `workbench-programs.json`, then a deploy; the generated ids and a service's input rule follow from the data. A new declared action is a new version of `contracts/policy/workbench.schema.json`, since which capabilities the workbench may admit is an invariant ([workbench.md](workbench.md)).

## 9. Roadmap

**Status (2026-11-11):** Phases 0, 1 and 2 are built, and so are A1, the breaking-change gate (Phase 3) and content management. The defects are fixed (section 5). Phase 2 was a pure refactor: all 44 rendered page states are identical to the pre-refactor baseline, and no behavior test changed except for import paths.

**Open:**
- **Governance (needs a repository admin):** a `CODEOWNERS` file naming the GitHub users or teams that must review `contracts/**`, `src/generated/**`, `src/lib/**`, `src/server/**` and `designs/tokens.json`, plus branch protection on `main` requiring the CI checks. Both need decisions and permissions outside this repo's files.
- **The `raw()` trust boundary** (section 4, item 9) is not enforced.
- **The `site.css` split and the token check** (section 4, item 7) are not built.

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
  - `public/favicon.svg` and `public/site.webmanifest` are generated from `designs/templates/*` with `{{token:name}}` placeholders.
  - `scripts/assets/generate-images.ps1` reads `designs/tokens.json`; the regenerated PNGs are byte-identical.
  - The orbit gradient uses the new `accent-light` and `accent-dark` tokens.
  - The only remaining literals are neutral white in the image script and Toptal's own badge colors, which belong to Toptal.
- **Schema versions are enforced (section 7.6).**
  - `scripts/contracts/compat.mjs` compares every authored contract with the base branch. A same-`$id` change to anything other than annotations, or a non-increasing version move, fails.
  - It runs in `npm test` (`test/contracts/versions.test.js`, against `origin/main`) and in CI (against the PR base or the previous push).
  - Its first run caught three block contracts that had silently changed a reference; they are now bumped.

**Done (A1, 2026-11-10): a page made only of blocks needs only data.**
- `headSpacing`, the only render option pages passed in code, is page data (`content/pages/page` v3).
- The production view loader (`defaultViewLoader` in `src/app.js`) uses a page's module when it has code, and otherwise its content file.
- The 22 boilerplate modules are deleted; `admin.js` is the only page module.
- All 40 rendered page states are identical before and after.
- Adding a page is a route entry plus a page file.

**Done (2026-11-10): content management and distribution** ([cms.md](cms.md)).
- Articles, blog posts, videos, authors, categories, media and publishing settings are stored content (Azure Blob in production), edited at `/admin/content` behind the admin gate: no commit, no deploy.
- Every content store validates each document against its collection's contract before writing it and after reading it. The publishing service owns what one document can't show: unique slugs that freeze on publication, references, transitions and stale edits.
- Public delivery: `/articles`, article pages, `/videos`, the articles feed and the sitemap, with structured data and social metadata.
- Production content storage was set up once, directly in Azure; the deployment did not change ([cms.md](cms.md#content-storage-one-time-setup)).

**Every boundary contracted (the mandatory rule in section 3):**
- **Coverage:** 50 boundaries in `contracts/boundaries.json`, 282 authored contracts, 93 manifest sources (14 of them directory sources: 5 kinds of dated records and 9 of the tooling's inputs, the environment's facts and the tooling's limits among them; 96 files and exports validated) and 1 closed directory awaiting its first record, 86 observed contracts, 1 published contract (2026-11-12, after every gcloud and Kubernetes answer the tooling reads, the environment's facts, the tooling's limits and P0.2's CLI session got their contracts, and the registry told tool validators from the server's; 48, 257, 90, 86 and 1 after owner bootstrap step 2, the assessor token and P0.2's record got their contracts and the tooling's validators moved out of `src/`; 46, 252, 87, 86 and 1 after the GCP integration's tooling moved into this repository with a contract for every input and output; 40, 231, 79, 86 and 1 after the GCP integration's workbench journey and the outcome views were merged; 39, 206, 77, 79 and 1 after the GCP integration on its branch; 37, 213, 76, 73 and 1 after the outcome views on main; 36, 188, 74, 66 and 1 after the agentic workbench; 33, 166, 68, 50 and 1 after estate readings; 30, 159, 64, 47 and 1 after admin identity through the SideFX API; 27, 143, 61, 38 and 1 after the content-management system). Section 7.2 lists them.
- **Policy is data.** The literals that were left in code are now contracted policy files under `src/policy/`, injected by the composition root:
  - `http.json`: CSP, headers, caching, limits, form tokens, admin bounds, readiness timeout.
  - `endpoints.json`: system endpoint paths, the base stylesheet, aliases.
  - `crawlers.json`: robots rules.
  - `storage.json`: Azure API versions, timeouts, retries, retryable statuses, page size, token refresh.
- **Inputs:** asset fingerprints (`query/asset`) now have a contract too. Contact prefill is declarative data on the route (`route/v2` `prefill`), checked at startup against the form and the query contract. Views no longer receive the raw query string.
- **Data files are validated as they load.** `src/lib/data.js` validates every `src/**/*.json` file at load, and refuses a file that has no contract.
- **Outputs:** `robots.txt` is served as the serialization of a contracted model (`observed/robots`), like the sitemap and the Atom feed.
- **Dependency rule:** now transitive. `lib`, `store`, `generated` and `server` can't reach content or views through any chain of imports, and `lib` can't reach `policy`.
- **Verification:** all 44 rendered page states are byte-identical to the Phase 2 baseline (whitespace-collapsed).

- **What's generated:**
  - Lists: form ids, role slugs, route paths, icon names, block types, feature names, setting names.
  - Rules: the lead type → form-fields mapping, block and feature dispatches, form-copy fieldsets.
  - Code: dependency-free runtime validators (forms, queries, env, records, external responses, every data file), editor bundles, design-token outputs.
- **What remains hand-written:** behavior checks in `test/invariants/` (section 7.4). They verify that code *acts on* a contract, and read their expected values from the contracted data. They are not exemptions from it.
- **Not yet done:** the items under **Open** above.

**Phase 0: fix the defects** (done)
1. CI: pass `--build-arg BUILD_ID=<tag>` and poll `/healthz` until `build` matches (D1).
2. Prefill: one implementation, slug semantics, and contact's `role` renamed to `position`; reconcile the two tests (D2).
3. Production storage: fail readiness (and the deploy) unless the store is `azure-table` (D3).
4. Release gate: `deploy-container.ps1` runs `node --test` first (D4).
5. Mark the Bicep as fresh-environment only in `infra/README`, or align it to the container model (D5). Since 2026-11-30 it is neither: the Bicep is removed when the move to Google Cloud completes.

**Phase 1: JSON Schema contracts become the enforcement layer** (done; the JSDoc types are hand-written rather than generated, section 7.5)
1. Add Ajv as a devDependency. Add `contracts/manifest.json`, the generic contract suite, `assertContract()`, and `scripts/contracts/generate.mjs`, with CI steps for regenerate-and-diff and `npm ci`.
2. Runtime-critical schemas first:
   - `lead-form/*` and `lead`. The generated validators replace `lib/validate.js`.
   - `env`, validated at startup.
   - `health` and `health-ready`.
3. `route.schema.json`, plus the generated enums (route paths, form ids, role slugs). This removes the 8 hand-copied lead-type lists and fixes D2 by construction.
4. Observed payloads: `page-context` and `form-state`, validated in integration runs. Generate types from the schemas and add `tsc --checkJs`.
5. Delete hand-written tests that restate shapes or pin copy (exact hero copy, demo ids, testimonial count, field-name lists). Their coverage now comes from schemas.
6. Add the remaining behavior checks from section 7.4: dependency direction, CSP over every route, class coverage, build identity, release gate.

**Phase 2: separate invariants from variability** (done, one area per change with the contract suite green throughout; what was built differently is in section 4's outcome)
1. Move content to `content/*.json` with `$schema`, starting with the most-edited files: changelog, careers, nav, SEO copy.
2. Split `site.js` into `routes.json` and content files.
3. Split `forms.js` into schemas and `form-copy.json`.
4. Decompose `app.js` into pipeline, admin and health modules.
5. Split `components.js`.
6. Move to design tokens as data, with `tokens.css` generated.
7. Move page copy out of page modules, page by page.

**Phase 3: governance** (the breaking-change gate is done; the rest is under **Open**)
`CODEOWNERS` and branch protection on `contracts/**`, `src/generated/**`, `src/lib/**`, `src/server/**` and `designs/tokens.json`, plus the schema breaking-change gate (section 7.6).

**Outcome.**
- Routine changes are data-only edits in `src/content/**/*.json`: copy, nav, changelog, roles, testimonials, SEO, form labels. The editor validates them as they're typed, CI validates them again, and no test needs editing. Articles and videos are stored content, edited at `/admin/content`.
- Those edits can't reach the security pipeline, storage keys, routing schema or delivery contracts.
- Changing a foundation means deliberately changing a versioned, review-gated JSON Schema. The tests follow automatically, because they validate against it rather than restate it.
