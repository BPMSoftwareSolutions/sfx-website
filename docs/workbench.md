# The agentic workbench

People state an **objective**, or start from a **declared service**: a capability the SideFX estate declares, with its promise. Once they approve it, **OV3**, the SideFX estate's objective entry, pursues it with their own SideFX session, and the workbench shows what happened: the run as the website follows it, its turns, its outcome and the evidence behind it, as the estate answered them. The answer itself is drawn through the **outcome view** published for its contract, or generically, or as Markdown, with the exact data one tab away. Conversations are kept, renamed, pinned, archived, deleted and moved into projects, in an interface shaped like a chat assistant. A project may carry a program, run from its board, and the network page shows the providers the estate declares and, for those who manage them, the outcome views. The **Capability Composer** composes declared capabilities on a canvas, as a candidate the estate would judge and never an engine ([The Capability Composer](#the-capability-composer)).

- The public front door is `/workbench`: the same page for every visitor.
- The workbench itself is `/admin/workbench`, for people whose access includes the `workbench` role. Signing in lands there.

Plan, decisions and invariants: [workbench-plan.md](workbench-plan.md) (WD1–WD6, W1–W9); for the declared services, the followed run, the review, the machinery and the program, [gcp-integration-plan.md](gcp-integration-plan.md) (GD1–GD15, X1–X11; its section 8 tracks each item); for how an answer is drawn, [outcome-views-plan.md](outcome-views-plan.md) (W10, V1–V9, VD1–VD9); and for the Capability Composer, [capability-composer-plan.md](capability-composer-plan.md) (CC1–CC16, CD1–CD18). Designs: [designs/agentic-workbench/](../designs/agentic-workbench/index.html), [designs/gcp-integration/](../designs/gcp-integration/index.html), [designs/outcome-views/](../designs/outcome-views/index.html) and [designs/capability-composer/](../designs/capability-composer/index.html). Sign-in: [identity.md](identity.md). Architecture rules: [README](../README.md#architecture-rules) and [architecture.md](architecture.md).

The GCP integration's part of this document was built on 2026-11-12 on the `gcp-integration` branch (merged at `5e6710e`, last change `3adb069`), and merged on 2026-11-12 with the outcome views (stages 1–3, main at `1730fda`). Until that merge reaches main, production runs the outcome views without the GCP integration.

## Rings

| Ring | What | Where |
|---|---|---|
| 0 Invariants | The API calls: admit once, never retried; read a run and its output; follow a run's event stream (bounded, each frame validated); read its retained events (each chunk's digest checked, decoded within a bound), its graph and a delivered page; read a declaration and a provider's inspection; each answer validated by its contract. The conversation store, keyed by the signed-in person's principal. The service: the turn lifecycle, conditional writes, limits, run-read and catalog caches, the outcome and evidence kept once. The follower: one per running run, bound to the person's session. The declared services and the inspection captures. The review: evidence at a run's end, verified page bytes. Declared actions (none declared yet). A program's derived states. Classifying an answer, resolving it against its view by pointers, and the views' lifecycle (conditional writes, immutable revisions). Every route and its post pipeline, the review's two response classes, and the paths. The Capability Composer: the composition store and service (candidate apart from layout, conditional writes, kept revisions, undo and redo), each region's server module, and the pure candidate (canonical form, digest, each edit, integrity) and canvas geometry | `src/sfx-api/{runs,stream,events,estate}.js`, `src/server/workbench/{store,service,observe,declarations,review,actions,programs,machinery,outcomes,views,views-admin,view,admin}.js`, `src/server/workbench/{compositions,compose-store,compose-admin,compose-documents,compose-edits,compose-canvas,compose-simulate,compose-ask}.js`, `src/lib/{outcome,outcome-view,outcome-display,markdown}.js`, `src/lib/{composition,canvas-layout}.js`, `src/lib/security.js`, `src/lib/workbench-paths.js`, `src/app.js` |
| 1 Contracts | The stored conversation, provider inspection and outcome views (`workbench/view-record`, `workbench/view-revision`), the journey's shared definitions (`workbench/journey`, beside `workbench/defs` v2), the view data (`workbench/view` v4, with `workbench/views-page` v3 and the display model `workbench/outcome-model`), a view's declaration (`workbench/outcome-view`, composed of `workbench/primitives/*`), the state answer and every post (`workbench/*`); the policy (`policy/workbench` v4); the API calls (`external/sfx-api/*`, `policy/sfx-api` v4); the response classes (`policy/http` v2, `observed/response-headers` v4); the redirect query (`query/workbench` v4); the copy, projects, services and programs (`content/workbench*`); the page data (`page-context` v11); the client hooks (`ui/hooks` v4). The Capability Composer's: `workbench/compose-defs`, `workbench/composition`, `workbench/composition-revision`, `workbench/input/compose-*`, the view data `workbench/compose-view` with one part per region (`workbench/compose/*`), `content/workbench-compose`, `contracts/ui/workbench-compose-hooks.json` | `contracts/` |
| 2 Variability | The views, the primitive renderers, the stylesheets, the client scripts, the copy, the declared projects, services, providers and programs, and the outcome views themselves (stored content, edited on the Views tab) | `src/views/pages/workbench*.js`, `src/views/workbench/` (`outcome/` the primitives, `compose/` the composer's regions), `public/css/workbench*.css`, `public/js/workbench*.js`, `src/content/workbench*.json` |

## Who can use it

| Viewer | What they get |
|---|---|
| A SideFX identity whose access (`src/policy/access.json`) includes `workbench` | Their own conversations and runs: everything but what needs `operations` or `views`. Sign-in lands on the workbench |
| One whose access also includes `operations` | The network's Service levels tab, and the projects that declare the role: today the GCP integration project and its program |
| One whose access also includes `views` (granted only with `workbench`) | The network's Views tab: manages shared outcome views and previews them with their own retained outcomes |
| A SideFX identity without the `workbench` role | 403, like any admin surface their roles don't include |
| Break-glass | The workbench opens with every role, but nothing can run or be read from the API: it has no SideFX session to act as (W3). Runs, the declared services and the Providers tab say a SideFX sign-in is needed |
| Anyone, with SideFX sign-in off | No runs and no reads: the workbench says the network is disabled |
| No session | 303 to sign-in, and back afterwards |

## The front door

`/workbench` is a normal page of the site: the OV3 emblem, "What's the objective?", a composer, four starter objectives, the OV3 entry's name, and how it works. It never reads the session and never calls the API (W8, H6), so it is the same for everyone.

Its composer is a GET form to `/admin/workbench` whose field has no name, so an objective never reaches a URL or an access log. The script (`public/js/workbench-door.js`) keeps the text in the visitor's own `sessionStorage` (key `sfx-wb-draft`) before the form opens the workbench, through sign-in when needed. The workbench's script puts it back in the composer and removes the key; nothing is sent until the person sends it. Without scripts, sending opens the workbench and the objective is typed again there.

## A turn's life

```
ready ──approve──▶ admitting ──answer {runId}──▶ running ──run completed──▶ completed
  │                    │                             └──run failed────────▶ failed
  ├─cancel─▶ cancelled ├──refusal (4xx)─────────▶ refused
  └─newer objective─▶ superseded └──timeout / network / 5xx─▶ uncertain
```

1. **Propose.** An objective starts a conversation, or adds a follow-up to one. Started from a declared service, the objective is composed on the server from the service's template and its one declared input, and the turn records the service as its provenance: the capability and namespace, the catalog's definition digest when it was read, and the input. Its turn is `ready`: nothing runs. A follow-up supersedes a turn still waiting for approval.
2. **Approve.** The approval card shows exactly what will run; started from a service, it also shows the service's scope as declared. Approving writes `admitting` with a conditional write, then makes the one admission: `POST /sfx/v1/runs` with the person's bearer and the idempotency key minted with the turn (W1–W3). What is admitted is OV3, with the objective verbatim, whether it came from a service or not. A second approval of the same turn loses the conditional write and admits nothing. The approve post is the only post that admits a run.
3. **The answer decides the phase.**
   - A run id: `running`.
   - A 4xx refusal: `refused`, with its status and code. A failed dispatch answers the generic code `CELL_EXECUTION_FAILED` with its reason in a message; a message shaped like a code (`IDEMPOTENCY_KEY_CONFLICT`) is recorded as the code.
   - No answer, a 5xx, or an answer outside its contract: `uncertain`. The run may exist, so the workbench never claims either way, and never retries; the person decides whether to run again.
   - A 401 (their API session ended) or a body its contract refuses (nothing sent): back to `ready`.
   - Still `admitting` after `admittingMaxSeconds` (the server restarted during the call): `uncertain`, reason `timeout`. An answer that arrives later is still taken.
4. **Running.** The open conversation polls its state answer (`/admin/workbench/c/{id}/state`) every `pollSeconds`. The server reads the run at most once per `stateCacheSeconds`, with one read in flight per run, however many pages poll it. A read that fails shows as unavailable; the turn stays `running`. Meanwhile the website follows the run's events, and the running card shows the steps and what the run kept so far ([Following a run](#following-a-run)).
5. **Finished.** When the run ends, its output is read once, and a bounded snapshot is kept with the run id, the SHA-256 of the answer's bytes and when it was read (W5): OV3's disposition, fulfillment, reply and turns. A reply longer than the keep limit is cut, and the cut is recorded (`replyOmitted`). Beside it the turn keeps the run's declared outcome, its evidence (one read each of the run's retained events and graph) and the follower's last progress snapshot, all written once, on a turn that is still `running` (X6). Past turns render from the store and never call the API; the answer is drawn through the view published now ([Outcome views](#outcome-views)).

