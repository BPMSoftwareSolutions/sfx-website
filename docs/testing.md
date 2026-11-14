# Testing policy

**Contract schemas are the authority. Tests are not.**

A rule that a JSON Schema can state lives in a schema and is enforced by the generic contract suite. No test restates it. Hand-written tests carry maintenance cost and can drift, so they are kept to the minimum below. Every check that exists is listed in this file. One that isn't listed doesn't belong.

Decided 2026-11-10. This file is the decision record: it resolves every open point in [test-analysis.md](test-analysis.md).

**Registered 2026-11-14, owner requested:** [Consumer Stability](consumer-stability-contract.md) adds initially red JSON Schema observations to the existing contract suite: `observed/consumer-outcome-continuity` measures structured outcomes across actual API delivery, storage and rendered Raw data; `observed/consumer-program-authority` requires estate decision receipts for emitted progression/assessment claims. The existing workbench crawl supplies observations; `consumer-continuity.js` measures exact JSON matches without domain-specific acceptance rules. There is no new test class, guard or per-case unit test. These run in `npm test` and intentionally block the release gate while the target fails. Receipt shape alone does not prove estate authority; the [audit](consumer-stability-audit.md) records that and the remaining unimplemented conformance proofs.

---

## 1. What runs

**Registered 2026-11-14, owner requested:** `architecture/sfx-api-boundary` independently constrains the established Host transport surface. The generic manifest-source suite validates configured operations and all properties permitted by the API policy schema (optional entries included); the existing API crawl records its exercised policy for the generic observed suite. The extraction adapter contains no approved-operation list or assertion. New domain capabilities require no new test case. The existing fake-only `readRunPage` makes permitted/exercised conformance red until migrated. See [the foundation boundary](sfx-api-foundation-boundary.md).

