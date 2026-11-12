# GCP integration in the workbench: build plan

**Status:** in progress since 2026-11-12. Draft 2 (draft 1 corrected the same day after a review against [architecture.md](architecture.md)) is the plan being built: the owner accepted every recommendation of GD1–GD15 on 2026-11-12 (section 13), and the foundation (P0.3) is built; P0.2 waits for the owner's session. **Owner:** Sidney Jones. **Design:** [designs/gcp-integration/](../designs/gcp-integration/index.html) (draft 1, pushed in `6ddb112`; its eight decisions are open and carried here as GD1–GD8). **Source plan:** sfx-platform `docs/gcp-integration/` (the implementation plan, fifth revision; the realization; the provider verticals; all 2026-11-11, all proposals: nothing in them is declared, provisioned or qualified).
**Rules:** the [README architecture rules](../README.md#architecture-rules), [architecture.md](architecture.md), the SideFX API plan's invariants H1–H12 ([sfx-api-integration-plan.md](sfx-api-integration-plan.md)) and the workbench plan's W1–W9 and WD1–WD6 ([workbench-plan.md](workbench-plan.md)). This plan keeps them, except for the changes it makes on purpose: [section 5.1](#51-invariants-this-plan-changes) lists each one with the decision that makes it and the contract version that carries it (architecture rule 3). Testing policy: [testing.md](testing.md).

## 1. Goal

sfx-platform's plan enables **one real user journey**, the executive financial review, through a stable consumer contract and a GCP-backed provider (a Java renderer on GKE), under explicit service expectations; it retains evidence, makes one governed improvement and verifies it. It promises the person **six moments** (at submission, while underway, when something goes wrong, at delivery, on return, after use), asks its consumer for **three interactions** (admission, observation, retrieval) and binds it to two invariants: **F**, observation is not execution, and **G**, a declaration change reaches the consumer with no release.

This plan makes the OV3 workbench that consumer. It builds the design's nineteen screens on real data, with nothing simulated (WD6): the journey for the pilot user, the machinery for the owner (providers, service levels) and the program (the plan as a project, governed change approvals).

**Done when** a pilot user can do the journey end to end in the workbench (start from the declared service, approve, follow the run step by step, receive the review, inspect its basis and timing, return to it, give feedback), the owner can see the renderer and the service levels, and the owner runs the plan's units from the program board, with every screen showing only what the estate declared, retained or verified.

**What this plan is not.** The estate work (the route, the renderer revision, the registry rows, feedback, the evaluation) is sfx-platform's, under its authoring SLA; the provider (Java, GKE, delivery) is the provider repository's. The website is a consumer (product contract: API projections only, H1). Section 8 names what each website item needs from those units and what the workbench shows before it lands.

## 2. The journey, screen by screen

What the live workbench (`f6c169e`) shows today, what each design screen needs, and the item that builds it.

| # | Screen | Moment | Today | Missing | Item |
|---|---|---|---|---|---|
| 1 | Start from a declared service | At submission | The composer and four starter objectives; the catalog is read on the network page only | The declared services, each read from its declaration; the composer's service chip and the one declared input; the objective composed in the service's words | J1 |
| 2 | The scope, before approval | At submission | The approval card: objective, OV3 entry, who it runs as | The scope block read from the declaration (promise, inputs, what you get, a deadline only when declared); the service chip on the message | J1 |
| 3 | Underway | While underway | The run state as polled, the elapsed time, the run id | The route's declared steps with their real state, the render step's phases, the provider hop, what is kept so far, "you can close this page": from the run's events | J2 |
| 4 | Connection lost | Something goes wrong | A read that fails shows "unavailable" | The observation state (following, reconnecting, unavailable) and the replay of missed events | J2 |
| 5 | Delivered | At delivery | OV3's fulfillment, disposition, reply and turns; the receipts | The route's outcome variant with its declared meaning, the result tile (the page by digest and size, "delivery verified"), what it contains by kind, the steps with times, "within its deadline" | J3 |
| 6 | The review | At delivery | Nothing | The review panel, Page tab: the delivered bytes, verified against the digest, in a sandboxed frame; Download | J4 (U8) |
| 7 | Its basis | At delivery | The provenance line: run id, digest, read time, OV3's conversation | The lineage: request, route revision, sources, review digest, renderer release, presentation profile, delivery verification | J4 |
| 8 | Why it took that long | At delivery | The elapsed time | The three situations, the step waterfall, the provider attempt with its trace reference | J4 |
| 9 | Not delivered | Something goes wrong | A failed run: exit code, failure, reply | The outcome variant, what exists (the kept review) and what is missing (the page), and the next action as a declared action awaiting approval | J3, A2 |
| 10 | Reconciling | Something goes wrong | Running | The run's own reconciliation state as the estate reports it, what may repeat as declared, "Check now" | J2, J3 |
| 11 | Every outcome, named | Gallery | n/a | Rendering coverage: one fixture per outcome variant | J3 |
| 12 | Feedback | After use | Nothing | The three questions; Send is the approval of one run of the feedback capability, as the person | A1, A3 |
| 13 | On return | On return | Past turns render from the store with no API call | The as-delivered banner, the recorded feedback, "a newer presentation exists" when a current declaration read differs from the delivered basis | J5 |
| 14 | Providers | Machinery | The network page: entry, catalog counts, recent runs | The Providers tab: the declared providers from their captured inspections (GD10) and the catalog; verifications from retained runs | M1 |
| 15 | Service levels | Machinery | Nothing | Captured evaluations with provenance; the `operations` role | M2 |
| 16 | GCP integration | Program | A project page lists its conversations | The program board: done when, the five questions, the demonstrations with their units and states, the owner inputs, a composer that starts a unit | R1 |
| 17 | Approve exactly this revision | Program | OV3's completed card | A governed-change approval: the `approve-flight-plan` action on the candidate OV3's output names | A4 |
| 18 | The change landed | Program | Nothing | The closure chain from the admitted runs' outputs; the builds that did not change | A4 |
| 19 | After the MVP | Program | Nothing | The progression's stages and the eight verticals, from the program's declared data | R2 |

## 3. Research findings (2026-11-12, from sources dated 2026-10-31 to 2026-11-11)

Each fact names its source. P0.2 confirms or corrects every one with the owner's session before the contracts that depend on it are fixed; a corrected fact is edited here in place, with the date.

### 3.1 The API (sfx-api)

| Need | Operation | Status | Source |
|---|---|---|---|
| Admit the objective, read the run and its output | `POST /sfx/v1/runs`, `GET /sfx/v1/runs/{runId}`, `GET …/output` | **Live in the workbench** (`policy/sfx-api` v3). The first production run has not been made yet (workbench.md, known gaps) | This repository |
| A capability's declaration: promise, scenarios, contracts | `GET /sfx/v1/circuits/{capabilityId}/details`, `GET …/scenario` | **Served.** Shapes not recorded here | sfx-api `docs/legacy-api-comparison-2026-10-31.md`, endpoint map |
| The run's retained events | `GET /sfx/v1/runs/{runId}/events` | **Served.** `{status: READ, runId, chunkCount, chunks[]}`; each chunk `{firstCursor, lastCursor, recordCount, sha256, content}` is the events as one JSON array, UTF-8, brotli-compressed, in base64, with the SHA-256 of the compressed bytes. No paging or filters. Retained when the run ends, by `append-api-run-trace`, live since 2026-10-31 (image `6a019421`). The same day's comparison says "empty for runs the declared API admitted"; that predates the switch | sfx-api README, The host, Runs; `legacy-api-comparison`, Events |
| Following the run live, with gap signals | `GET /sfx/v1/runs/{runId}/events/stream` | **Served since 2026-10-31**, resolving to `open-api-run-stream`: server-sent events, `id: <cursor>`, `event: <kind>`, `data: <event>`, resume with `?after=` or `Last-Event-ID`, `: keepalive` while quiet, `event: end {runId, state, cursor}` once completed, `event: session-ended` at the session's expiry or a failed recheck (every 5 s per session). Feature status: "a run's events reach its stream as they are observed" is probed; "the signed-in journey over HTTP (sign in, admit, stream, reconnect, read back) needs a session and has not run yet." The design's "answered 501 when last recorded" is the morning of the switch | README, Runs; `features/open-api-run-stream.feature` |
| An event | | `{eventId, cursor, at, kind, payload, rootExecutionId?}`. Lifecycle kinds `run.admitted`, `run.started`, `run.exited` (state, exit code, failure, capture); other kinds are the kernel's `observationType`. The live channel's frame shows `subject: {capabilityId, namespaceId}` on `run.started`. **Whether a nested capability execution (a route's step) appears as its own event, under which kind, and whether it carries a message or a digest, is not recorded.** The progress model (6.5) depends on it | README, Runs and the live observation channel |
| The run's execution graph | `GET /sfx/v1/runs/{runId}/graph` | **Served:** `{status, runId, graphs[]}`, every execution root | README, Verified; endpoint map |
| The delivered page's bytes | `GET /sfx/v1/runs/{runId}/delivery` | **501** `OPERATION_DISPATCH_NOT_DECLARED`: "the store holds no delivery" | README, The frontdoor and Verified |
| The retained run's evidence | `GET /sfx/v1/retained-runs/{runId}` | Served (`read-run-evidence`), user caller | README, Verified |
| A provider as the registry declares it | `GET /sfx/v1/providers/{providerId}/inspection` | Served: `provider-inspection.v1`, 11 result sets; **18.5 s** for a machine caller in sfx-api's verified table | README, Verified |
| Lists: offered services, providers, flight plans | | **None published.** `read-provider-registry`, `search-provider-registry`, `read-flight-closure`, `read-run-evidence` and `assess-run-timing` are capabilities: reading through them admits a run | Catalogue baseline; endpoint map |
| Idempotency | `Idempotency-Key` | The live admission binds the header (`$header.idempotency-key`): a replayed key from the same caller answers the same run and executes nothing (the `respond` directive); the same key for another capability is refused `IDEMPOTENCY_KEY_CONFLICT`. The README's "not honored yet" describes the synchronous `admit-api-run`, which no longer serves admission. The workbench's W2 assumed the key is not honored | README, Runs and The frontdoor |
| The admission's answer | | 202 with the run; the workbench accepts 200 and 202 and keeps `runId` | README, Runs; `external/sfx-api/admitted` v1 |
| Who may read runs | | A caller without a principal reads `NOT_FOUND`; only a user caller (bearer) reads runs. Every workbench read runs as the person (W3), unchanged | README, The frontdoor |
| Capacity | | One or two resident kernels on a shared 4 GB plan; warm p95 3.35 s; a stream is answered by the facade, and each session's streams share one recheck every 5 s. Host bounds: a trace chunk ≤ 2000 events and 524,288 bytes; ≤ 50,000 events per run; ≤ 1 MiB per observation; keep-alive within 15 s | sfx-api `docs/sla/host-sla.md`; API plan 2.1 |

### 3.2 OV3 and the estate (sfx-platform)

| Fact | Consequence | Source |
|---|---|---|
| OV3's input `agent-objective-request.v1` is `{objective}` and nothing else. No field names a route, a service or a conversation | Starting from a declared service means composing the objective's text (GD2). Continuing OV3's own conversation stays a known gap | `live-circuit/circuit/objective-run.js`, `objectiveInput` |
| Through OV3 the route runs **inside** OV3's run. OV3's output `objective-pursuit.v1` carries `reply`, dispositions and `turns[{turn, action, capability, disposition, status, reason}]`; fulfillment is verified separately. **Where the route's structured outcome (its `status`, digests and basis) lands for the consumer is not recorded:** in OV3's output, in the trace, or nowhere | The screens at delivery depend on it. P0.2(i) finds out; U11 asks for it; GD2 has a contingency | `contracts/workbench/defs.schema.json` result; the plan's section 1; the catalogue baseline (OV3 "returns the actual result") |
| Declared today (catalogue baseline, 104 entries the plan builds on): OV3, `verify-objective-fulfillment`, `manage-conversation`, `read-run-evidence`, `assess-run-timing`, `read-provider-registry`, `generate-executive-financial-report`, `render-markdown-html-page`, `python-markdown-page-operation`, `connect-mcp-server`, `call-mcp-tool`, `verify-provider-scenario`, `plan-`/`review-`/`approve-`/`fly-flight-plan`, `read-flight-closure`, `read-retained-artifact`, `download-artifact`, `read-artifacts`, `inspect-provider-surface`, `publish-provider-pages`, `search-provider-registry` | The generic parts of this plan can be exercised against existing capabilities before any unit lands | `catalogue-baseline-2026-11-11.json` |
| **Not declared** (new in the plan): `prepare-executive-financial-review` (Demonstration 1, unit 7), `record-review-feedback` (unit 8), `evaluate-review-service-levels` (unit 9); the page capability's second renderer (unit 6); the provider's registry rows (unit 4). The names are proposals | The items that mirror their contracts wait for them (section 8) | Implementation plan, Demonstration 1 |
| The plan's consumer primitives (sfx-platform's `primitive-inventory.v1`): client-owned workspace panes, private session custody, explicit run admission, run-scoped evidence, sandboxed generated page, verified installer download | The workbench already embodies explicit admission, run-scoped evidence and private custody; the review panel is its sandboxed generated page (GD3) | `docs/sla/primitive-inventory.v1.json` |
| The product contract names five components "and no others"; the plan's ledger marks Explorer and Content as the primary surface an **agent proposal**; the realization's "add no SFX platform interaction" counts implementation changes of the five | The workbench is a sixth party. U6 (name sfx-website a consumer) is open; U13 asks the plan to name the workbench its primary surface (GD1) | `docs/sla/product-contract.md`; realization, decision ledger |
| Delivering a page is the content delivery boundary's: issue and redeem a private view, read a document and its declared assets, resolve a public address. Content is on staging, not `main` | The Page tab needs a published read of the bytes under the person's session (U8) | `docs/sla/content-delivery-boundary.v1.json`; the plan, section 1 |
| A unit that finds no declaration it needs records a blocker with four elements (the passing precedent, the observed failure, the comparison, why no admissible route exists) before any implementation work is claimed | This plan records such findings in section 11 as upstream requests, never as website workarounds (H1) | `docs/sla/authoring-sla.md`, blocker classification |
| The plan's four service objectives: a durable acknowledgment within 2 s (99%); `DELIVERED` within 120 s of admission (95%); a committed transition shown by a connected consumer within 5 s (99%); an authorized retrieval within 3 s (99%). All proposed, none adopted | The workbench is the measuring consumer for the third: polling every `pollSeconds` (3) with a `stateCacheSeconds` (2) read is at the edge of 5 s. Measured in Demonstration 1, tuned by policy, not now | Implementation plan, section 4 |

### 3.3 This website: what the work touches

| Where | Today | Extension |
|---|---|---|
| `src/sfx-api/client.js` | JSON answers only; path parameters `{runId}` only; one response bound per operation | `{capabilityId}` and `{providerId}` parameters; a per-operation timeout; a stream reader beside it |
| `src/sfx-api/runs.js`, `estate.js` | admit, read, readOutput; a generic `read(operation, token)` with one answer contract per estate operation | events (decoded and verified), graph, retained run; details, scenario, inspection |
| `src/server/workbench/service.js` | The turn's life; `refresh()` reads a running run at most once per `stateCacheSeconds`; `finish()` retains a bounded result once (W5) | Turn kinds; the follower (6.5) feeding `refresh()`; a generic outcome; the evidence snapshot |
| `contracts/workbench/*` v1, `policy/workbench` v1, `page-context` v8, `query/workbench` v1, `content/workbench` v1, `workbench-projects` v1 | The objective turn and OV3's output | Section 7 |
| `src/views/workbench/turns.js`, `shell.js`, `composer.js`; `public/js/workbench.js` | The approval card, the live card, the result card; polling `/state` and reloading on a phase change | The service chip and scope, the route steps, the result tile, the review panel, the tabs; progress updates without a reload |
| `src/server/admin-auth.js`, `policy/access` v2 | One role per surface: `content`, `leads`, `workbench` | `operations` (GD6, GD15) |
| `src/policy/http.json` | CSP `default-src 'self'`, `frame-src` YouTube only, `frame-ancestors 'none'`, `X-Frame-Options: DENY` | Two response classes (GD12): the delivered document, and the review page that frames it. The site-wide directive set is unchanged |
| `test/helpers/sfx-api-fake.js`, `workbench-admin.js`, `workbench-views.js` | Run routes with scripted states; the crawl of every state; every view from fixtures | A scripted event stream, chunked events, a graph, details, an inspection, delivery 501, actions |
| `designs/gcp-integration/` | `css/journey.css` (liftable `wb-` classes), `js/art.js` (32 new icons); designs never ship (`.dockerignore`) | Lifted into `public/css/workbench.css` and `src/views/workbench/icons.js` |

## 4. Decisions

GD1–GD8 are the design's "Decisions for you". **This plan assumes each recommendation**; a different call changes the items named in the last column. GD9–GD15 are raised by this plan. The review against the architecture (section 13) changed the recommendations of GD9, GD10, GD11, GD12 and GD15 and the contingency of GD2. The owner's answers go in the decision log (section 13).

| Id | Decision | Recommended, and assumed here | If decided otherwise |
|---|---|---|---|
| GD1 | Where the journey lives | **The workbench is the plan's primary surface**. The plan proposes Explorer and Content, but its own ledger marks that an agent proposal; the workbench is live, signed in and built around OV3. The workbench then carries the consumer obligations F and G (section 5) | J1–J5 still build, since they serve any objective; the pilot's acceptance moves to Explorer and Content, and U13 is withdrawn |
| GD2 | Scope at submission | **Start from a declared service.** The workbench reads the route's declaration (which runs nothing) and shows its scope before approval; the objective still goes through OV3, which resolves the route. **Contingency:** if P0.2(i) shows that the route's outcome and basis do not reach the consumer through OV3's output or the trace, the service's run is admitted to the route directly, as a declared action (A1), with the same approval first; fulfillment verification is then shown only when published. The service then names its action, and the admission takes its capability from the policy, where it is `const` like every admission target (6.8): the services list never supplies what is admitted | The direct admission becomes the rule, and the scope card shows exactly what runs |
| GD3 | The page inside the workbench | **The review panel shows the delivered bytes**, verified against the digest the outcome named, in a sandboxed same-origin frame with no scripts (6.7); Download gives the same bytes. Needs U8. Until U8 lands, the Page tab shows the digest and size and says the bytes are not published to this consumer yet | Link out to Content on staging: an external link, the bytes unverified by the workbench, and no Download |
| GD4 | A generic consumer | **Nothing in the workbench's code names the review's capabilities.** Steps, phases, outcome meanings, scope rows and basis rows come from declarations and retained answers (X1). Which services and providers to offer is declared data (GD11) | n/a: the plan's invariant G requires it of every consumer |
| GD5 | Feedback is a run | **Send feedback is the approval**: one run of the feedback capability, as the person, admitted by the Send post (a signed form bound to the viewer, naming the exact payload: W1's rule holds, and section 5.1 widens its wording from the approve post to every admitting post). Every other effect keeps its approval card, including rendering a page from a kept review | Feedback gets an approval card like every action |
| GD6 | Who sees providers and service levels | **Providers: everyone with the workbench role**, since it shows declared registry data. **Service levels: a new `operations` role** (`policy/access` v3), because the list of bad outcomes names other people's runs | Both behind `operations`, or both open |
| GD7 | A plan as a project | **Demonstrations, units, questions and owner inputs as declared data** (`content/workbench-programs`), each unit linked to its conversation; the states on the board are derived from those conversations' runs, never typed | The program screens are not built; the project stays a folder of conversations |
| GD8 | Words | **Declared service** (a route offered with a promise), **the review** (the delivered page), **basis** (what produced it), **kept** where the estate says retained; **the renderer** for the provider | Copy edits in `content/workbench` v2 |
| GD9 | How the browser follows a run | **The browser keeps polling the website's state answer** (H2: the browser never talks to the API). The website follows the API's run stream server-side, one bounded follower per running turn, bound to the person's session (X11). **The state answer stays free of content**: it gains a progress revision and the observation state, and when either changes the script fetches the conversation page and swaps in the running card as the server rendered it (6.5). Every word still reaches the screen through `ctx.data` and the views (X1), and the card has one renderer. A website SSE endpoint is a later option (L1) | A website SSE endpoint from the start: more to build, the same data. Or the state answer carries the progress rows and the script builds them: one request fewer per change, but `workbench/state` then carries declared labels and event messages, so its "carries no objective, reply or credential" stops meaning "no content" (one more row in section 5.1), X1 gains a second path to the screen, and the card has two renderers |
| GD10 | Service levels and provider facts are captures | **Service levels: the owner approves one run of the evaluation**; the website stores its bounded result with provenance (run id, digest, read time), as it stores estate readings; the page renders the stored evaluation, so viewing it runs nothing (F). **Providers: "Read from the registry" is a post** that reads one provider's inspection with the viewer's own bearer (a read: it admits nothing) and stores it bounded with who read it, when and the answer's digest; the Providers tab renders the stored inspection and says whose read it is. Viewing the tab makes no inspection call, and one person's read is never shown as another's without saying so (W3) | Evaluate on page view: a run per view, which F forbids; not offered. Providers read on view and cached per person: nothing stored, but each person's first view waits for the read (18.5 s when last measured) |
| GD11 | Declared lists | **`content/workbench-services` names the services offered and the providers shown** (ids, the declared input the composer collects, the objective template), as `workbench-projects` names projects (WD1). Each service's input rule becomes a schema when the generator runs (a dispatch from service id to its input, as lead type to fields is), so the post is checked by a generated validator, never by code applying a limit it read from data. Every word about them is read from the declaration at request time and cached. Replaced by a published offered-services read when one exists (U10) | Offer every catalog capability as a service: no promise to show, and the composer has no input to collect |
| GD12 | The page route's response class | **`…/review/page` serves the verified bytes under its own class, and one page may frame it** (`policy/http` v2, every value `const`). The **delivered document**: `Content-Security-Policy: sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'`, `X-Frame-Options: SAMEORIGIN`, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, inline or `attachment`; the schema pins `sandbox` and forbids any `script-src`. The **review page**: the site's CSP with `frame-src 'self'`, on that page alone. The site-wide directive set, `policy/youtube-csp` and every public response stay exactly as they are. For that one response this weakens three pins (section 5.1): no `'unsafe-inline'`, `frame-ancestors 'none'` and `X-Frame-Options: DENY`. The last two must give way for a frame at all: the site sends `DENY` on every response, and a CSP with no `frame-ancestors` leaves it in force. A weakening of an invariant is a schema change with a review (architecture rule 3), so it is the owner's call | **A new tab, no frame:** the Page tab opens the verified page as a sandboxed top-level document, as an uploaded file opens today; only the style rule is relaxed, and both framing pins hold. **No page:** the Page tab offers Download only. **`frame-src 'self'` site-wide** instead of a review-page class: one directive set, but it needs `policy/youtube-csp` v3 ("nothing else may be framed") and every public response's CSP gains it |
| GD13 | A retry of an uncertain admission | **If P0.2(h) shows the live admission honors the key**, an `uncertain` turn offers one explicit post, "Retry with the same key", which re-sends the same admission; W2's "never retried" becomes "never retried without an approval and never with a new key" (section 5.1); the client itself still never retries (`admitRun.retry` stays `const false`). Else as today: the person decides whether to run again | As today |
| GD14 | Reads that are capabilities | **The workbench never admits a run in order to read** (F). Provider verifications, flight closures, timing assessments and evaluations are shown from the retained outputs of runs the person approved, or from published reads; where only a capability can answer, the page offers the run as an explicit approval ("Evaluate now") and shows "not readable here" until it has run | n/a |
| GD15 | Who sees a program | **A project may declare the roles that see it** (`workbench-projects` v2 `roles`); the GCP integration project declares `operations`, so the pilot user's sidebar does not list it. The role names are the access contract's own enum (a `$ref`, so a project can never name a role the gate doesn't know), and the rule gates more than the listing: a viewer without the role gets from the project's routes the answer an undeclared project gets (404), and cannot move a conversation into it. Conversations stay private to their owner as before (W6). Admin pages may vary by viewer; H6 binds public pages only | The project is listed for everyone with the workbench role, empty for the pilot |

## 5. Invariants

These come on top of H1–H12 and W1–W9, and map the plan's invariants A–G onto this consumer. Each is enforced by a contract where a schema can state it, otherwise by structure or a guard (section 9; a guard needs the owner's approval before it is written).

| Id | Invariant | Plan's | Enforced by |
|---|---|---|---|
| **X1** | **Declaration-driven words.** Every service name, promise, scope row, step name, phase, outcome variant and its meaning, basis row and provider fact shown comes from a declaration read or a retained answer, carried to the view in `ctx.data`. The copy file holds the chrome's words only | G, WD6 | `workbench/view` v2 requires each label in data; `content/workbench` v2 refuses any string shaped like a capability id (`^[a-z0-9]+(-[a-z0-9]+){2,}$`), with its reason in a `$comment` |
| **X2** | **Observation is not execution.** Every GET, every state poll, every stream subscription, every declaration read and every capture admits nothing. Only an approve post, a Send post (GD5), an explicit action post or a same-key retry (GD13) admits, each naming its exact payload | F, W1 | `policy/sfx-api` v4: `admitRun` is the only operation that POSTs to `/runs`, and every operation this plan adds is `const` GET (the identity posts, `openSession` and `revokeSession`, are unchanged). By injection: the follower, the declaration reads and the review are handed read functions only, and G1 already forbids a server module from importing the API client, so none of them can reach an admission (6.2). The admit path is reachable only from the approve, action and retry handlers |
| **X3** | **Bytes are verified before they are shown.** The Page tab and Download serve bytes only when their SHA-256 equals the digest the retained outcome named; otherwise nothing is served and the panel says what was expected and what was read | A, E | Ring 0 (`src/server/workbench/review.js`); G14, proposed |
| **X4** | **Bounded retention.** Progress steps, kept-so-far rows, basis rows, timing steps, provider attempts, evaluation rows, inspection rows and page bytes are all bounded by policy; a snapshot past its bound is kept truncated and says so. What one events read may expand to when decoded is bounded too; a read past that bound is unavailable, never partly used (H4) | W7 | `policy/workbench` v2 and, for the decoded events, `policy/sfx-api` v4; `maxItems` and `maxLength` in `workbench/defs` v2 |
| **X5** | **Nothing repeats silently.** The website never re-admits on its own. A stream reconnect is a read. The next action after a failure, and a retry of an uncertain admission (GD13), are explicit posts, each approved and each carrying its identity | C, W2 | W1 and W2; the follower has no admit path (X2) |
| **X6** | **Attribution is preserved.** A turn's stored result keeps the revisions, releases and digests as answered. A later declaration read compares and never rewrites; "as delivered" renders from the store | E, H7 | `workbench/conversation` v2: `finish()` writes a result only on a `running` turn, once; the "newer revision" note is view data, not stored |
| **X7** | **Private.** A review, its bytes, its evidence and its feedback are reachable only under the conversation owner's session; the service-levels page needs `operations`; a project that declares roles is listed, reachable and a move's target only for a viewer who holds one of them | D, W6 | Store keys from the session; `policy/access` v3; `workbench-projects` v2, whose `roles` refer to the access contract's role enum; the project routes and the move post check the viewer's roles before anything renders or changes |
| **X8** | **Truthful absence.** What the estate has not declared, retained or published is shown as such ("not declared", "not published to this consumer", "no answer yet", "no retained verification readable here"), never filled in | W4, WD6 | Every optional block in `workbench/view` v2 has an explicit `state` enum, and the views render each state |
| **X9** | **Logs carry no content.** A log line names conversation, turn, run and action ids and dispositions, never an objective, a feedback answer, a page or a declaration's text | W9 | `observed/log-record` v4 refuses `feedback`, `answers`, `page` and `bytes` fields; the crawl checks every line |
| **X10** | **Stored conversations stay readable.** Every conversation stored under `workbench/conversation` v1 validates under v2 unchanged: each new member is optional, a turn with no `kind` is an objective turn, and nothing v1 allowed is narrowed. A change that cannot be additive ships with a declared migration on read, as lead records have; a version bump never makes a stored document unreadable | W5 | `workbench/conversation` v2 and `workbench/defs` v2 keep v1's `examples` unchanged, and the contract suite validates every example against the schema it annotates (6.4) |
| **X11** | **The bearer never outlives its session.** A follower holds the person's bearer in memory only, while it follows their run: never stored, never logged, never in a state answer. It stops when the person's website session ends (sign-out, whatever the API answers about revocation; a failed recheck; expiry) and never reconnects after the stream's `session-ended` | H5, H9, H10, W3 | Followers are keyed by principal and run, and the session's sign-out and failed-recheck paths stop them; none runs past its session's expiry; the G11 extension (section 9) |

### 5.1 Invariants this plan changes

Six statements that H1–H12, W1–W9 and the architecture make today do not survive this plan as written. The architecture asks that a weakening be explicit, versioned and reviewed (rule 3), so each is listed with what it becomes. Everything else in them stands as written. The owner's answer to the decision in each row is the review.

| Stated today | Where | Becomes | By | Carried by |
|---|---|---|---|---|
| "An objective is admitted only by an approve post"; "the admit path is reachable only from the approve handler" | W1 (workbench-plan.md) | A run is admitted only by an explicit post that names its exact payload and carries a form token bound to the viewer: approve, Send, an action's approval, Evaluate, and a same-key retry. A page view, a refresh, a poll, a stream, a declaration read or a capture never admits | GD5, GD13, 6.8 | `workbench/input/*` v1 for the new posts; X2 |
| "The admission POST is never retried"; the admission "carries an idempotency key and is never retried" | W2; architecture 7.2 (SideFX API, runs); the `admitRun` `$comment` in `policy/sfx-api` v3 | The client never retries an admission: `admitRun.retry` stays `const false`. Once P0.2(h) proves the key is honored, the person may re-send the same admission with the same key by one explicit post; never automatically, never with a new key | GD13 | `policy/sfx-api` v4 (the constant unchanged, the comment reworded); `workbench/input/retry` v1 |
| "The admission body is pinned to the OV3 entry" | Architecture 7.2 (SideFX API, runs; workbench policy); `policy/workbench` v1; `external/sfx-api/admission` v1 | The admission body is pinned to the OV3 entry or to one declared action. Each action's capability is `const`, as OV3's is, so adding one is still a schema change: two in v2, one more with each of units 8 and 9, and the route under GD2's contingency | 6.8, GD2 | `policy/workbench` v2 and later; `external/sfx-api/action-*` v1 |
| "The bearer stays in the sealed session cookie"; every API call is made inside a request | workbench.md (Logs and privacy); `identityBearer` in `src/app.js` | A follower holds the person's bearer in memory while it follows their run, and no longer than their session (X11). It is still never in a page, a URL, a log, the store or the state answer (H5) | GD9 | X11; the G11 extension |
| "CSP may never contain `'unsafe-inline'` and must include `frame-ancestors 'none'`"; `X-Frame-Options: DENY` on every response; H2 enforced by "`policy/http` is unchanged" | Architecture 3 and 7.2 (HTTP policy); `policy/http` v1; `observed/response-headers` v3; H2 | They hold on every response but one: the delivered document allows inline styles inside a scriptless sandbox, `frame-ancestors 'self'` and `SAMEORIGIN`. One page, the review page, may frame this origin. H2's enforcement becomes "`policy/http` names no API origin" | GD12 | `policy/http` v2; `observed/response-headers` v4; the G2 extension |
| "The catalog is read in two places": an editor's capture of a reading and the workbench's network page. Two annotations and a code comment still say "only when an editor captures a reading" | Architecture 7.2 (SideFX API, estate), corrected on 2026-11-12 to the system as built; the `readCircuits` `$comment` in `policy/sfx-api` v3; the description of `external/sfx-api/circuits` v1; `src/sfx-api/estate.js` | Estate reads also happen when a signed-in person opens the workbench home or a conversation (the declarations, and the catalog behind "not declared") or captures an inspection: with their own bearer, cached per person, never on a public page (H6) | GD2, GD10, GD11 | `policy/sfx-api` v4 (the new operations); the two annotations and the comment are reworded in the same change (an annotation needs no version) |

Kept on purpose: the state answer still carries no content (GD9); the site-wide CSP, `policy/youtube-csp` and every public response are untouched (GD12); and a read made with one person's bearer is never shown as another's without saying whose it is (GD10).

## 6. Target design

### 6.1 Rings

| Ring | What | Where |
|---|---|---|
| 0 Invariants | The stream reader (bounded server-sent events with the person's bearer); the events decoder (brotli, SHA-256 verified); the follower and the progress reducer (events to steps, generically); the declaration reads and their cache; the inspection captures; the review bytes verifier; declared actions (a closed set, approval first); the program's derived states | `src/sfx-api/{stream,events}.js`, `src/sfx-api/{runs,estate}.js`, `src/server/workbench/{observe,declarations,review,actions,programs,service}.js` |
| 1 Contracts | Section 7 | `contracts/` |
| 2 Variability | The views (services, scope, route, review panel, basis, timing, providers, service levels, program board, after the MVP), the styles lifted from the design, the client script, the copy, the declared services and programs | `src/views/pages/workbench-*.js`, `src/views/workbench/*`, `public/css/workbench.css`, `public/js/workbench.js`, `src/content/workbench*.json` |

### 6.2 Components and the dependency direction

**The direction (G1, architecture rule 5).** `src/app.js` stays the composition root: the only module that imports `src/sfx-api/`, and the only server module that imports content. It builds the stream reader, the events and estate reads and the runs with their policy injected, and hands each server module exactly the functions it needs, together with the workbench policy and the declared services, programs and projects. No module under `src/server/workbench/` imports the API client, its contracts (`src/generated/sfx-api.js`), content or views; no module under `src/sfx-api/` imports policy, content or a server module. The follower, `declarations.js` and `review.js` receive read functions only, which is what makes X2 structural.

- **`src/sfx-api/stream.js`.** Opens one `GET` of a stream operation with the bearer in `Authorization`, parses server-sent events (`id`, `event`, `data`, comments), enforces the bounds (`observe.maxEventBytes`, `maxEvents`, `maxSeconds`, `keepaliveTimeoutSeconds`), yields `{cursor, kind, data}` validated against `external/sfx-api/run-event`, and resumes with `?after=<cursor>` when the connection ends without `end`. It has no admit path (X2). Like every module under `src/sfx-api/`, it imports no policy (G1): `src/app.js` injects its bounds, as it injects the client's.
- **`src/sfx-api/events.js`.** `readEvents`: the chunks of `GET …/events`, each base64-decoded, its SHA-256 checked against the chunk's, then brotli-decompressed (`node:zlib`, no new dependency) up to the operation's decoded-bytes bound, and validated against `external/sfx-api/run-events`. The digest covers the compressed bytes only, so it cannot bound what they expand to: the decoder is given the bound and stops at it. A chunk that fails its digest or passes the bound makes the whole read unavailable (H4). `readGraph`, `readRetainedRun`.
- **`src/sfx-api/estate.js`.** `readCircuitDetails`, `readCircuitScenario`, `readProviderInspection`, each with its answer contract in `ESTATE_ANSWERS`.
- **`src/server/workbench/observe.js`, the follower.** One per running run per process, as `reading` is one read per run today. Started by the first page view or state poll of a running turn; stopped at `end`, at `observe.maxSeconds`, or when nobody polled for `observe.idleStopSeconds`. It holds the person's bearer in memory only and never past their session (X11): it also stops at sign-out, on a failed session recheck and at the session's expiry, and it treats the stream's `session-ended` as the end of following, never a reason to reconnect. The next poll under a live session starts it again. Reduces frames to the progress snapshot (6.5), writes it to the turn at most every `observe.progressWriteSeconds` and at the end, and answers the observation state (`following`, `reconnecting`, `unavailable`, `ended`). When the stream is unavailable the run-state read continues as today, so nothing the workbench shows today is lost.
- **`src/server/workbench/declarations.js`.** Resolves the declared services (GD11) against the catalog and the details reads, cached per person for `declarationCacheSeconds`, and the declared providers against the catalog and their stored inspections; captures an inspection on the "Read from the registry" post and stores it with its provenance (GD10); composes a service's objective from its template and the declared input; answers "not declared" when the capability is absent and "not read yet" when a provider has no capture (X8).
- **`src/server/workbench/review.js`.** At a run's end, one read each of the events and the graph (X2), reduced to the bounded evidence snapshot: basis rows, timing steps, the three situations and the provider attempts (6.7). On a Page view, the bytes read under the person's session (U8), verified (X3), served under the delivered-document class (GD12), kept in memory under the owner's principal and the run for `review.pageCacheSeconds`, and never stored.
- **`src/server/workbench/actions.js`.** Declared actions (6.8): the closed set from policy, each with its body contract, its approval mode and its result handler. Admission through `runs.admitAction`, the person's bearer, one admission per approval (W2).
- **`src/server/workbench/programs.js`.** Pure: unit, demonstration and question states from the program's declared data and the conversations that link to its units.
- **`service.js`.** Turn kinds (`objective`, `action`); `refresh()` takes the follower's progress and observation; a generic outcome beside OV3's; `finish()` retains the result and asks `review.js` for the evidence once.
- **Views and the client.** New view modules per component. `public/js/workbench.js` stays progressive enhancement: when the state answer's progress revision or observation state changes, it fetches the conversation page and swaps in the running card as the server rendered it (steps, phases, kept rows, the observation line), with no reload and no markup of its own, so the card has one renderer and every word has passed through the `html` escaping (GD9). It also opens and closes the review panel (the sidebar folds on desktop; a full-screen sheet on phones), moves between tabs with the arrow keys, adds the palette's entries, and handles the feedback choices. Every hook it uses is declared in `contracts/ui/workbench-hooks.json`.

### 6.3 Routes

Every route sits under `adminWorkbench`, behind the admin gate with role `workbench`, built by `src/lib/workbench-paths.js`. Nothing public changes (W8, H6, H11): no public route, page or response header, because the site-wide CSP is untouched (GD12).

| Path | Methods | Page key or answer | What |
|---|---|---|---|
| `/admin/workbench` | GET, POST | `workbench-home` | Gains the declared services. POST `service-objective` starts a conversation from a service with its declared input |
| `/admin/workbench/c/{id}` | GET, POST | `workbench-conversation` | New intents: `service-objective` (a follow-up from a service), `feedback` (Send, GD5), `action` (approve a proposed action, by its action turn), `retry` (GD13) |
| `/admin/workbench/c/{id}/state` | GET | `workbench/state` v2 | Each turn's phase and, for a running turn, its progress revision and observation state: no label, message or other word (GD9) |
| `/admin/workbench/c/{id}/review` | GET | `workbench-review` | The conversation with the review panel open; `?tab=page`, `basis` or `timing`; `?turn=` selects a delivered turn (the latest by default). Esc and the close button return to the conversation. The one page whose response class may frame this origin (GD12) |
| `/admin/workbench/c/{id}/review/page` | GET | bytes | The verified page (GD3, GD12); `?download=1` answers it as an attachment. 404 when the turn has no delivered page; a read that is unavailable or unverified answers the panel's state, never bytes |
| `/admin/workbench/network` | GET | `workbench-network` | Unchanged, now the Overview tab |
| `/admin/workbench/network/providers` | GET, POST | `workbench-network-providers` | The declared providers (GD6), each from its stored inspection. POST `read-provider` captures one provider's inspection (GD10) |
| `/admin/workbench/network/service-levels` | GET, POST | `workbench-network-service-levels` | Role `operations`. POST `evaluate` approves one evaluation run (GD10) |
| `/admin/workbench/p/{project}` | GET, POST | `workbench-project` | Gains the program board when the project declares a program (GD7); POST `objective` may carry `unit`. 404 for a viewer who holds none of the roles the project declares (GD15) |
| `/admin/workbench/p/{project}/after` | GET | `workbench-project-after` | The progression and the verticals; the same 404 (GD15) |

Posts keep the editor's pipeline: same-origin, content type, body limit, a signed form token bound to the viewer, the intent's input contract, then the service. A refusal is 403, 415, 413 or 400 and changes nothing. Answers stay 303 with `?notice=` (`query/workbench` v2 adds `sent`, `evaluated`, `retried`, `action-proposed`, `not-published`, `provider-read`).

### 6.4 Data

**The conversation** (`workbench/conversation` v2). A turn gains:

| Field | What | Bound |
|---|---|---|
| `kind` | `objective` (to OV3, as today) or `action` (a declared action, 6.8) | enum |
| `service` | The declared service the objective was composed from: `capabilityId`, `namespaceId`, the declaration's `definitionDigest` when read, and the input `{name, value}` | one |
| `action` | For an action turn: the policy action id, the capability, namespace and input contract as admitted, the bounded payload, and `about`, the turn it refers to (the delivered turn a feedback or a next action concerns) | payload ≤ `actions.payloadMaxChars` |
| `progress` | The follower's snapshot: `revision` (a counter the state answer repeats, GD9), `cursor`, `updatedAt`, `steps[{key, label, capability?, state: pending, running, done, failed, unknown, startedAt?, endedAt?, message?}]`, `kept[{label, digest, at}]`, `eventsSeen`, `truncated?` | `observe.stepsMax`, `observe.keptMax` |
| `result.outcome` | Beside OV3's output: the run's declared outcome as answered, `contractId`, `status`, the variant's declared meaning when readable, and a bounded map of codes, digests, sizes and revisions found at its top level | `evidence.fieldsMax` |
| `evidence` | Read once at the run's end (W5): `readAt`, the digests of the events and graph answers, `basis[]` rows, `timing {steps[{label, startSeconds, seconds}], situations {before, inside, after}}`, `attempts[{capability, release?, trace?, span?, seconds}]`, `truncated?` | `evidence.*Max` |
| `unit` | On the conversation: `{program, demonstration, unit}` when it was started from a program board | one |

The phase enum does not change. "Reconciling" is not a website phase: it is the run's own state and the outcome's own disposition, shown as answered (W4). An action turn lives the same life as an objective turn.

**Stored v1 conversations stay readable (X10).** The content store validates the `workbench` collection against one contract version and never returns a document that violates it (`src/store/content/documents.js`), so v2 has to accept every document v1 accepted: each member in the table above is optional, a turn with no `kind` is an objective turn, and nothing v1 allowed is narrowed. `workbench/defs` v2 follows the same rule for `result`. A later change that cannot be additive ships with a declared migration on read, as lead records have (`migrations/lead`); it is never made by letting stored conversations fail their contract.

**Evaluations** (`workbench/evaluation` v1, collection `evaluations`, key `<program or service>.<sequence>`): what one approved evaluation run answered, bounded, with provenance: `runId`, `digest`, `readAt`, `capturedBy`, the objectives (`question`, `good`, `total`, `late`, `failed`, `unresolved`, `pending`, `objective`, `proposed`), the bad outcomes (`runId`, `countedAs`, `outcome`, `where`, `at`) and the reconciliation (`exportGood`, `exportTotal`, `matches`). Every capture is kept; the page renders the latest (GD10).

**Inspections** (`workbench/inspection` v1, collection `inspections`, key `<provider id>.<sequence>`): what one read of a provider's inspection answered, bounded, with provenance: `providerId`, `digest`, `readAt`, `capturedBy`, and the result sets the Providers tab shows (6.9). Every capture is kept; the tab renders the latest (GD10).

Both new collections are registered in `src/store/content/documents.js` with their generated validators, so each document is validated before every write and after every read, like every collection.

**Declared data.**
- `content/workbench-services` v1: `services[{id, capabilityId, namespaceId, input: {name, maxLength, pattern?}, objective}]` (the objective is a template with the input's placeholder) and `providers[{id, providerId}]`. A generated enum `workbench-service-ids`, and a generated dispatch `workbench-service-inputs` (service id to the schema of its one input) that the service-objective post's contract refers to (GD11). Under GD2's contingency a service also names its `action` (the generated enum `workbench-action-ids`); it never carries an admission target of its own.
- `content/workbench-programs` v1: `programs[{id, project, title, source: {title, href, revision, status}, doneWhen, questions[{id, text, answeredBy: [unit refs]}], demonstrations[{number, title, depths[], units[{number, title, owner?, request}]}], inputs[{title, detail, state: needed, default, provided}], after: {stages[], tracks[], verticals[], fixed[]}}]`. A generated enum `workbench-program-ids`. The first program is the GCP integration, written from the fifth revision.
- `content/workbench-projects` v2: a project may name a `program` and `roles` (GD15), where `roles` refers to the access contract's role enum; the GCP integration project is added (R3).

### 6.5 Observation: from the API's stream to the person's screen

```
run admitted ──▶ follower opens GET …/events/stream (bearer, after=0)
   frames ──▶ progress snapshot (bounded) ──write──▶ turn.progress    ◀──poll── page: GET …/state (v2): revision, observation
   stream drops ──▶ reconnecting: reopen with after=<cursor>           either changed ──▶ GET the page, swap in the running card
   no stream for observe.retrySeconds ──▶ unavailable: run-state read continues (today's behavior)
   event: end ──▶ one read each: run, output, events, graph ──▶ result + evidence (W5), once
   session ends (sign-out, failed recheck, expiry, session-ended) ──▶ the follower stops and drops the bearer (X11)
```

Rules of the reduction, kept generic (X1):
1. Lifecycle events (`run.admitted`, `run.started`, `run.exited`) set the run's state and times.
2. An event that names a capability (in `subject`, `payload` or `rootExecutionId` as P0.2 records it) opens a step for that capability in order of first appearance and closes it on its ending event; the step's label is the capability's declared name when the service's declaration was read, else the capability id.
3. The service's declaration seeds the step list when it names its steps (so pending steps show before they start); without it, steps appear as events name them.
4. A message is shown only when the event carries a declared message field; the workbench writes none (Demonstration 3's "clearer progress messages" is a declaration change and must reach the screen with no release, G).
5. A digest in an event's payload becomes a "kept so far" row, labeled by the event's kind.
6. Nothing is inferred from time: no percentage, no estimate (WD3).
7. When events name no steps, the card shows what it can: events seen, the last event's kind and time, and the run's state. That is the truthful degradation (X8).

P0.2 fixes the event shapes before the contract is written; the fake API scripts streams with the recorded kinds.

### 6.6 Declared services (GD2, GD11)

- The home page lists `services[]` resolved by `declarations.js`: the declaration's name, promise and user story, its scenario count and revision digest from the details read; "Read from the estate's declarations · N services" counts what resolved. A service whose capability the catalog does not list shows "not declared" and cannot be started.
- Choosing one puts its chip in the composer with the one declared input (validated by `workbench/input/service-objective`, which refers to the generated dispatch `workbench-service-inputs`: each service's `maxLength` and `pattern` are schema constraints by the time the server starts, so no code applies a limit it read from data) and the objective composed server-side in the service's words. The person may edit the text; the chip stays as provenance ("from the service").
- The approval card gains the scope block, every row read from the declaration: the promise, the inputs, what you get (the outcome contract's variants when the details read exposes them), a deadline only when a declared objective states one, and "Read from the service's declaration. Reading it ran nothing."
- Admission is OV3 with the objective verbatim (OI-02), as today; `turn.service` is recorded so the running and finished cards know which declaration to read for steps and outcome meanings. Under GD2's contingency the admission is the route itself, through the action the service names: the capability admitted is the one the policy pins for that action (6.8), never a value from the services list.

### 6.7 The review panel (GD3, GD12)

Three tabs beside the conversation, opened from a delivered result's "Open the review", "Basis" and "Timing", from the palette's "Open the latest review", and by URL.
- **Page.** A sandboxed same-origin frame (`sandbox` with no allowances) whose source is `…/review/page`. The bytes come from the published read U8 names, under the person's session, and are shown only when their SHA-256 equals the outcome's page digest (X3); the footer says "Opening this ran nothing", the delivery time and the digest. Download gives the same bytes. Until U8: the tab's state is `not-published`, with the digest and size from the outcome.
- **Basis.** The lineage rows from `evidence.basis`: the request (run id, entry, who, when), the route and its revision, the sources, the review's digest, the renderer's release and tool schema digest, the presentation profile, the delivery verification. Each row is present only when the outcome or the graph carried it (X8). The five-questions marks ("Which provider ran", "Which contract governed it") attach to the rows whose fields answer them.
- **Timing.** From `evidence.timing`: the total from admission to the state answer that showed completion; the three situations (before the renderer began, inside it, after the page was ready), classified by the step the route's declaration names as the render step and the capability that made the provider call; the step waterfall in seconds after admission; the provider attempt with release, workload, request and answer sizes, timings, trace and span ids with copy buttons, and "the workbench links nothing there".
- Desktop: the sidebar folds while the panel is open; Esc closes it. Phones: a full-screen sheet with its tabs at the top. Arrow keys move between tabs.

### 6.8 Declared actions (GD5, GD14)

`policy/workbench` `actions`: a closed map, each entry `{capability, namespace, inputContract, approval: send or card, role?, about: required or none}`. Which capabilities the workbench may admit is an invariant, not a fact: each capability is `const`, as the OV3 entry is, so adding one is a schema version (section 5.1). The policy therefore pins an action only once its capability is declared. v2 carries the two that exist today; each of the others joins in the version that ships with its unit, under the name that unit declares:

| Action | Capability | In the policy from | Approval | Offered when |
|---|---|---|---|---|
| `render-page` | `render-markdown-html-page` (declared) | v2 | `card` | A turn's outcome names it as the next action, with the kept review's digest and the profile (A2) |
| `approve-plan` | `approve-flight-plan` (declared) | v2 | `card` | OV3's output names a candidate flight plan by digest (A4) |
| `feedback` | `record-review-feedback` (proposed name) | Unit 8 | `send`: the Send post admits | A turn's outcome is a delivered result (A3) |
| `evaluate` | `evaluate-review-service-levels` (proposed name) | Unit 9 | `card`, role `operations` | Always, on the service-levels page (M2) |
| The service's route, under GD2's contingency only | `prepare-executive-financial-review` (proposed name) | Unit 7 | `card` | A declared service names it as its action (6.6) |

Each action has its body contract `external/sfx-api/action-<id>` v1, mirrored from the declared input contract **when that declaration exists** (the website's consumer contracts are the statement until the API publishes them, U2), and a post contract `workbench/input/<id>`. An action turn is proposed with its payload shown, approved, admitted once with the person's bearer (`runs.admitAction`, the same `admitRun` operation with a different body contract: H3's closed set of operations holds, and what widens is the set of bodies it may carry, section 5.1), followed and finished like an objective turn; its result is retained bounded. An action whose declaration is missing is not offered (X8), never stubbed.

### 6.9 The network's tabs (GD6)

- **Overview:** today's page.
- **Providers:** `services.providers[]` resolved: each provider's latest stored inspection (GD10) and the catalog's entry for the connection's capability (the catalog read is the viewer's own, cached per person as today). "Read from the registry" is a post: one inspection read with the viewer's own bearer and the operation's own timeout (the read took 18.5 s), stored bounded with who read it, when and the answer's digest. The tab shows that provenance beside the facts, and "not read yet" before the first capture (X8); viewing it makes no inspection call. The sections of screen 14 render what the stored inspection carries: responsibility, the boundary (inputs, outputs, what never crosses), connection, release, operating envelope, the three limits, scenarios. The scenario verdicts, the first experiment and the access checks render from retained outputs of the viewer's own approved runs when a conversation links them (`verify-provider-scenario` and the experiment's runs), else "no retained verification readable here" (X8). "What the estate has seen" lists the declaration changes and releases the inspection or those outputs name.
- **Service levels:** the latest stored evaluation (GD10): the four cards with counts first, the rules, every bad outcome as a row (a link only when the viewer owns the run, W6), the reconciliation and the change-independence line. "Evaluate now" proposes the `evaluate` action. Role `operations`; others answer 403 like any surface their roles do not include.

### 6.10 The program (GD7, GD15)

- A project that declares a program shows tabs: **Demonstrations** (done when; the five questions, each "answered" when a retained result exists on the units `answeredBy` names, else "No answer yet"; each demonstration with its depths and units; the owner inputs with their states; "Start the first evidence", a composer pre-filled with the next unit's request text and a link to the plan, since files are coming soon), **After the MVP** (the stages, the two tracks, the eight verticals and what stays fixed, from the program data) and **Conversations**.
- Starting a unit records `unit` on the conversation. A unit's state is its conversation's latest turn phase (not started, needs approval, running, completed, failed, uncertain); a demonstration's state is the aggregate; a unit the owner must do outside the workbench is marked `owner`.
- The governed change (A4): an OV3 turn whose output names a candidate plan renders the "Approve exactly this revision" card as an `approve-plan` action: the plan and candidate digests and the review's verdict from OV3's output; "what changes" and "what stays the same" from the candidate's and the current declaration's details reads when both are readable; "who it reaches" and "work in flight" as declared facts of the plan. The closure chain renders from the action's run output and from any later turn's output that carries the closure. "Unchanged builds": the website's own build (`/healthz`) and the renderer image from a basis; the API host and kernel builds when published (U14), else "not published".

## 7. Contracts

New:

| Contract | Governs |
|---|---|
| `external/sfx-api/circuit-details` v1, `circuit-scenario` v1 | The declaration reads: strict on the members the workbench shows (name, promise, user story, scenarios, revision digest), tolerant of the rest |
| `external/sfx-api/run-events` v1 | `GET …/events`: the envelope and each chunk's encoding fields; `examples` from P0.2 |
| `external/sfx-api/run-event` v1 | One event, as streamed or decoded: `eventId`, `cursor`, `at`, `kind`, `payload`, `rootExecutionId`; the lifecycle kinds as `const` branches |
| `external/sfx-api/run-graph` v1, `retained-run` v1 | `GET …/graph`, `GET /retained-runs/{runId}` |
| `external/sfx-api/provider-inspection` v1 | `GET /providers/{providerId}/inspection` |
| `external/sfx-api/delivery` v1 | `GET …/delivery`: the answer U8 publishes; until then its `examples` are the 501 refusal, and the client maps 501 to `not-published` |
| `external/sfx-api/action-feedback` v1, `action-render-page` v1, `action-approve-plan` v1, `action-evaluate` v1 | The bodies of the declared actions (6.8), each written when its declaration exists |
| `workbench/input/service-objective` v1, `feedback` v1, `action` v1, `retry` v1, `evaluate` v1, `read-provider` v1 | The new posts |
| `workbench/evaluation` v1, `workbench/inspection` v1 | A stored evaluation and a stored provider inspection (6.4), each validated before a write and after a read |
| `content/workbench-services` v1, `content/workbench-programs` v1 | The declared services and providers; the programs. Generated enums `workbench-service-ids`, `workbench-program-ids`, `workbench-action-ids` (from the policy's `actions`), and the generated dispatch `workbench-service-inputs` (GD11) |

Changed:

| Contract | Change |
|---|---|
| `policy/sfx-api` v4 | Operations `streamRunEvents` (kind `stream`, `text/event-stream`, retry false), `readRunEvents` (its own response bound, and a bound on what its chunks may expand to when decoded), `readRunGraph`, `readRetainedRun`, `readRunDelivery` (501 expected), `readCircuitDetails`, `readCircuitScenario`, `readProviderInspection` (its own timeout). Path parameters `{capabilityId}` and `{providerId}` with their patterns. `admitRun` is the only POST to `/runs` (X2); its `retry` stays `const false`, and its `$comment` and `readCircuits`'s are reworded as section 5.1 states them |
| `policy/workbench` v2 | `observe` (max event bytes, events, seconds, keepalive timeout, idle stop, progress write interval, steps and kept bounds, retry seconds, max followers per process), `evidence` (basis, timing, attempts and fields bounds), `review` (page max bytes, page cache seconds), `declarationCacheSeconds`, `actions` (6.8: only the capabilities declared today, each `const`; a later version adds each other action with its unit), `evaluation` and `inspection` (rows bounds) |
| `policy/http` v2 | Two response classes, every value `const` (GD12): the delivered document, and the review page that may frame it. The site-wide directive set does not change, so `policy/youtube-csp` v2 holds as written |
| `policy/access` v3, `identity/view` v3 | Role `operations` |
| `workbench/defs` v2, `conversation` v2, `state` v2, `view` v2 | Section 6.4 and 6.5; the view's new definitions: `services`, `scope`, `progress`, `observation`, `outcome`, `review`, `basis`, `timing`, `providers`, `serviceLevels`, `program`, `after`; every optional block with a `state` enum (X8). `conversation` v2 and `defs` v2 accept every v1 document and keep v1's `examples` (X10). `state` v2 adds a running turn's progress revision and observation state, and still carries no objective, reply, label, message or credential (GD9) |
| `content/workbench-projects` v2 | `program` and `roles` (GD15); `roles` is a `$ref` to the role enum of `policy/access` v3 |
| `query/workbench` v2 | `tab`, `turn`, `unit`, `download`; the new notices |
| `page-context` v9 | Page keys `workbench-review`, `workbench-network-providers`, `workbench-network-service-levels`, `workbench-project-after` |
| `content/workbench` v2 | The new copy; the X1 pattern rule |
| `observed/log-record` v4 | X9 |
| `observed/response-headers` v4 | The delivered-document class with its own pins (its CSP, `SAMEORIGIN`); every other class keeps today's, the review page's included |
| `ui/workbench-hooks.json` | The panel, tabs, progress, feedback and copy hooks |

### 7.1 As built (2026-11-12)

The foundation departs from the tables above in four places, each for a reason the architecture gives:
- **`workbench/journey` v1 instead of `workbench/defs` v2.** Every definition the plan adds is new, so it lives in a file of its own and `workbench/defs` v1, with the eighteen contracts that refer to it, stays as it is (architecture rule 7: a version only where a rule changes). For the same reason a finished turn's `outcome` sits beside its `result`, not inside it; X10 holds as written.
- **The intents are `service` and `inspect`**, not `service-objective` and `read-provider`: the generated bundle of post contracts keys each validator by its file's name, which must be an identifier.
- **Posts that no unit can serve yet are not written:** `feedback` (unit 8), `evaluate` (unit 9) and `retry` (P0.2(h), U15), with their notices. Each joins with its dependency, so no contract waits for an observation the crawl cannot make (testing rule 4).
- **A dispatch may come from a declared list** (manifest contract v6): the generator turns `content/workbench-services` into `workbench-service-inputs`, so each service's input bound is a schema constraint (GD11).
- **`workbench/evaluation` waits for unit 9**; the Service levels tab answers `no-capability` until then (8.7).

Each is registered in `contracts/manifest.json` and in the right boundary of `contracts/boundaries.json` (new boundaries: `sfx-api-observation` for the stream, events and graph; `sfx-api-declarations` for the details, scenario and inspection reads; `sfx-api-actions`; `workbench-review` for the bytes). Versions bump by the rules; `compat.mjs` gates them.

## 8. Phases and items

Statuses: Not started, In progress, Done, Blocked (by the dependency named). An item's status is updated in the same commit as its work, with the evidence.

### 8.1 P0: verify and lay the foundation

Nothing user-visible changes. Production behaves exactly as today.

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| P0.1 | **The decisions.** GD1–GD15 confirmed or changed by the owner | Each has a row in the decision log | | Done, 2026-11-12: every recommendation accepted (section 13) |
| P0.2 | **First evidence against `sfx-api-test`** with the owner's session, from a server, never a browser, recorded as contract `examples` and a dated record in `docs/records/` with no token: (a) admit one OV3 run and follow `…/events/stream` to its `end` (frames, kinds, cursors, keep-alives), then drop and resume with `after`; (b) read `…/events` after it ends: decode the chunks, check their digests, and record whether nested capability executions appear, under which kinds, and what they carry (a capability, a message, a digest); (c) `…/graph`; (d) `/circuits/{id}/details` and `/scenario` for `render-markdown-html-page` and OV3: which members exist (name, promise, user story, inputs, scenarios, steps, outcome variants); (e) `/providers/{id}/inspection` for an existing provider, its shape and latency; (f) `…/delivery` (expect 501); (g) `/retained-runs/{id}`; (h) replay the admission with its idempotency key (the same run, or a new one?); (i) where a nested capability's structured outcome lands for the consumer: run an objective whose route is an existing capability with a declared outcome and look in the output, the events and the graph | Every fact in 3.1 and 3.2 is confirmed or corrected with the date; GD2's contingency and GD13 are decided | The owner's session | Not started |
| P0.3 | **The contracts** of section 7 that P0.2 can fix, registered; the generator run; `workbench-paths` with the new routes; `src/views/workbench/stub.js` rendering every new form by the form conventions; the two new collections registered in `src/store/content/documents.js`; the composition root (`src/app.js`) wiring every new module with its injected policy, content and API functions, and the session-end hook that stops a person's followers (X11), so no agent edits it (6.2); one test hook file per agent, wired into the crawl (`test/helpers/observe.js`) and `real-app.js` | `generate --check`, typecheck, `compat` and `npm test` green with stubs | P0.2 | Done, 2026-11-12, built ahead of P0.2 as the owner decided (section 13): the shapes P0.2 records are written from sfx-api's sources and stay tolerant beyond what the workbench shows. Contract notes: section 7.1 |
| P0.4 | **The client foundation:** path parameters, per-operation timeouts, `stream.js`, `events.js` (brotli decode, digest check), the estate reads | Observed against the fake in every mode: down, slow, garbage, html502, a stream that drops and resumes, a stream that never ends (bounded), a chunk whose digest does not match and a chunk that expands past its decoded bound (each unavailable, nothing used) | P0.3 | Not started |
| P0.5 | **The fake API** extended: a scripted event stream per run plan (steps, kept digests, a drop, `end`), chunked events of the same run, a graph, details and scenario answers, an inspection, delivery 501, the actions' admissions and outputs, a route-shaped output with every outcome variant | The crawls reach every state of section 8.2–8.5 | P0.3 | Not started |

### 8.2 J: the journey

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| J1 | **Declared services** (6.6): the home list, the composer's chip and declared input, the composed objective, the scope block, the service chip on the message; a service whose capability is not declared shows so | Screens 1 and 2 on real declarations. Exercised with an existing capability before the route exists | P0; the route (unit 7) for the pilot's own service | Not started |
| J2 | **Observation** (6.5): the follower, bound to the person's session (X11), the progress snapshot, `state` v2 with its revision, the running card swapped in as the server rendered it (GD9) with steps, phases, the provider hop (when an event names the provider call), kept so far, "you can close this page"; the observation line (following, reconnecting, unavailable); a reconciling run shown as the estate reports it; "Check now" as a read | Screens 3, 4 and 10; with the stream down, today's behavior; after a sign-out, no follower of that person is left | P0.2(a)(b) | Not started |
| J3 | **Outcomes** (6.4): the generic outcome beside OV3's output (variant, declared meaning, fields), the result tile, what exists and what is missing, the route steps with times, "within its deadline" only when a deadline is declared, one view fixture per outcome variant | Screens 5, 9 (upper card) and 11 | P0.2(i); the route's outcome contract (unit 7, U11) for the review itself | Not started |
| J4 | **The review panel** (6.7): the routes, Basis and Timing from the evidence snapshot, the Page tab and Download gated on U8 (state `not-published` meanwhile), the sidebar fold, Esc, the phone sheet, the palette entries | Screens 6, 7 and 8; the Page tab shows bytes only once U8 answers | J3; U8 and GD12 for the bytes | Not started |
| J5 | **On return** (screen 13): the as-delivered banner from the store, the recorded feedback, the newer-revision note from a current declaration read compared with the stored basis, "Prepare a new review" pre-filling the composer | Screen 13 | J3, A3 | Not started |
| J6 | **Retry with the same key** (GD13) | An `uncertain` turn offers one explicit retry carrying its key; the fake answers the same run | P0.2(h) | Not started |

### 8.3 A: declared actions and feedback

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| A1 | **The actions engine** (6.8): the closed set, action turns, both approval modes, admission with the person's bearer, bounded results, logs without content | Observed against the fake's actions; W1 and W2, as section 5.1 restates them, hold for actions | P0 | Not started |
| A2 | **The next action after a failure:** "Render the page from the kept review" proposed when the outcome names it, with the kept digest and the profile; "the review is not generated again" | Screen 9, lower card | A1; the route's outcome naming its next action (unit 7, U11) | Blocked: U11 |
| A3 | **Feedback** (GD5): the three questions under a delivered result, Send as the approval, recorded as the person against the run and the page digest, shown on return | Screens 12 and 13 | A1; `record-review-feedback` and its input contract (unit 8, U11), when the `feedback` action enters the policy (6.8) | Blocked: U11 |
| A4 | **The governed change** (6.10): the `approve-plan` action from an OV3 turn naming a candidate, the diff from declaration reads, the closure chain, unchanged builds | Screens 17 and 18 | A1; P0.2(i) and (d); U14 for the other builds | Not started |

### 8.4 M: the machinery

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| M1 | **The network's tabs and Providers** (6.9): the tabs, the declared providers resolved through their captured inspections (GD10) and the catalog, the "Read from the registry" post, each section rendering what the stored inspection carries, verifications from retained outputs, "not readable here" otherwise | Screen 14, exercised with an existing provider (`sfx-vault-file-host`) before the renderer's rows exist | P0.2(e); the renderer's registry rows (unit 4) for the renderer itself | Not started |
| M2 | **Service levels** (GD10): `policy/access` v3 with `operations`, the `evaluate` action, the stored evaluation, the page | Screen 15 | A1; `evaluate-review-service-levels` and its output contract (unit 9, U11), when the `evaluate` action enters the policy (6.8) | Blocked: U11 |

### 8.5 R: the program

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| R1 | **Programs** (6.10): the data contract and the GCP integration program written from the fifth revision; the project's Demonstrations tab; starting a unit from the board; unit and demonstration states; the five questions | Screen 16 as today's real state: nothing started | P0.3 | Not started |
| R2 | **After the MVP:** the tab from the program data | Screen 19 | R1 | Not started |
| R3 | **The GCP integration project** in `workbench-projects.json` (indigo, program `gcp-integration`, roles `operations`) | The owner's sidebar lists it; the pilot's does not, and its routes answer the pilot 404 | R1, GD15 | Not started |

### 8.6 L: later

| ID | Item | Trigger |
|---|---|---|
| L1 | A website SSE endpoint for the state answer | Demonstration 1 shows the third objective (5 s) is not met by polling |
| L2 | Managing services, providers and programs in the app | The owner asks; until then they are data edits, as projects are |
| L3 | The pilot user's own account surface | Customer accounts (API plan Phase 3). Until then the pilot user is a SideFX identity with an entry in `src/policy/access.json` (role `workbench`), added by the owner: enrollment is administrator-assisted |
| L4 | Continuing OV3's own conversation from a follow-up | An input contract that accepts OV3's conversation id (workbench plan, known gaps) |

### 8.7 What the workbench shows before each estate unit lands

| sfx-platform unit (Demonstration 1) | Website items that need it | Shown before it lands |
|---|---|---|
| 4. The renderer enters the registry | M1 (the renderer's card), J4 (the renderer's basis row) | Providers lists the declared providers that exist; a basis names the renderer only when the outcome does |
| 6. The page capability's second renderer | J2 (the provider hop), J4 (Timing's attempt) | The hop and the attempt appear only when events name a provider call |
| 7. The route and its outcome contract | J1 (the pilot's service), J3, A2 | The services list shows the services declared today (or none, "not declared"); outcomes render generically from whatever the run answered |
| 8. `record-review-feedback` | A3 | No feedback section; nothing stubbed (X8) |
| 9. `evaluate-review-service-levels` | M2 | The Service levels tab says no evaluation capability is declared |
| 11. The pilot user's journey | Acceptance of J1–J5 | The journey runs for any objective, with any declared capability as the service |

### 8.8 Order of building

P0, then J1, J2 and J3 together (they serve every objective today: steps while underway, honest outcomes), then R1–R3 (the owner runs the plan's units from the board at once), then M1 and A1, then J4's Basis and Timing. J4's Page tab, A2, A3, M2 and A4 follow their dependencies as each lands. J5 and J6 fit where they fall.

## 9. Checks

The testing policy holds: contracts are the authority, and a new check needs the owner's approval before it is written.

**The contract suite** covers the new boundaries through the crawl helpers against the fake API: every page context against `page-context` v9; every post against its input contract; every redirect's query; every stored conversation, evaluation and inspection; every state answer; every run, stream, events, graph, declaration and inspection call; every log line. The crawl asserts, as it does today for W1, W2, W6 and W7: no GET, poll, stream, declaration read or capture admits a run on the fake, which counts admissions (X2); a viewer without `operations` answers 403 on service levels, and is neither shown nor served the program's project (404, X7); every bound of `policy/workbench` v2 holds (X4). X3 is G14's, below, so it is not asserted here as well: every check runs once. `workbench-views.js` renders every new view in every state its contract allows, including every outcome variant (screen 11).

**Guard extensions, approved by the owner on 2026-11-12** (registered in [testing.md](testing.md)):

| Guard | Extension |
|---|---|
| G2 | On the review page alone, the helper accepts a same-origin `<iframe sandbox>` whose source is the review page route, as that page's class grants; the delivered-document class is checked against its own CSP (GD12) |
| G3 | The service-objective, feedback, action, retry, evaluate and read-provider posts refuse a cross-origin post, a cross-site Referer, a post with neither Origin nor Referer, a tokenless post, a forged token and a token rendered for another viewer; nothing is stored or changed, no run is admitted, and nothing reaches the API |
| G7 | A feedback answer and a page's bytes never reach a log or a URL (X9) |
| G11 | The bearer reaches the stream, events, graph, declaration and inspection calls only in `Authorization`, and appears in no response, state answer or log. After a sign-out no further call carries it: a running turn's follower has stopped (X11) |
| G12 | With the fake API unreachable, slow, answering contract violations or a non-JSON 502, and with a stream that never answers: every registered page returns 200, readiness is unchanged, a conversation renders from the store, and the review panel renders its stored evidence |
| G13 | Unchanged: no public page changes (W8) |

**New guard, approved by the owner on 2026-11-12:** **G14, verified bytes.** The review page route never serves bytes whose SHA-256 differs from the digest the retained outcome named, whatever the API answers (the fake answers wrong bytes, a different length, and bytes with a matching digest). Silent (a wrong page would look like a page) and severe (a false "delivery verified"). X3 is checked once (testing rule 6): if the owner does not approve G14, the check moves into the crawl, where W1 and W2 are asserted today; it is never in both.

## 10. Delivery

**Parallel work**, by the method that built the CMS and the workbench. One session builds the foundation (P0.3–P0.5) and commits it. Then three forks in worktrees from that commit, each with its own files and a test hook file already wired in:

| Agent | Owns | Must not touch |
|---|---|---|
| A, **engine** | `src/sfx-api/{stream,events}.js`, the new estate reads, `src/server/workbench/{observe,declarations,review,actions,service}.js`, `test/helpers/sfx-api-fake.js` (run plans), `test/helpers/workbench-admin.js` | Views, styles, copy, programs |
| B, **journey UI** | `src/views/workbench/{services,scope,route,review,basis,timing,actions,turns}.js`, `src/views/pages/workbench-review.js`, `public/css/workbench.css` (the lifted `journey.css`), `public/js/workbench.js`, `contracts/ui/workbench-hooks.json`, `src/content/workbench.json`, `test/helpers/workbench-views.js` | The engine, the network and program views |
| C, **machinery and program** | `src/views/workbench/{providers,service-levels,program,after}.js`, `src/views/pages/workbench-network-*.js`, `workbench-project*.js`, `src/server/workbench/programs.js`, `src/content/workbench-{services,programs,projects}.json`, `src/policy/access.json`, docs | The engine, the journey views |

Each agent: `git merge --ff-only <foundation sha>` first (worktrees come from `origin/main`); a `node_modules` junction; manifest and boundary entries appended at array ends; every gate run (`node scripts/contracts/generate.mjs --check`, `node node_modules/typescript/bin/tsc -p .`, `node scripts/contracts/compat.mjs`, `node --test`); guard changes reported for approval, never written unapproved. Merge one branch at a time, A then B then C, resolving `manifest.json`, `boundaries.json` and `page-context.schema.json` structurally against the foundation commit and running the generator twice instead of merging generated files; unlink each worktree's junction before removing it.

**The interfaces between agents are contracts:** views render `ctx.data` exactly as `workbench/view` v2 defines it; every form posts the fields its input contract names, by the form conventions of the workbench plan (section 9 there), which the foundation's `stub.js` renders in full; the state endpoint answers `workbench/state` v2.

**Documentation in the same commits:** [workbench.md](workbench.md) as built (the new routes, the turn's life with actions, the follower and where the bearer lives (X11), the review panel, the tabs, the program), [workbench-plan.md](workbench-plan.md) (W1 and W2 as section 5.1 restates them), [architecture.md](architecture.md) (section 3 classification rows for the follower, the actions and the two response classes; the section 7.2 catalog rows, with every statement section 5.1 changes reworded where it stands: HTTP policy, workbench policy, SideFX API (runs) and (estate); section 8 layout; the counts in section 9), [testing.md](testing.md) (the register), and this plan's statuses.

**Release.** Push to `main` only when the owner says so; every push deploys. Watch the run and verify production (`/healthz` build, `/healthz/ready` store). No `[skip ci]` on the tip commit of a push that carries code. **The first production run after J2 is the check of the event shapes**, as the first OV3 run is the check of the run shapes: an answer outside its contract shows as unavailable, never partly used (H4).

**The owner's inputs for this plan:** the decisions (P0.1); a session for P0.2; the pilot user's principal id for the access policy; the GCP program's unit request texts confirmed (R1 writes them from the plan); and, for the Page tab, the outcome of U8.

## 11. Upstream requests

Owned outside this repository, numbered after the API plan's U1–U7. The website never works around them (H1).

| ID | Request | Owner | Needed by |
|---|---|---|---|
| U8 | A published, run-scoped read of a delivered page's bytes under the caller's session, with its digest: `GET /sfx/v1/runs/{runId}/delivery` answering bytes, or the content delivery host's read-document operation promoted to `main` and reachable with the session | sfx-api | GD3, J4 |
| U9 | The signed-in run stream verified over HTTP (sign in, admit, stream, reconnect with `after`, read back), and the kinds and payloads of the events a nested capability execution produces, documented | sfx-api | J2 |
| U10 | A published read of the offered services (routes with their promise, input contract and inquiry examples) and of the providers (registry rows with connection, release, envelope and scenario verdicts) | sfx-platform, the estate | GD11; replaces the website's declared lists |
| U11 | The route's outcome contract with a machine-readable `status`, its digests, its basis and its next action; the feedback capability's input contract; the evaluation's output contract; and OV3's output carrying the final capability's structured outcome, or the trace carrying it | sfx-platform (Demonstration 1, units 7–9) | GD2, J3, A2, A3, M2 |
| U12 | Confirmation that events are retained for runs the declared API admits (the 2026-10-31 note said empty) | sfx-api | P0.2(b) |
| U13 | The plan's decision ledger names the workbench (sfx-website) its primary surface, and the product contract names sfx-website a consumer (extends U6) | sfx-platform owner | GD1 |
| U14 | Published build identities of the API host and the runtime kernel, and the primitive inventory's revision | sfx-api, sfx-platform | A4 |
| U15 | The idempotency key honored by the live admission, stated as proven in its feature | sfx-api | GD13, J6 |

## 12. Keeping this plan current

- Update an item's status in the same commit as its work, with the evidence: a commit, a run id, a record.
- Record each decision in section 13 with its date and source, and change the affected rows.
- A fact in section 3 that P0.2 or a later change disproves is corrected in place, with the date.
- Dated records of P0.2 and of each first production run go in `docs/records/` (no token, no objective text).
- Register every new check in [testing.md](testing.md) before it is written.
- When a sfx-platform unit lands, re-check its contract against the website's mirror of it, unblock the item, and note the unit's run id.
- Keep section 2's table truthful: when a screen is built, say what it shows and what it still cannot.

## 13. Decision log

| Date | Decision | Source |
|---|---|---|
| 2026-11-12 | Plan created from the design (draft 1, `6ddb112`), sfx-platform's fifth revision and realization, sfx-api's README and feature statuses, and this repository's workbench. The workbench is treated as the plan's consumer under invariants F and G, mapped to X1–X9 | The owner's request for an implementation plan |
| 2026-11-12 | **The design's eight decisions are carried as GD1–GD8, open**, with their recommendations assumed; **GD9–GD15 raised** by this plan (the browser polls while the server follows the stream; service levels are captures; declared lists; the page route's response class; a same-key retry; no run to read; who sees a program) | This plan |
| 2026-11-12 | **Findings that change the design's assumptions:** the run stream has been served since 2026-10-31 (the design said 501); `…/delivery` is 501 (U8); the live admission honors the idempotency key by the README (P0.2 verifies, GD13); OV3's input is `{objective}` only; where a route's structured outcome reaches the consumer through OV3 is unknown (P0.2(i), U11, GD2's contingency) | Section 3 |
| 2026-11-12 | **Nothing is built until P0.2.** The event, declaration and inspection shapes are recorded with the owner's session before the contracts that depend on them are fixed, as I0.1 did for the catalog | H4; the API plan's method |
| 2026-11-12 | **The owner's answers (P0.1).** Every recommendation of GD1–GD15 is accepted as section 4 states it; for GD12 the owner chose the sandboxed frame (the delivered-document class and the review page that frames it). P0.2 waits for the owner's session, and the build goes ahead from sfx-api's sources: an answer outside its contract shows as unavailable, never partly used (H4), and the first production runs are the check. The guard extensions of section 9 and G14 are approved | The owner, in this session: "spin up multiple agents and let's get this implementation done", and the four answers to the decision questions |
| 2026-11-12 | **Reviewed against architecture.md and corrected (draft 2).** Stated: the dependency direction (6.2: `stream.js` takes its policy injected, and X2 holds by injection); the invariants this plan changes (section 5.1, replacing "keeps every one of them unchanged"); X10, stored conversations stay readable; X11, the bearer never outlives its session. Recommendations changed: GD9 (the state answer stays free of content, and the script swaps in the server-rendered card); GD10 (provider inspections are captures with provenance, not a per-process cache); GD11 (a service's input rule is a generated dispatch); GD12 (completed: `frame-ancestors 'self'` and `SAMEORIGIN` on the delivered document, framing granted to the review page alone, the site-wide CSP untouched); GD15 (role names from the access contract; the rule gates the routes and the move post); GD2's contingency (the admitted capability comes from the policy). Also: an action is pinned only once its capability is declared; the events read has a decoded-bytes bound; X3 is checked once. GD1–GD15 all remain open | The owner's request to review the plan against the architecture and make the corrections |