`cancel` and `restore` apply to a turn waiting for approval. A conversation is busy while a turn is `admitting` or `running`.

**Declared actions.** A declared action is one run of a declared capability, proposed as a turn of its own and approved like an objective ([gcp-integration-plan.md](gcp-integration-plan.md) 6.8). Its post contract (`workbench/input/action`), its place in a stored turn and its approval card exist, but no action is declared: `policy/workbench` `actions` stays empty until the actions' input contracts are read from the estate (P0.2(j)). So no action turn is proposed, and the action post admits nothing (it answers `conflict`).

## Following a run

The browser never talks to the API (H2). The website follows a running turn's events on the server, and the page keeps polling its state answer (GD9).

- **The follower.** The first page view or state poll of a running turn starts one follower for its run, in this process. It opens `GET /sfx/v1/runs/{runId}/events/stream` with the person's bearer and reads it as server-sent events, each frame validated before it is read. It reduces the events to a bounded progress snapshot and writes it to the turn at most every `observe.progressWriteSeconds`, and at the end. A dropped stream is reopened after the last cursor read, with the pauses `observe.reconnectDelaysMs` gives, for `observe.retrySeconds` after the last frame. Following is a read: the follower has no admission path (X2).
- **It stops** at the stream's end, after `observe.maxSeconds`, when nobody has polled for `observe.idleStopSeconds`, and when the person's session ends ([Logs and privacy](#logs-and-privacy)). After an idle stop, or `observe.retrySeconds` after the stream became unavailable, the next poll under a live session starts a new one; it reads the stream from its start and writes nothing until it has passed what the stored snapshot had seen. At most `observe.maxFollowers` run per process. Past that, or while the stream is unavailable, the run-state read goes on as before, so nothing is lost.
- **The snapshot** is generic: no capability is named in code (X1). Every event counts. A nested capability call opens a step, labeled with its declared name when the person's reads found one, else its id; its return closes it, done or failed. The run's exit ends a step still running as failed (when a failure testimony named it) or unknown. A SHA-256 digest an event names becomes a "kept so far" row, labeled by the event's kind. When the events name no step, the card shows how many were seen and the last one's kind and time. No event carries a message, so none is shown. Nothing is inferred from time: no percentage, no estimate (WD3).
- **The observation state** is `following`, `reconnecting`, `unavailable` or `ended`. The state answer carries each running turn's observation state and progress revision, and no label, message or other word. When either changes, the script fetches the conversation page and swaps in that turn's running card as the server rendered it, so the card has one renderer. "Check now" is a GET of the page (with the script, an immediate poll): a read that runs nothing.

## Declared services

`src/content/workbench-services.json` names the services the workbench offers: each one's capability and namespace, the one input the composer collects with its bound, and an objective template. Every word shown about a service is read from the estate (X1), with the person's own bearer, and cached per person for `declarationCacheSeconds`; a read that failed is not cached.

- **The home** lists each service resolved against the person's circuit catalog and the capability's details: its declared name, promise, user story, scenario count and revision. A service whose capability the catalog doesn't list is "not declared" and can't be started. One whose declaration couldn't be read shows only what the services list declares (X8).
- **Choosing one** (`?service=<id>`, also from the composer's `+` menu) puts its chip and its one declared input in the composer, which posts intent `service`. The input's bound is a schema constraint (the generated dispatch `workbench-service-inputs`); an input outside it is the composer's error. The server composes the objective from the template, and the person approves exactly that text.
- **The scope**, on the approval card, is read from the declaration: the name and promise, the input as given and the input contracts the capability declares, its outcome variants with their declared meanings, and a deadline only when a declared objective states one (none does yet). Reading it runs nothing.
- **After the run**, the outcome variant's declared meaning shows beside the outcome, and the latest turn offers "Start again from this service".

The list names two services: the executive financial review (`prepare-executive-financial-review`, which the estate declares only once the GCP integration program's unit 7 lands, so it shows "not declared") and the executive financial report (`generate-executive-financial-report`).

## Outcomes and the review

- **The outcome.** Beside OV3's output, a finished turn keeps the run's declared outcome as answered: the final capability's outcome document when OV3's output carries it (`invocationResult.result`), else OV3's own; its contract, its status (the outcome variant), and the codes, digests, sizes and revisions at its top level and one level down, at most `evidence.fieldsMax`. No code names a variant (GD4). The view data carries it as `declaredOutcome`, apart from `outcome`, the answer as drawn ([Outcome views](#outcome-views)).
- **The evidence** is read once, at the run's end (W5): the run's retained events, each chunk's SHA-256 checked and decompressed within `readRunEvents.maxDecodedBytes` (any failure makes the whole read unavailable), and its graph, which is null for every run the declared API executes (an answer, not a failure). A read that fails is kept as unavailable and never retried (X5). What is kept is bounded by `policy/workbench` `evidence`: the basis rows (the request, the graph captures the events name, the outcome's contract and fields), the timing (the total from admission to the run's end, and each nested capability's execution in seconds after admission) and the provider attempts the events name.
- **The result tile** under the outcome opens the review, and its Basis and Timing when the evidence holds something for them.
- **The review panel**, `/admin/workbench/c/{id}/review?tab=&turn=`, sits beside the conversation with three tabs: Page, Basis and Timing. The tabs are an ARIA tablist of plain links. The script opens a tab in place, moves between tabs with the arrow keys, Home and End, and closes the panel on Esc. On a desktop the sidebar folds while it is open; on a phone the panel is a full-screen sheet. The command palette offers "Open the latest review". Opening the panel runs nothing.
- **The Page tab** shows the delivered page only verified (X3): in a frame sandboxed with no allowances, whose source is `…/review/page`. That route serves the bytes only when their SHA-256 equals a digest the retained outcome named; they are kept in memory under the owner and the run for `review.pageCacheSeconds` and never stored, and Download gives the same bytes. No published read of a delivered page exists (U8), so the shipped policy declares none: the tab says the page isn't published to this consumer yet, shows the digest the outcome named, and reads nothing. Its other states are unverified (what was expected and what was read), unavailable, and none (the outcome names no page). The verification is built and guarded (G14) against the fake API's page read.
- **On return**, the latest completed run with an outcome or evidence shows "As delivered" and when it ended. It renders from the store, so nothing in it can have changed.

**Two response classes** (`policy/http` v2, every value `const`; GD12). The review page carries the site's Content-Security-Policy with `frame-src 'self'`, nothing else changed. The delivered document carries its own: `sandbox` with no allowances, `default-src 'none'`, inline styles and `data:` images only, `frame-ancestors 'self'`, no base and no form target, `X-Frame-Options: SAMEORIGIN`, `Cache-Control: private, no-store`, `nosniff`, and inline or as an attachment. Every other response, every public one included, keeps the site-wide set.

## The network: providers, service levels and views

The network page has up to four tabs, in one tab bar.

- **Overview:** the OV3 entry, the circuit catalog (read with the person's bearer, cached per person for `catalogCacheSeconds`), the client's last outcome and recent runs.
- **Providers:** each provider `workbench-services.json` declares (today `sfx-vault-file-host`), from its latest stored inspection, with whose read it is, when, and the answer's digest ("you" when the read was the viewer's own); "not read yet" before the first. "Read from the registry" is a post: one inspection read with the viewer's own bearer and the read's own timeout (60 s), stored bounded. Only the result sets `policy/workbench` `inspection.resultSets` allows are kept (raw SQL and model prompts never are), and each renders generically as rows of what the registry answered. Viewing the tab reads nothing. The scenario verdicts, the first experiment and the access checks say that no retained verification is readable here.
- **Service levels**, for the `operations` role only (403 otherwise): no evaluation capability is declared yet (the program's unit 9), so the tab says so and shows nothing else.
- **Views**, for the `views` role only (403 otherwise): every outcome view and every contract seen in the editor's own runs without one ([Outcome views](#outcome-views)).

## Programs

A project may declare a `program` (`src/content/workbench-programs.json`), whose board its page shows, and the `roles` that see it. A project that declares roles is listed, reachable and a move's target only for a viewer who holds one of them; anyone else gets the 404 an undeclared project gets (GD15). The GCP integration project declares the `operations` role and the GCP integration program, written from the program's [implementation plan](gcp-integration/implementation-plan.md), fifth revision, which this repository maintains with the rest of the program's plan set in [gcp-integration/](gcp-integration/README.md). The program's units are carried out through the estate's governed paths: capability authoring and owner-approved flights, through the SideFX API and the installed `sfx-api` CLI.

- **The board:** what done means; the five questions, each answered once the demonstration the plan names for it is done ("No answer yet" otherwise); the three demonstrations with their depths, their first evidence and their units; the owner inputs with their states; and a composer that starts a unit (the one `?unit=` names, else the next one nobody has started), pre-filled with the unit's request. A conversation started from the board records its unit.
- **States are derived, never typed** (GD7). A unit's state is the latest turn phase of the viewer's newest conversation started for it, archived ones included. A demonstration is done when every unit the workbench starts for it completed, and in progress once one has started. A unit the owner does outside the workbench is marked as the owner's and has no composer. It may carry retained evidence (a run of the estate by id, or a dated record by repository, revision and path, each with its outcome and SHA-256), which decides no state. Unit 2 of Demonstration 1 shows the receipts of the GCP environment's Phase 0 since 2026-11-12: estate runs, and records in this repository's docs/gcp-integration/records/.
- **After the MVP**, `/admin/workbench/p/{project}/after`: the stages, the two tracks, the eight provider verticals and what stays fixed, each with the document it comes from.
- Viewing the board runs nothing and reads nothing from the API.

## The Capability Composer

People compose declared capabilities on a canvas: they place capabilities from their own catalog, connect what one produces to what another takes, see what the estate answers about it, play it three ways, ask OV3 about it and review it before admission. The canvas is a projection of a candidate the estate would judge, never an engine: nothing on it runs (CC1, CC7). Plan and invariants: [capability-composer-plan.md](capability-composer-plan.md); design: [designs/capability-composer/](../designs/capability-composer/index.html).

- **Compositions** are stored content: collection `compositions` (contract `workbench/composition` v1, key `p<principal>.<composition id>`; another person's and an unknown one both answer 404, CC12) and their kept candidate revisions, `composition-revisions` (`workbench/composition-revision` v1, written once). A composition keeps its **candidate** (cards and bindings, with a revision and the SHA-256 of its canonical form) apart from its **layout** (positions on the grid and expanded cards, with a revision of its own): no layout edit changes the candidate or its digest (CC2). Every change is a conditional write, and every edit of meaning carries `at`, the candidate revision its form showed: a form rendered for an earlier one changes nothing and answers `conflict`. Undo, redo and restore write a new revision from a kept one; the newest `compose.revisionsKept` are kept.
- **A card** is a declared capability pinned at the definition digest the person's own catalog answered, with its name, revision, contracts, scenario count and outcome variants from their details read, never from the post (CC3). Which contract roles are a card's inputs and products is `policy/workbench` `compose.roles` (INPUT, OUTCOME); any other role is a declared contract, not a port. A capability the catalog doesn't list can't be placed (`not-in-catalog`), nor one whose row names no digest (`not-pinnable`).
- **A binding** is a claim: one product offered to one input of another card. The website never judges it (CC4). No check of a candidate is published to this consumer (U31), so every binding says so; a kept check, when one exists, is drawn as checked (holds or does not) or as stale when it was made for another digest. **Drift** compares each card's pinned digest with the catalog now: current, a newer revision (Take it: re-pin; bindings the new declaration no longer allows are removed and the notice says so), no longer declared, unreadable. No read removes a card.
- **The page** (`/admin/workbench/compose/{id}`): the catalog panel (a plain search over declared names, ids and promises; sections are the namespaces as answered; Add), the canvas (server-rendered SVG: each card with its inputs and products, each connector with its binding's fact; the Capabilities and Contracts viewpoints, the other three not published; a card's capability circuit from the scenario read; the circuit domain not published), the outline form (the same composition as a list, with a form for every edit: for phones, no script and screen readers), and on the right the inspector (a card, a binding, the findings, the trail) while something is selected, else the OV3 panel. The status strip shows draft or derived, the candidate's revision and digest, the layout's revision and the last check as kept. On a phone the outline is the view and `?panel=` names the sheet.
- **Simulate** (`…/simulate`): three simulations, three controls, three banners (CC7): the walkthrough (not published, U32), the fixture test (not declared, U33 and A1), and the evidence replay of one of the viewer's own finished turns, from what it kept: a kept step lights the cards whose capability it names, and the steps with no card here are listed; no graph is kept for any run (U36). Every page here is a GET and admits nothing.
- **Review** (`…/review`): the candidate at its digest, each capability at its exact revision and each binding with its fact; unchecked bindings block admission, and proposing for admission is not declared (U35). **Assemblies** (`/compose/assemblies/{id}`, and the compositions page's second list): not published (U30).
- **Asking OV3**: the instruction becomes an objective composed on the server from the copy's template, the instruction and the candidate's canonical form (whole, never the layout), proposed as a turn of the composition's own conversation, waiting for approval like any objective (W1); the approval returns to the composition. A candidate past `limits.objectiveMaxChars` is not sent (`too-large`), and the panel always shows how much room is left. Every answer is an answer: no proposal contract is declared yet (U34). "Why", asked from a binding, is drawn as OV3's explanation, apart from the estate's finding (CC9).
- **The script** (`public/js/workbench-compose.js`, hooks `contracts/ui/workbench-compose-hooks.json`) only enhances: drag, connect, pan and zoom, the keyboard, swapping in what the server rendered after an edit. Everything works without it.
- **Bounds** (`policy/workbench` `compose`): 50 compositions per person; 40 cards and 80 bindings per candidate; 100 revisions kept and 50 undo steps; titles of 80 characters and searches of 80; 50 catalog rows shown; instructions of 2,000 characters; a grid of 120 × 80 units of 24 px, a card 10 × 8 units; 12 circuit items shown; 20 runs listed to replay.
- **Logs** name composition, card and binding ids and dispositions only: `observed/log-record` v6 refuses `title`, `instruction`, `search`, `query`, `q`, `finding`, `findings`, `proposal`, `explanation` and `candidate`.

## The interface

The design's layout, built on real data (WD6): nothing is simulated, and what isn't built yet says "coming soon".

- **Rail:** the workbench's destinations (new objective, projects, Compose, capability groups, the OV3 network, archived), the sidebar toggle, keyboard shortcuts and the account. The sidebar and the command palette list Compose too.
- **Sidebar:** New objective and Search. Then Pinned conversations, each project the viewer sees with its conversations, and the rest under Conversations, grouped Today, Yesterday, Previous 7 days and Older. Each row's menu renames, moves to a project, pins, archives or deletes it. With a mouse, a row can also be dragged onto a project. The account menu at the foot has Sign out.
- **Top bar:** the project and conversation title as a breadcrumb, the conversation's menu, and the OV3 pill: the SideFX API's last known state, never a live probe.
- **The home:** the composer and the declared services.
- **A conversation:** each objective (with "From the service" when it was composed from one), then OV3's card for its turn.
  - `ready`: the proposed workplan. It shows the objective, the objective entry and who it runs as, and, started from a service, its scope, with Approve and run, Edit and Cancel. There is no estimate (WD3).
  - `admitting` and `running`: the run state as the API answered it, when it was approved and admitted, the elapsed time and the run id; how the run is followed, its steps and what it kept so far; "You can close this page"; and Check now.
  - `completed` and `failed`: the run card, with the run's declared outcome and the result tile; OV3's fulfillment, disposition and pursuit, its turns, failed and deviated calls and the exit code; the steps and kept rows as they were followed. Below the card, the answer as drawn: Markdown, or a structured outcome with View and Data tabs, its view and revision named, and "Edit view" or "Design a view" for the `views` role. Then the provenance: the run id, the digest, when it was read, OV3's conversation and the output contract.
  - `refused`, `uncertain` ("the run may exist"), `cancelled` (with Restore) and `superseded`, each saying what happened.
- **Composer:** Enter sends and Shift+Enter adds a line. The `+` menu starts from a declared service; capability groups, files and dictation are coming soon. The OV3 chip opens the network page.
- **Notices** appear as toasts. A move, pin or archive offers Undo.
- **Keyboard:** Ctrl+K (⌘K on a Mac) searches and jumps (the command palette, which also opens a conversation's latest review), Ctrl+Shift+O starts a new objective, Ctrl+Shift+S opens or closes the sidebar, `/` focuses the composer, Ctrl+/ lists the shortcuts, and Esc closes a menu, a dialog or the review panel. Menus and the review's tabs move with the arrow keys.
- **Phones:** the sidebar becomes a drawer behind the top bar's menu button, and the review panel a full-screen sheet.
- **Without scripts:** every action is a link or a form post. Menus are disclosures, the review's tabs are links, and the delete confirmation is a page (`?confirm=delete`). The script (`public/js/workbench.js`) only enhances. It floats menus, runs the palette, shortcuts, drawer and drag, polls a running turn and swaps in its card as the server rendered it, opens the review's tabs in place, and restores the front door's draft. It builds no markup and sets no inline style, and it uses exactly the hooks `contracts/ui/workbench-hooks.json` declares.

## Routes

Every route is under `/admin/workbench`, behind the admin gate with role `workbench` (the Views tab's with role `views`), and is built by `src/lib/workbench-paths.js`.

| Path | Methods | What |
|---|---|---|
| `/admin/workbench` | GET, POST | A new objective, and the declared services (`?service=` puts one in the composer). POST `objective` or `service` starts a conversation (303 to it) |
| `/admin/workbench/c/{id}` | GET, POST | A conversation. POST intents: `objective` and `service` (a follow-up), `approve`, `action`, `cancel`, `restore`, `rename`, `move`, `pin`, `archive`, `delete` |
| `/admin/workbench/c/{id}/state` | GET | JSON `workbench/state` v2, which the page polls while a turn is in flight |
| `/admin/workbench/c/{id}/review` | GET | The conversation with the review panel open: `?tab=` `page`, `basis` or `timing`, and `?turn=` a finished turn (the latest by default). 404 when no turn has finished |
| `/admin/workbench/c/{id}/review/page` | GET | The delivered page's bytes, verified, under the delivered document's response class; `?download=1` answers them as an attachment. Anything else answers 404, and the panel says why. With no published page read (U8), it answers 404 and calls nothing |
| `/admin/workbench/p/{project}` | GET, POST | A project's conversations, and its program's board when it declares one (`?unit=` names the unit its composer starts). POST `objective` (with `unit` from the board) or `service` starts a conversation in the project |
| `/admin/workbench/p/{project}/after` | GET | A program's After the MVP tab. 404 for a project without a program |
| `/admin/workbench/projects` | GET | The declared projects the viewer sees (managing them here is coming soon) |
| `/admin/workbench/capabilities` | GET | Capability groups (coming soon) |
| `/admin/workbench/network` | GET | The Overview tab: the OV3 entry, the circuit catalog (read with the person's bearer, cached per person for `catalogCacheSeconds`), the client's last outcome, recent runs |
| `/admin/workbench/network/providers` | GET, POST | The Providers tab. POST `inspect` reads one declared provider's inspection and stores it |
| `/admin/workbench/network/service-levels` | GET | The Service levels tab. Role `operations`; 403 otherwise |
| `/admin/workbench/network/views` | GET | The Views tab: shared outcome views and contracts seen in the editor's own runs. Requires `views` |
| `/admin/workbench/network/views/{contractId}` | GET, POST | Draft editor, server-rendered preview (`?sample=` one of the editor's own turns), save, publish, restore and archive. Requires `views` |
| `/admin/workbench/network/views/{contractId}/history[/{revision}]` | GET | Revision history or a single revision. Requires `views` |
| `/admin/workbench/archived` | GET | Archived conversations, with Restore |
| `/admin/workbench/compose` | GET, POST | The person's compositions, and the admitted assemblies (not published). POST `compose-new` starts one (303 to it) |
| `/admin/workbench/compose/{id}` | GET, POST | A composition. Query: `q`, `section`, `card`, `binding`, `inspect`, `viewpoint`, `altitude`, `outline`, `panel`, `confirm`. POST intents: `compose-rename`, `compose-duplicate`, `compose-delete`, `compose-place`, `compose-move`, `compose-arrange`, `compose-expand`, `compose-bind`, `compose-unbind`, `compose-remove`, `compose-repin`, `compose-undo`, `compose-redo`, `compose-restore`, `compose-ask` |
| `/admin/workbench/compose/{id}/simulate` | GET | The three simulations: `?kind=`, and for a replay `?conversation=&turn=&step=` (one of the viewer's own finished turns; another person's answers 404) |
| `/admin/workbench/compose/{id}/review` | GET | Review before admission |
| `/admin/workbench/compose/assemblies/{id}` | GET | An admitted assembly: not published (U30) |

A project whose declared roles the viewer doesn't hold answers 404 on both of its routes, as an undeclared project does.

**Posts** go through the editor's pipeline, in order: same-origin → content type → body limit (`formBodyBytes`) → a signed form token bound to the viewer → the post's input contract → the service. A refusal is 403, 415, 413 or 400 and changes nothing.

**Answers:**
- A change: 303 with `?notice=` (`query/workbench` v4). A move also carries `from`, and pin, archive and move notices offer Undo as a one-click post. The inspect post answers `provider-read`, or why it read nothing (`unavailable`, `ended`, `disabled`, `needs-identity`). The view editor's posts answer `view-saved`, `view-published`, `view-restored` or `view-archived`, and `view-conflict` when the editor was read before another change.
- A composer error re-renders the page with what was typed kept: 422 (empty, too long, a limit, a service input outside its rule, a service the estate doesn't declare), or 409 (busy, or a follow-up that lost a race).
- A form left open too long: the `expired` notice, and nothing is applied.
- An unknown conversation and another person's are both 404. A move into a project the viewer can't see is 400. A POST to a GET-only route is 405.

## Conversations and projects

**Conversations** are stored content: collection `workbench`, contract `workbench/conversation` v4, key `p<principal>.<conversation id>`. The key's prefix comes from the session, never the request, and a document whose own principal differs from its key is never returned (W6). Every change is a conditional write, so two tabs never overwrite each other. A conversation's title is its first objective, shortened. It is listed by its last activity: renaming, moving, pinning and archiving don't reorder the list, and neither does a progress write. A turn also keeps, when it has them, the declared service it was composed from, the follower's progress snapshot, the run's declared outcome and its evidence; a conversation started from a program board keeps its unit. v4 accepts every document v1, v2 and v3 accepted, unchanged (X10): v2 (main's) widened the reply and the summary to 64,000 characters and added `replyOmitted`, v3 added the GCP integration's members, and v4 adds the composition a conversation was started from and what an ask was composed from (`compositionId`, `turn.compose`), each optional.

**Provider inspections** are stored content too: collection `inspections`, contract `workbench/inspection`, key `<provider entry>.<sequence>`. Every capture is kept, with who read it, when and the answer's digest; the Providers tab renders the latest.

**Outcome views** are stored content as well: collection `views` (contract `workbench/view-record`, keyed by the outcome's contract id: the declaration, its state and its published revision) and `view-revisions` (`workbench/view-revision`, key `<contract id>.<revision>`, immutable: one per write, with who, when and the action).

**Projects** are declared data: `src/content/workbench-projects.json` (name, color, and optionally the `program` its page shows and the `roles` that see it). Moving a conversation records the project's id. Adding a project is a data edit and a deploy until managing projects in the app lands (coming soon, WD1).

**Services, providers and programs** are declared data too: `src/content/workbench-services.json` and `src/content/workbench-programs.json`. Each is a data edit and a deploy.

**Limits** (`src/policy/workbench.json`, W7 and X4):

| Limit | Value |
|---|---|
| Objective length | 4,000 characters |
| Title length | 80 characters |
| Conversations per person, archived ones included | 200 |
| Objectives per conversation | 20 |
| Runs admitted per hour | 30 |
| Kept from a finished run | 64,000 characters each for the reply and summary, 60 steps, and reasons of 400 characters. `replyOmitted` counts the characters removed from a clipped reply |
| Following a run | one follower per run and at most 20 per process; 30 minutes and 20,000 events each; frames up to 1 MiB; 45 s of silence counts as a drop; reconnects for 30 s after the last frame; stops after 120 s with nobody polling; progress written at most every 3 s, with 60 steps and 20 kept rows |
| Kept at a run's end | 30 basis rows, 60 timing steps, 10 provider attempts, 40 outcome fields |
| A delivered page | 4 MiB, kept in memory for 300 s |
| Declarations and catalogs | reused per person for 600 s |
| A provider inspection | the 8 allowed result sets, 20 sections, 100 rows each, 600 characters a value |

The retained events read is bounded in `src/policy/sfx-api.json`: 8 MiB as answered, 16 MiB decoded. The outcome views' bounds (parse depth and members, blocks, bindings, map entries, labels, table rows, nested depth, a view's size) are `policy/workbench` `outcomes`.

## Outcome views

The workbench looks up a published view by the exact `contractId` in the retained answer. A published view applies to past turns as well as future ones. The card names the revision it used. Answers without a compatible declaration show a generic structured view, with the exact JSON data available in the Data tab. A binding mismatch names its pointer and the view revision. The answer is drawn below the run card, so no view can present a failed run as a success (V7); the run's declared outcome, from the GCP integration, stays on the card above it.

The Views tab supports editing, checking, publishing and restoring declarations. Saves and restores create drafts. Publication applies the draft, and archive removes it from delivery. A preview uses the editor's retained outcomes and runs the same renderer as a conversation. Document blocks show artifact metadata until the SideFX API publishes the run-scoped read described in the plan. [Outcome views plan](outcome-views-plan.md)

## Logs and privacy

- A log line names conversation, turn, run, provider and inspection ids and dispositions, never an objective, a title, a reply, a page, a declaration's text, a view label, a bound value or a bearer (W9, X9, V8). `observed/log-record` v6 refuses `objective`, `reply`, `summary`, `feedback`, `answers`, `page`, `label`, `boundValue`, `declaration` and `replyOmitted` fields, and allows `bytes` only as a count. The crawl checks every line the workbench writes, and G7 checks that a page's bytes and a declaration's text reach no log and no URL.
- Workbench pages are admin pages: `private, no-store` and `noindex`, and robots.txt disallows `/admin`.
- The bearer stays in the sealed session cookie and reaches the API only in `Authorization`. A follower holds it in memory while it follows that person's run, and no longer than their session (X11): it stops at sign-out (whatever the API answers about revocation), on a failed recheck, at the session's expiry, when the access list no longer admits the person, and at the stream's `session-ended`, after which it never reconnects. The bearer never reaches a page, a URL, a log, the store or the state answer (G11).

## Checks

The contract suite's crawls cover the workbench: `test/helpers/workbench-admin.js` (every state of the signed-in workbench and of the journey against the fake API's run plans, and the view editor's save, publish, stale save, history, restore and archive), `workbench-public.js` (the front door), `workbench-views.js` (every view in every state its contract allows, from fixtures, and every outcome primitive from its contract's examples), `workbench-program.js` (the network's tabs, the program board and After the MVP) and `workbench-compose.js` with its five region files (the Capability Composer: every page, post and state, stored compositions, revisions and the composition's conversations, X2 counted against the approvals made, and another person's composition and turn answering 404). `test/helpers/sfx-api.js` drives the real client through every API operation and failure mode. Together they check every page's data, every post, every redirect's query, every stored conversation, inspection, view record and revision, every display model, every state answer, every API answer and stream frame, and every log line, against their contracts.

The crawls also assert W1 (nothing admitted without an approval), W2 (two approvals of one turn admit one run), W6 (another person's conversation and review answer 404, and another person's turn can't be a view's sample) and the limits, a clipped reply among them (`replyOmitted`); X2 (no page view, poll, stream, declaration read, capture, view preview or view edit admits a run); X4 (every bound of `policy/workbench` v4 holds on what was stored, and a capture keeps only the allowed result sets); X7 (without `operations`, service levels answer 403, the program's project and its After the MVP answer 404, and a move into the project is refused); and that every outcome state renders (a view, the generic view, a mismatch, Markdown), and the Views tab answers 403 without `views`.

The guard extensions of the GCP integration were approved on 2026-11-12 and are written: G2 (the review page's frame; the delivered document against its own class), G3 (the service, action and inspect posts), G7, G11 (the journey's reads; no call after sign-out), G12 (a stream that never answers; the review from the store) and the new G14 (verified bytes). The workbench's guard extensions of 2026-11-11, and the outcome views' (a G3 extension for hostile strings in every primitive, and G14 extended to documents: [outcome-views-plan.md](outcome-views-plan.md) section 8), are still pending the owner's approval. [testing.md](testing.md) lists them all.

## Known gaps

- The Capability Composer reads only what is published today. A check of a candidate (U31), its projection (U32), a fixture test (U33), a change proposal (U34), promotion (U35), assemblies (U30) and a run's graph (U36) are each drawn as not published or not declared. Its first evidence (EV1 to EV6: a live catalog row, the contract roles, the scenario read's navigation, the altitude names, OV3's input) waits on the owner's CLI session: `sfx-api login`, then `node scripts/records/compose-evidence.mjs --cli-session`.
- The shapes the workbench reads come from sfx-api's sources and retained runs (sfx-api at `ccb82ed` for the stream, the events, the declarations and the inspection) and, for the admission and the run reads, from sfx-platform's client and retained runs as read on 2026-11-11, not yet from a call the website made itself. P0.2 records them with the owner's session (`scripts/records/p0-2-evidence.mjs`, [records/README.md](records/README.md)), and the first production run is the check: an answer outside its contract shows as unavailable, never partly used.
- The live admission honors the idempotency key (a replay answers the same run; corrected 2026-11-12 from sfx-api's sources), but the client never retries, so a lost answer still leaves an `uncertain` turn. Retrying with the same key by an explicit post waits for P0.2(h) (GD13).
- A follow-up starts a new OV3 run; continuing OV3's own conversation waits on an input contract that accepts its id.
- The browser polls the state answer. A website stream endpoint is a later option (L1).
- Followers live in one process (one instance today). A restart stops them; the next view or poll starts one, which reads the stream again from its start.
- The Page tab shows no bytes until a published read of a delivered page exists (U8), and a view's document block shows the artifact's metadata only until the run-scoped artifact read exists (U16). Outcome views are the website's until the estate owns them (U18); a structured answer is read from the reply text until OV3's output carries it (U11).
- No action is declared, so there is no next action after a failure and no governed-change approval (A1–A4). Feedback and service levels wait for their capabilities (the program's units 8 and 9).
- Not built, because the view data has nothing to carry yet: the provider hop and the render step's phases while running, what is missing after a failure, what may repeat while reconciling, the page's digest and size on the result tile, "a newer presentation exists" on return, and Timing's three situations (no declaration names a render step). The Providers tab doesn't show the catalog's entry for the provider's connection, or what the estate has seen.
- A run the API keeps answering 404 for, or that never ends, stays `running` and its page keeps polling. The person can delete the conversation.
- The hourly admission count comes from stored turns, so deleting a conversation forgets its admissions. The caches are per process (one instance today).
