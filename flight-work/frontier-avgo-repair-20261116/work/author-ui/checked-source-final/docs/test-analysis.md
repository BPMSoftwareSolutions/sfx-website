# Test analysis: findings and decisions

**Status: resolved (2026-11-10).** Every finding below carries its decision. The resulting policy and the register of every check that exists are in [testing.md](testing.md). Nothing here is open.

The review found the contract suite in `test/contracts/` to be the real authority, fully driven by data. Most of the ~150 tests in `test/invariants/` were hand-written. Many restated contract rules, pinned route paths and policy values, or checked markup details that change with the UX. The deploy smoke checks had been defined without the owner's approval.

---

## 1. Tests no contract governed

| What they checked | Decision |
|---|---|
| HTTP mechanics: compression, ETag/304, HEAD, 405, trailing slash, static types, dev reload | **Dropped.** Protocol behavior in stable Ring 0 code, visible if broken, not outage-critical |
| Security edges: path traversal, open redirect, cross-origin 403, admin auth and lockout, CSV formula guard | **Kept as guards** G3–G6 (generic; values from policy) |
| Proxy headers (`X-Forwarded-*`, Origin, Referer, Host) | **Gap closed with a contract:** `request/headers` v1, enforced at the edge before any code reads a header. The observation suite proves every violating header is removed. Spoofed forwarding entries: G4 |
| Azure client internals: signing, retries, token refresh, connection strings, store selection | **Token refresh kept** as guard G10 (it found a real defect). Store selection is C3. The rest **dropped** |
| Rendered HTML: one h1, unique ids, leaked values, `noopener`, emails, CSP-safe markup | **CSP safety kept** (G2). The structure and accessibility conventions **dropped** as UX-coupled |
| CSS and script hygiene: class coverage, page-stylesheet prefixes, custom properties, reduced motion | **Gap closed with a contract:** `observed/rendered-classes` over generated `css-classes` and `ui-hook-classes`. The other conventions **dropped** |
| Import direction | **Kept** as guard G1 |
| Tooling and helpers: version gate (13), dotenv, CSV and basic-auth helpers, rate limiter, form tokens | The version-gate tests are a **tool self-test** that runs only when `scripts/contracts/` changes. The helper unit tests are **dropped**; their security behavior is covered end to end by G3–G5 |
| Image sizes | **Dropped** |

## 2. Tests that overlapped a contract

| Finding | Decision |
|---|---|
| Tests of the schema itself (31 HTTP-policy mutations, query enumerations, invalid Azure responses and leads) | **Deleted.** The schemas are enforced at startup and by the generic suite; testing that a schema rejects data tests Ajv |
| Duplicate runs (policy re-validation, feed regexes, two orphan checks, `generate --check` and the version gate inside `npm test`) | **Deleted.** Every check runs once |
| Restated values (env defaults, page-context, retry statuses) | **Deleted.** The contracts state them |
| Hand-copied fixtures | **Replaced** by `exampleOf()`: fixtures are generated from contract `examples`, `const`, `enum` and bounds. The contract suite checks every example against the schema it annotates |
| Hard-coded policy values and paths | **Removed.** Every remaining test reads paths from the registry and endpoints policy, and values from policy |
| Rules that belonged in contracts | **Moved:** unique titles to `route` v3; no cookies to `observed/response-headers` v2; manifest icons were already in `assets/webmanifest` |

## 3. UX changes that need a contract change

**Legitimate, and unchanged:** these touch stored data or security.
- Form fields and options.
- Route shape.
- Policy invariants, e.g. embedding YouTube needs a CSP change.
- New server copy keys: a key is the interface between code and copy, so adding one is a code change anyway.

**Decided: the per-feature and per-block props contracts are Ring 2** (feature-owned), not foundational.
- They version like every contract (README rule 7). A version bump is a feature change, made by whoever changes the feature.
- Their layout limits (at most 3 footer columns, at most 6 stats, attribution lengths, a required eyebrow) are each feature's own design constraints. They stay with the feature.
- **Ring 1 keeps only the meta-rules:**
  - every block and feature has a closed props contract (generated dispatch);
  - rich text is safe;
  - links resolve to registered routes or the outbound allowlist;
  - assets exist;
  - claims carry evidence;
  - fact collections are 0..n.

  These change only through a reviewed decision.

The classification is in [architecture.md](architecture.md), section 3.

## 4. UX changes that needed foundation changes

| UX change | Decision |
|---|---|
| A new page needs a code module in `src/views/pages/` | **Change.** Page render options move into page data, and a page made only of blocks needs only data. Tracked as A1 in [architecture.md](architecture.md), section 9 |
| A new kind of form field | **Legitimate.** It is stored data, so the meta-contract changes by design |
| A fact collection that can be empty | **Change.** One shared empty-state definition and one renderer primitive; changelog-list and roles-list migrate to it. Tracked as P0.7 in [mission-plan.md](mission-plan.md) |
| The "Illustrative" label lives in `mockWindow` | **Keep.** Every product-UI mock is built on it |
| The fallback page's markup is in `src/server/respond.js` | **Keep.** It is the last-resort page and must render when the view layer has failed, so it can't depend on views. Its copy is data |
| Form error presentation was pinned by tests | **Resolved.** Those tests are deleted; form markup is free to change |
| Any new client interaction edits the one global `site.js` | **Keep.** One small CSP-friendly script. Split it only when a page needs behavior no other page uses; the hooks contract stays |
| Shared visual components live in the global `site.css` | **Keep** by convention. The prefix-rule test is deleted |

## 5. Smoke and outage checks

The deploy smoke checks had been defined without approval:
- the CI and deploy-script build wait;
- the Azure Table readiness check;
- the release gate;
- the 69-check deploy harness.

**Approved (2026-11-10).** The outage-critical set is C1–C5 in [testing.md](testing.md):
- C1: the app boots with production settings.
- C2: `/healthz` serves the deployed build.
- C3: durable storage is selected and readiness reports it.
- C4: every registered page returns 200.
- C5: one lead per form, generated from its contract, is stored end to end.

C2 and C3 also run against production on every deploy.

**Decided:**
- **Security checks stay in CI** as the generic guards G2–G7: silent, severe and UX-independent.
- **The deploy harness** runs only when the deploy script changes.
- **The version-gate self-test** runs only when its tool changes.
- **Everything else in the "unnecessary" list is deleted.**

## 6. How schemas drive tests

**Done:**
- **One observation crawl** (`test/helpers/observe.js`) produces every observed contract's values. A contract it never observes fails the suite, so an `observed` claim in the boundary registry can't be empty.
- **Fixtures** are generated from contracts (`exampleOf`, `test/helpers/leads.js`).
- **Paths** come from the route registry and the endpoints policy; **values** come from policy.
- **The three test-only rules** moved into their contracts.

**Result:** 281 tests per run became 160. About 130 hand-written tests and three helpers were deleted. The suite fails on each of three mutations tried while it was rebuilt: the edge no longer enforcing headers, a response setting a cookie, a page rendering an unstyled class.