| Class | Where | What it is | Who decides what's in it |
|---|---|---|---|
| **Contract suite** | `test/contracts/` | Generic over `contracts/manifest.json` and `contracts/boundaries.json`. It validates every data file, editor bundle and registry claim, and every **observed** contract against what the running site actually emits. Every folder source must match at least one file, and every JSON file in a folder the manifest closes (`closedDirectories`, or a folder a source covers) must be accepted by some source, so a record or tool input can't exist without a contract (registered 2026-11-12, see below) | Grows only with contracts; never names a file, field, path or value |
| **Outage-critical checks** | `test/critical/outage.test.js` | C1–C5 below | The owner (approved 2026-11-10) |
| **Ring 0 guards** | `test/invariants/` | G1–G14 below | The owner's approval for every addition |
| **Tool self-tests** | `scripts/contracts/compat.selftest.mjs`, `scripts/tests/deploy-container.tests.ps1`, `node scripts/gcp-integration/capabilities/build.mjs check` | Tests of the version gate, of the deploy script, and of the GCP capability builder (its canonical text against the estate's recorded digests, its reused program fragments against the proven programs, and its drafted sources, the generated operations file included, against what it builds) | Run in CI **only when that tool changes** |
| **Production smoke** | CI deploy job, `scripts/deploy-container.ps1` | C2 and C3 against production at deploy time | The owner (approved 2026-11-10) |

**Gates. Each runs once in CI.**

| Gate | Where it runs |
|---|---|
| `node scripts/contracts/generate.mjs --check` | CI step and release gate |
| `npm run typecheck` | CI step |
| `node scripts/contracts/compat.mjs` | CI step (base: the PR's target, or the previous push) |
| `npm test` (the three classes above) | CI step and release gate |

**Registered 2026-11-12, with the owner's approval** ("If these do not violate the architecture model, I'm fine with it."), after a review found both had been written without being listed here: the contract suite's folder rule above, which is generic over the manifest (it reads `closedDirectories` and the folder sources and names no path), and the GCP capability builder's self-test, which runs only when `scripts/gcp-integration/`, `contracts/gcp-integration/` or `contracts/external/sfx-estate/` changes. Neither adds a class: they belong to the contract suite and the tool self-tests.

---

## 2. Rules for every test

1. **Never restate a contract.**
   - If a schema can state the rule, the rule goes in the schema, and the generic suite enforces it.
   - Testing that a schema rejects bad data is testing Ajv. Don't.
2. **No typed paths, copy, field names, options or policy values.**
   - Paths come from the route registry (`src/content/site.js`) and the endpoints policy (`src/policy/endpoints.json`).
   - Fixtures come from contract `examples`, through `exampleOf()` (`test/helpers/contracts.js`, `test/helpers/leads.js`).
   - Expected values come from the policy files.
3. **Examples are part of the contract.** Every `examples` value must satisfy the schema it annotates; the contract suite checks this. A contract whose field a generator can't build (e.g. a pattern) declares `examples`.
4. **An observed contract needs an observation.**
   - `test/helpers/observe.js` must observe at least one value for every contract the manifest lists under `observed`, or the suite fails.
   - The content system's observations are split by concern and called from that one crawl: `helpers/cms-storage.js` (what the file and Blob stores write and read back, against a fake Blob service that verifies Shared Key signatures), `helpers/cms-public.js` and `helpers/cms-admin.js` (every public and editor page state, which also feed G2 and the rendered-classes contract through `helpers/real-app.js`).
   - The workbench's are split the same way: `helpers/workbench-admin.js` drives every state of the signed-in workbench against the fake API's run routes, the GCP integration's journey included (declared services, followed streams, outcomes, evidence, the review and its page route, provider captures); `helpers/workbench-public.js` renders the front door; `helpers/workbench-views.js` renders every view from contract fixtures, including states a fake run can't easily reach; `helpers/workbench-program.js` renders and observes the network's tabs, the program board and After the MVP. The Capability Composer's are `helpers/workbench-compose.js` (the driver: a signed-in owner against the fake API, whose catalog is derived from the contracts' own examples, a break-glass viewer and SideFX sign-in off), with one file per region it calls in order: `workbench-compose-documents.js`, `-edits.js`, `-canvas.js`, `-simulate.js` and `-ask.js` ([capability-composer-plan.md](capability-composer-plan.md) section 10). Its crawl extends the workbench's existing assertions: X2 (nothing in the composer admits a run but an approval) and W6 (another person's composition, its simulate page and its review answer 404).
   - `helpers/sfx-api.js` drives the real API client against the fake API (`helpers/sfx-api-fake.js`) through every operation and failure mode: the API down, slow, answering garbage or a non-JSON 502; a stream that drops and resumes, ends at a session's end, never ends or never answers; retained events whose chunk digest differs or that expand past their bound; a page whose bytes, length or declared digest differ.
   - Where a contract governs a serialization (feeds) or declares what another component uses (client-script hooks), the observation also proves the served bytes or the script match it.
5. **New checks need the owner's approval.** A new outage-critical check or Ring 0 guard is added to the register below, with the date, before it is written.
6. **Every check runs once.** No check is duplicated across CI steps, tests or files.
7. **Tool self-tests run only when their tool changes.**

---

## 3. Register

### Outage-critical checks (approved by the owner, 2026-11-10)

| ID | Check | In `npm test` | Against production |
|---|---|---|---|
| C1 | The app boots with production settings. Data and policy files passing their contracts is the contract suite's job | `outage.test.js` | Deploy smoke: `/healthz` answers |
| C2 | `/healthz` serves the build the image was built with | `outage.test.js` | CI deploy job and deploy script wait for the new build |
| C3 | Production settings select durable Azure Table storage, and readiness reports the store in use | `outage.test.js` | CI deploy job and deploy script require `store: azure-table` |
| C4 | Every registered page returns 200 | `outage.test.js` | |
| C5 | One lead per form, generated from its contract, is stored end to end | `outage.test.js` | |

### Ring 0 guards (decided 2026-11-10 under the owner's delegation)

Each guard is behavior no schema can express, whose failure is **silent** (nothing visible on the site) and **severe** (security, privacy or lost leads). Each is written generically, so no UX change touches it.

| ID | Guard | File |
|---|---|---|
| G1 | Import direction: Ring 0 and server modules never reach content or views, even transitively; `lib` never reaches `policy`; pages never import pages; `src/` never imports `scripts/` or `test/`. **Extended 2026-11-11 (owner approved, [SideFX API integration](sfx-api-integration-plan.md)):** the API client `src/sfx-api/` is a foundation: it never reaches content, views, server or policy; only the composition root imports it, and only it imports the API's contracts | `deps.test.js` |
| G2 | Every page the server can render is CSP-safe, and static scripts and styles load nothing external. **Pending owner approval (2026-11-10, CMS):** the helper now accepts exactly what the CSP grants: an `<iframe>` from a `frame-src` origin (the YouTube embed), an `<img>` from an https `img-src` origin (YouTube thumbnails), a `<script type="application/ld+json">` data block, and an external https link carrying `rel="noopener"` **Approved 2026-11-12 ([GCP integration](gcp-integration-plan.md) GD12):** on the review page alone, the helper accepts a same-origin `<iframe sandbox>` whose source is the review's page route, as that page's response class grants; the delivered document is checked against its own CSP. Written 2026-11-12 (`cf92640`, `2800696`): `reviewFrame` and `assertDeliveredDocument` in `helpers/csp.js`, over the delivered documents `helpers/workbench-admin.js` serves | `security.test.js`, `helpers/csp.js` |
| G3 | Admin is closed: disabled without a password, refuses missing or wrong credentials, and locks out repeated failures (limits from policy). **Pending owner approval (2026-11-10, CMS):** the same checks cover `/admin/content`; the lockout is shared between `/admin` and `/admin/content`; and the editor refuses (403, nothing written) a cross-origin post, a cross-site Referer, a post with neither Origin nor Referer, a tokenless post and a forged token. **Pending owner approval (2026-11-11, [estate readings](estate-readings.md)):** the capture post refuses (403) a cross-origin post, a cross-site Referer, a post with neither Origin nor Referer, a tokenless post and a forged token, stores nothing, and nothing reaches the API. **Pending owner approval (2026-11-11, [workbench](workbench.md)):** the workbench's objective, approve, cancel, rename and delete posts refuse (403) a cross-origin post, a cross-site Referer, a post with neither Origin nor Referer, a tokenless post, a forged token and a token rendered for another viewer; nothing is stored or changed, and no run is admitted **Approved 2026-11-12 ([GCP integration](gcp-integration-plan.md)):** the service, action and inspect posts refuse a cross-origin post, a cross-site Referer, a post with neither Origin nor Referer, a tokenless post, a forged token and a token rendered for another viewer; nothing is stored or changed, no run is admitted, and nothing reaches the API. Written 2026-11-12 (`cf92640`), in the workbench's G3 test. **Pending owner approval (2026-11-12, [outcome views](outcome-views-plan.md) section 8):** every outcome primitive and the generic view render hostile strings (`<script>`, `javascript:`, attribute breakers) escaped and inert **Pending owner approval (2026-11-13, [Capability Composer](capability-composer-plan.md) section 10):** every composer post refuses a cross-origin post, a cross-site Referer, a post with neither Origin nor Referer, a tokenless post, a forged token and a token rendered for another viewer; nothing is stored, no run is admitted, and nothing reaches the API. A capability's name, a contract id, a finding's words and a proposal's labels that carry hostile strings render escaped and inert on the canvas, in the inspector and in the outline | `security.test.js` |
| G4 | The form pipeline stores nothing from cross-origin, tokenless, forged, expired, oversized, non-form or over-rate submissions; a spoofed forwarding entry doesn't evade the rate limit | `security.test.js` |
| G5 | Visitor-supplied values are escaped wherever they render, and can't inject formulas into the CSV export | `security.test.js` |
| G6 | Static files never escape `public/` or expose dotfiles, and no redirect leaves the site | `security.test.js` |
| G7 | Failures never leak: error pages and readiness hide details, and logs never carry lead content. **Pending owner approval (2026-11-11, [workbench](workbench.md) W9):** the workbench front door's composer sends no field, so an objective never reaches a URL, and so never an access log (in the rendered-pages crawl). The log records themselves are the contract suite's: `observed/log-record` v3 refuses an objective, a reply or a summary **Approved 2026-11-12 ([GCP integration](gcp-integration-plan.md) X9):** a page's bytes and a declaration's text never reach a log or a URL. Written 2026-11-12 (`cf92640`): through the declared services, the review's three tabs, and its page route inline and as a download **Pending owner approval (2026-11-13, [Capability Composer](capability-composer-plan.md) section 10):** a composition's title, an instruction to OV3, a catalog search text, a finding's words and a proposal's content never reach a log | `security.test.js`, `helpers/workbench-public.js` |
| G8 | Every store refuses a lead that violates the lead contract, writes nothing, and reports no lead content | `storage.test.js` |
| G9 | Legacy records migrate on read without being rewritten; violating and corrupt records are excluded and counted | `storage.test.js` |
| G10 | The Table store keeps working when its token expires: refreshed before expiry, and once after a 401, outside the retry budget | `storage.test.js` |
| G11 | **Credential containment** (approved 2026-11-11, [SideFX API integration](sfx-api-integration-plan.md) H5). Across a crawl that signs in, rechecks and signs out against the fake API: the password and the API bearer never appear in any response body, header (except inside the sealed session cookie), URL, redirect or log record; the bearer reaches the API only in `Authorization`. **Pending owner approval (2026-11-11, estate readings):** the crawl also opens the readings section and captures a reading; the bearer reaches the API's catalog read only in `Authorization`, and appears in no response or log. **Pending owner approval (2026-11-11, [workbench](workbench.md) W3):** the viewer also holds the workbench role; it proposes an objective, approves it, and opens the running conversation, its state answer and the network page under the same checks; one run is admitted, and the run reads carry the bearer in `Authorization` **Approved 2026-11-12 ([GCP integration](gcp-integration-plan.md) X11):** the bearer reaches the stream, events, graph, declaration and inspection calls only in `Authorization`, and appears in no response, state answer or log; after a sign-out no further call carries it, because a running turn's follower has stopped. Written 2026-11-12 (`cf92640`): a turn left running at sign-out, whose follower the guard waits to see stop **Pending owner approval (2026-11-13, [Capability Composer](capability-composer-plan.md) section 10):** the bearer reaches the catalog, details and scenario reads the composer makes (and the check, projection and assembly reads once published) only in `Authorization`, and appears in no response or log | `identity.test.js` |
| G12 | **Outage isolation** (approved 2026-11-11, plan H7). With the fake API unreachable, slower than the client timeout, answering contract violations or a non-JSON 502: every registered page returns 200, readiness `status` is unchanged, and sign-in answers `unavailable`. **Pending owner approval (2026-11-11, estate readings):** the app runs with a stored reading, and in every failure mode each page that cites its kind renders the stored value. **Pending owner approval (2026-11-11, [workbench](workbench.md) W8):** rendering the front door `/workbench`, with or without a session, makes no API call (in the rendered-pages crawl) **Approved 2026-11-12 ([GCP integration](gcp-integration-plan.md)):** with the fake API unreachable, slow, answering contract violations or a non-JSON 502, and with a stream that never answers, every registered page returns 200, readiness is unchanged, a conversation renders from the store, and the review panel renders its stored evidence. Written 2026-11-12 (`cf92640`): the stream never sends its head, and a stored conversation, a running one and the review panel render in every failure mode **Pending owner approval (2026-11-13, [Capability Composer](capability-composer-plan.md) section 10):** with the API unreachable, slow, answering contract violations or a non-JSON 502, every registered page returns 200, a composition renders from the store with its kept check shown as last read, and an edit is still saved | `identity.test.js`, `helpers/workbench-public.js` |
| G13 | **Public pages don't vary by session** (approved 2026-11-11, plan H6). Every registered page is byte-identical with and without a valid session cookie, and no public response sets a cookie. **Pending owner approval (2026-11-11, estate readings):** the check runs with a stored reading, so a page that renders one is covered. **Pending owner approval (2026-11-11, [workbench](workbench.md) W8):** the front door `/workbench` is also byte-identical with a break-glass session, which holds every role (in the rendered-pages crawl) | `identity.test.js`, `helpers/workbench-public.js` |
| G14 | **Verified bytes** (approved 2026-11-12, [GCP integration](gcp-integration-plan.md) X3). The review's page route never serves bytes whose SHA-256 differs from the digest the retained outcome named, whatever the API answers: wrong bytes, a different length, and bytes whose digest matches (served). Silent, since a wrong page looks like a page, and severe, since it would claim a verified delivery. Written 2026-11-12 (`cf92640`): the fake API answers matching bytes (served), wrong bytes, another length and bytes that differ from their declared digest (each answered 404), inline and as a download. **Pending owner approval (2026-11-12, [outcome views](outcome-views-plan.md) section 8):** extended to documents: an outcome view's document block shows bytes only when their SHA-256 equals the digest the outcome names (with U16) | `security.test.js` |

**G3, extended 2026-11-11 (owner approved, plan H8–H10):** with identity sign-in enabled, the sign-in and sign-out posts refuse a cross-origin post, a cross-site Referer, a post with neither Origin nor Referer, a tokenless post and a forged token, and write no session; sign-in refusals count toward the shared admin lockout; a revoked API session stops working within `session.recheckSeconds`; a tampered, expired or foreign-key cookie is refused and cleared; an identity viewer is refused a surface their roles don't include. In `security.test.js`.

**Proposed, not written (needs the owner's approval):** the content-store counterparts of G8–G10. Every content store refuses a document that violates its collection's contract and writes nothing; stale and create-only writes never overwrite; the Blob store keeps working when its token expires. Today the contract suite observes the stores' round trips (`helpers/cms-storage.js`), and the publishing service refuses stale edits, but nothing checks these failure paths directly.

G10 found a real defect when it was written. The refresh after a 401 consumed a transient-retry attempt, so with `retryDelaysMs: []` (valid under the storage contract) an expired token broke every lead write. It is fixed in `src/store/table.js`.

---

## 4. Where the removed tests' rules live now

The 2026-11-10 cleanup removed about 130 hand-written tests, and 281 tests per run became 160. Nothing they protected was dropped silently. Every rule moved into a contract, an observation or a guard, or was dropped for the reason given.

| Removed | Now |
|---|---|
| Tests that a schema rejects bad data (31 HTTP-policy mutations, admin/contact query strings, invalid Azure responses, invalid leads) | The schemas themselves. Runtime validation at startup, and the generic suite |
| `robots.txt`, `sitemap.xml` and feed regex tests | `observed/robots`, `observed/sitemap`, `observed/atom-feed`: the served bytes must equal the serialization of a contract-valid model |
| "The site sets no cookies" | `observed/response-headers` v2 (no `set-cookie` on any response) |
| "Registry pages have unique titles" | `route` v3 (`x-uniqueBy: title`) |
| "Manifest icons exist" | Already `assets/webmanifest` (icons reference the generated public-asset list) |
| Class coverage, `site.js` hooks, selectors match markup | `observed/rendered-classes` (generated `css-classes` + `ui-hook-classes`), observed over every rendered page; the observation proves `site.js` uses exactly the declared hooks |
| Proxy-header parsing (`X-Forwarded-*`, Origin, Referer, Host) | `request/headers` v1, enforced at the edge (`enforceHeaderContract`); the observation proves the edge removes every violating header. Spoofed forwarding: G4 |
| Health payloads, CSV export, log records, page context, form state, leads, Table entities, check-leads report | Their observed contracts, all produced by one crawl (`test/helpers/observe.js`) |
| Version-gate unit tests | `scripts/contracts/compat.selftest.mjs`, run only when `scripts/contracts/` changes |
| `generate --check` and the version gate inside `npm test` | Their CI steps only (they ran twice) |
| HTTP mechanics (compression, ETag/304, HEAD, 405, trailing slash, static types, dev reload, canonical host) | Dropped: protocol behavior in stable Ring 0 code, visible if broken; not outage-critical |
| Helper unit tests (dotenv, CSV cells, basic-auth parsing, rate limiter, form tokens, validation engine, encoding negotiation, client IP) | Dropped as unit tests. The security-relevant behaviors are covered end to end by G3–G5 |
| Markup, accessibility and style conventions (exact form markup, heading levels, ids, product-preview tabs, reduced motion, page-stylesheet prefixes, custom properties, image sizes, changelog anchors) | Dropped: UX-coupled, so every UX change would have edited them |
| Store internals (signing, retries, connection strings, paging, store selection) | Dropped; store selection in production is C3 |
| Hand-typed fixtures in the shared helpers | Generated from the contracts (`test/helpers/leads.js`) |
