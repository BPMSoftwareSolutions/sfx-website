# The agentic workbench

People state an **objective**, or start from a **declared service**: a capability the SideFX estate declares, with its promise. Once they approve it, **OV3**, the SideFX estate's objective entry, pursues it with their own SideFX session, and the workbench shows what happened: the run as the website follows it, its turns, its outcome and the evidence behind it, as the estate answered them. Conversations are kept, renamed, pinned, archived, deleted and moved into projects, in an interface shaped like a chat assistant. A project may carry a program, run from its board, and the network page shows the providers the estate declares.

- The public front door is `/workbench`: the same page for every visitor.
- The workbench itself is `/admin/workbench`, for people whose access includes the `workbench` role. Signing in lands there.

Plan, decisions and invariants: [workbench-plan.md](workbench-plan.md) (WD1–WD6, W1–W9), and for the declared services, the followed run, the review, the machinery and the program, [gcp-integration-plan.md](gcp-integration-plan.md) (GD1–GD15, X1–X11; its section 8 tracks each item). Designs: [designs/agentic-workbench/](../designs/agentic-workbench/index.html) and [designs/gcp-integration/](../designs/gcp-integration/index.html). Sign-in: [identity.md](identity.md). Architecture rules: [README](../README.md#architecture-rules) and [architecture.md](architecture.md).

The GCP integration's part of this document was built on 2026-11-12 on the `gcp-integration` branch (merged at `5e6710e`, last change `3adb069`). It is not released yet: production runs the workbench without it.

## Rings

| Ring | What | Where |
|---|---|---|
| 0 Invariants | The API calls: admit once, never retried; read a run and its output; follow a run's event stream (bounded, each frame validated); read its retained events (each chunk's digest checked, decoded within a bound), its graph and a delivered page; read a declaration and a provider's inspection; each answer validated by its contract. The conversation store, keyed by the signed-in person's principal. The service: the turn lifecycle, conditional writes, limits, run-read and catalog caches, the outcome and evidence kept once. The follower: one per running run, bound to the person's session. The declared services and the inspection captures. The review: evidence at a run's end, verified page bytes. Declared actions (none declared yet). A program's derived states. Every route and its post pipeline, the review's two response classes, and the paths | `src/sfx-api/{runs,stream,events,estate}.js`, `src/server/workbench/{store,service,observe,declarations,review,actions,programs,machinery,view,admin}.js`, `src/lib/security.js`, `src/lib/workbench-paths.js`, `src/app.js` |
| 1 Contracts | The stored conversation and provider inspection, the journey's shared definitions, the view data, the state answer and every post (`workbench/*`); the policy (`policy/workbench` v2); the API calls (`external/sfx-api/*`, `policy/sfx-api` v4); the response classes (`policy/http` v2, `observed/response-headers` v4); the redirect query (`query/workbench` v2); the copy, projects, services and programs (`content/workbench*`); the page data (`page-context` v9); the client hooks (`ui/hooks` v2) | `contracts/` |
| 2 Variability | The views, the stylesheets, the client scripts, the copy, and the declared projects, services, providers and programs | `src/views/pages/workbench*.js`, `src/views/workbench/`, `public/css/workbench*.css`, `public/js/workbench*.js`, `src/content/workbench*.json` |

## Who can use it

| Viewer | What they get |
|---|---|
| A SideFX identity whose access (`src/policy/access.json`) includes `workbench` | Everything but what needs `operations`. Sign-in lands on the workbench |
| One whose access also includes `operations` | The network's Service levels tab, and the projects that declare the role: today the GCP integration project and its program |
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
5. **Finished.** When the run ends, its output is read once, and a bounded snapshot is kept with the run id, the SHA-256 of the answer's bytes and when it was read (W5): OV3's disposition, fulfillment, reply and turns. Beside it the turn keeps the run's declared outcome, its evidence (one read each of the run's retained events and graph) and the follower's last progress snapshot, all written once, on a turn that is still `running` (X6). Past turns render from the store and never call the API.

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

The list names two services: the executive financial review (`prepare-executive-financial-review`, which the estate declares only once sfx-platform's unit 7 lands, so it shows "not declared") and the executive financial report (`generate-executive-financial-report`).

## Outcomes and the review

- **The outcome.** Beside OV3's output, a finished turn keeps the run's declared outcome as answered: the final capability's outcome document when OV3's output carries it (`invocationResult.result`), else OV3's own; its contract, its status (the outcome variant), and the codes, digests, sizes and revisions at its top level and one level down, at most `evidence.fieldsMax`. No code names a variant (GD4).
- **The evidence** is read once, at the run's end (W5): the run's retained events, each chunk's SHA-256 checked and decompressed within `readRunEvents.maxDecodedBytes` (any failure makes the whole read unavailable), and its graph, which is null for every run the declared API executes (an answer, not a failure). A read that fails is kept as unavailable and never retried (X5). What is kept is bounded by `policy/workbench` `evidence`: the basis rows (the request, the graph captures the events name, the outcome's contract and fields), the timing (the total from admission to the run's end, and each nested capability's execution in seconds after admission) and the provider attempts the events name.
- **The result tile** under the outcome opens the review, and its Basis and Timing when the evidence holds something for them.
- **The review panel**, `/admin/workbench/c/{id}/review?tab=&turn=`, sits beside the conversation with three tabs: Page, Basis and Timing. The tabs are an ARIA tablist of plain links. The script opens a tab in place, moves between tabs with the arrow keys, Home and End, and closes the panel on Esc. On a desktop the sidebar folds while it is open; on a phone the panel is a full-screen sheet. The command palette offers "Open the latest review". Opening the panel runs nothing.
- **The Page tab** shows the delivered page only verified (X3): in a frame sandboxed with no allowances, whose source is `…/review/page`. That route serves the bytes only when their SHA-256 equals a digest the retained outcome named; they are kept in memory under the owner and the run for `review.pageCacheSeconds` and never stored, and Download gives the same bytes. No published read of a delivered page exists (U8), so the shipped policy declares none: the tab says the page isn't published to this consumer yet, shows the digest the outcome named, and reads nothing. Its other states are unverified (what was expected and what was read), unavailable, and none (the outcome names no page). The verification is built and guarded (G14) against the fake API's page read.
- **On return**, the latest completed run with an outcome or evidence shows "As delivered" and when it ended. It renders from the store, so nothing in it can have changed.

**Two response classes** (`policy/http` v2, every value `const`; GD12). The review page carries the site's Content-Security-Policy with `frame-src 'self'`, nothing else changed. The delivered document carries its own: `sandbox` with no allowances, `default-src 'none'`, inline styles and `data:` images only, `frame-ancestors 'self'`, no base and no form target, `X-Frame-Options: SAMEORIGIN`, `Cache-Control: private, no-store`, `nosniff`, and inline or as an attachment. Every other response, every public one included, keeps the site-wide set.

## The network: providers and service levels

The network page has three tabs.

- **Overview:** the OV3 entry, the circuit catalog (read with the person's bearer, cached per person for `catalogCacheSeconds`), the client's last outcome and recent runs.
- **Providers:** each provider `workbench-services.json` declares (today `sfx-vault-file-host`), from its latest stored inspection, with whose read it is, when, and the answer's digest ("you" when the read was the viewer's own); "not read yet" before the first. "Read from the registry" is a post: one inspection read with the viewer's own bearer and the read's own timeout (60 s), stored bounded. Only the result sets `policy/workbench` `inspection.resultSets` allows are kept (raw SQL and model prompts never are), and each renders generically as rows of what the registry answered. Viewing the tab reads nothing. The scenario verdicts, the first experiment and the access checks say that no retained verification is readable here.
- **Service levels**, for the `operations` role only (403 otherwise): no evaluation capability is declared yet (sfx-platform's unit 9), so the tab says so and shows nothing else.

## Programs

A project may declare a `program` (`src/content/workbench-programs.json`), whose board its page shows, and the `roles` that see it. A project that declares roles is listed, reachable and a move's target only for a viewer who holds one of them; anyone else gets the 404 an undeclared project gets (GD15). The GCP integration project declares the `operations` role and the GCP integration program, written from sfx-platform's implementation plan, fifth revision (`1b56b2a`).

- **The board:** what done means; the five questions, each answered once the demonstration the plan names for it is done ("No answer yet" otherwise); the three demonstrations with their depths, their first evidence and their units; the owner inputs with their states; and a composer that starts a unit (the one `?unit=` names, else the next one nobody has started), pre-filled with the unit's request. A conversation started from the board records its unit.
- **States are derived, never typed** (GD7). A unit's state is the latest turn phase of the viewer's newest conversation started for it, archived ones included. A demonstration is done when every unit the workbench starts for it completed, and in progress once one has started. A unit the owner does outside the workbench is marked as the owner's and has no composer. It may carry retained evidence (a run of the estate by id, or a dated record by repository, revision and path, each with its outcome and SHA-256), which decides no state. Unit 2 of Demonstration 1 shows the four receipts of the GCP bootstrap of 2026-11-12.
- **After the MVP**, `/admin/workbench/p/{project}/after`: the stages, the two tracks, the eight provider verticals and what stays fixed, each with the document it comes from.
- Viewing the board runs nothing and reads nothing from the API.

## The interface

The design's layout, built on real data (WD6): nothing is simulated, and what isn't built yet says "coming soon".

- **Rail:** the workbench's destinations (new objective, projects, capability groups, the OV3 network, archived), the sidebar toggle, keyboard shortcuts and the account.
- **Sidebar:** New objective and Search. Then Pinned conversations, each project the viewer sees with its conversations, and the rest under Conversations, grouped Today, Yesterday, Previous 7 days and Older. Each row's menu renames, moves to a project, pins, archives or deletes it. With a mouse, a row can also be dragged onto a project. The account menu at the foot has Sign out.
- **Top bar:** the project and conversation title as a breadcrumb, the conversation's menu, and the OV3 pill: the SideFX API's last known state, never a live probe.
- **The home:** the composer and the declared services.
- **A conversation:** each objective (with "From the service" when it was composed from one), then OV3's card for its turn.
  - `ready`: the proposed workplan. It shows the objective, the objective entry and who it runs as, and, started from a service, its scope, with Approve and run, Edit and Cancel. There is no estimate (WD3).
  - `admitting` and `running`: the run state as the API answered it, when it was approved and admitted, the elapsed time and the run id; how the run is followed, its steps and what it kept so far; "You can close this page"; and Check now.
  - `completed` and `failed`: the run's declared outcome and the result tile; OV3's fulfillment, disposition and pursuit, its turns, failed and deviated calls, the exit code and its reply; the steps and kept rows as they were followed. Below them, the provenance: the run id, the digest, when it was read, OV3's conversation and the output contract.
  - `refused`, `uncertain` ("the run may exist"), `cancelled` (with Restore) and `superseded`, each saying what happened.
- **Composer:** Enter sends and Shift+Enter adds a line. The `+` menu starts from a declared service; capability groups, files and dictation are coming soon. The OV3 chip opens the network page.
- **Notices** appear as toasts. A move, pin or archive offers Undo.
- **Keyboard:** Ctrl+K (⌘K on a Mac) searches and jumps (the command palette, which also opens a conversation's latest review), Ctrl+Shift+O starts a new objective, Ctrl+Shift+S opens or closes the sidebar, `/` focuses the composer, Ctrl+/ lists the shortcuts, and Esc closes a menu, a dialog or the review panel. Menus and the review's tabs move with the arrow keys.
- **Phones:** the sidebar becomes a drawer behind the top bar's menu button, and the review panel a full-screen sheet.
- **Without scripts:** every action is a link or a form post. Menus are disclosures, the review's tabs are links, and the delete confirmation is a page (`?confirm=delete`). The script (`public/js/workbench.js`) only enhances. It floats menus, runs the palette, shortcuts, drawer and drag, polls a running turn and swaps in its card as the server rendered it, opens the review's tabs in place, and restores the front door's draft. It builds no markup and sets no inline style, and it uses exactly the hooks `contracts/ui/workbench-hooks.json` declares.

## Routes

Every route is under `/admin/workbench`, behind the admin gate with role `workbench`, and is built by `src/lib/workbench-paths.js`.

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
| `/admin/workbench/network` | GET | The Overview tab: the OV3 entry, the circuit catalog, the client's last outcome, recent runs |
| `/admin/workbench/network/providers` | GET, POST | The Providers tab. POST `inspect` reads one declared provider's inspection and stores it |
| `/admin/workbench/network/service-levels` | GET | The Service levels tab. Role `operations`; 403 otherwise |
| `/admin/workbench/archived` | GET | Archived conversations, with Restore |

A project whose declared roles the viewer doesn't hold answers 404 on both of its routes, as an undeclared project does.

**Posts** go through the editor's pipeline, in order: same-origin → content type → body limit (`formBodyBytes`) → a signed form token bound to the viewer → the post's input contract → the service. A refusal is 403, 415, 413 or 400 and changes nothing.

**Answers:**
- A change: 303 with `?notice=` (`query/workbench` v2). A move also carries `from`, and pin, archive and move notices offer Undo as a one-click post. The inspect post answers `provider-read`, or why it read nothing (`unavailable`, `ended`, `disabled`, `needs-identity`).
- A composer error re-renders the page with what was typed kept: 422 (empty, too long, a limit, a service input outside its rule, a service the estate doesn't declare), or 409 (busy, or a follow-up that lost a race).
- A form left open too long: the `expired` notice, and nothing is applied.
- An unknown conversation and another person's are both 404. A move into a project the viewer can't see is 400. A POST to a GET-only route is 405.

## Conversations and projects

**Conversations** are stored content: collection `workbench`, contract `workbench/conversation` v2, key `p<principal>.<conversation id>`. The key's prefix comes from the session, never the request, and a document whose own principal differs from its key is never returned (W6). Every change is a conditional write, so two tabs never overwrite each other. A conversation's title is its first objective, shortened. It is listed by its last activity: renaming, moving, pinning and archiving don't reorder the list, and neither does a progress write. A turn also keeps, when it has them, the declared service it was composed from, the follower's progress snapshot, the run's declared outcome and its evidence; a conversation started from a program board keeps its unit. v2 accepts every document v1 accepted, unchanged (X10).

**Provider inspections** are stored content too: collection `inspections`, contract `workbench/inspection`, key `<provider entry>.<sequence>`. Every capture is kept, with who read it, when and the answer's digest; the Providers tab renders the latest.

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
| Kept from a finished run | a reply of 20,000 characters, 60 steps, reasons of 400 characters |
| Following a run | one follower per run and at most 20 per process; 30 minutes and 20,000 events each; frames up to 1 MiB; 45 s of silence counts as a drop; reconnects for 30 s after the last frame; stops after 120 s with nobody polling; progress written at most every 3 s, with 60 steps and 20 kept rows |
| Kept at a run's end | 30 basis rows, 60 timing steps, 10 provider attempts, 40 outcome fields |
| A delivered page | 4 MiB, kept in memory for 300 s |
| Declarations and catalogs | reused per person for 600 s |
| A provider inspection | the 8 allowed result sets, 20 sections, 100 rows each, 600 characters a value |

The retained events read is bounded in `src/policy/sfx-api.json`: 8 MiB as answered, 16 MiB decoded.

## Logs and privacy

- A log line names conversation, turn, run, provider and inspection ids and dispositions, never an objective, a title, a reply, a page, a declaration's text or a bearer (W9, X9). `observed/log-record` v4 refuses `objective`, `reply`, `summary`, `feedback`, `answers` and `page` fields, and allows `bytes` only as a count. The crawl checks every line the workbench writes, and G7 checks that a page's bytes and a declaration's text reach no log and no URL.
- Workbench pages are admin pages: `private, no-store` and `noindex`, and robots.txt disallows `/admin`.
- The bearer stays in the sealed session cookie and reaches the API only in `Authorization`. A follower holds it in memory while it follows that person's run, and no longer than their session (X11): it stops at sign-out (whatever the API answers about revocation), on a failed recheck, at the session's expiry, when the access list no longer admits the person, and at the stream's `session-ended`, after which it never reconnects. The bearer never reaches a page, a URL, a log, the store or the state answer (G11).

## Checks

The contract suite's crawls cover the workbench: `test/helpers/workbench-admin.js` (every state of the signed-in workbench and of the journey against the fake API's run plans), `workbench-public.js` (the front door), `workbench-views.js` (every view in every state its contract allows, from fixtures) and `workbench-program.js` (the network's tabs, the program board and After the MVP). `test/helpers/sfx-api.js` drives the real client through every API operation and failure mode. Together they check every page's data, every post, every redirect's query, every stored conversation and inspection, every state answer, every API answer and stream frame, and every log line, against their contracts.

The crawls also assert W1 (nothing admitted without an approval), W2 (two approvals of one turn admit one run), W6 (another person's conversation and review answer 404) and the limits; X2 (no page view, poll, stream, declaration read or capture admits a run); X4 (every bound of `policy/workbench` v2 holds on what was stored, and a capture keeps only the allowed result sets); and X7 (without `operations`, service levels answer 403, the program's project and its After the MVP answer 404, and a move into the project is refused).

The guard extensions of the GCP integration were approved on 2026-11-12 and are written: G2 (the review page's frame; the delivered document against its own class), G3 (the service, action and inspect posts), G7, G11 (the journey's reads; no call after sign-out), G12 (a stream that never answers; the review from the store) and the new G14 (verified bytes). The workbench's guard extensions of 2026-11-11 are still pending the owner's approval. [testing.md](testing.md) lists them all.

## Known gaps

- The shapes the workbench reads come from sfx-platform's and sfx-api's sources and retained runs (sfx-api at `ccb82ed` for the stream, the events, the declarations and the inspection), not yet from a call the website made itself. P0.2 records them with the owner's session (`scripts/records/p0-2-evidence.mjs`, [records/README.md](records/README.md)), and the first production run is the check: an answer outside its contract shows as unavailable, never partly used.
- The live admission honors the idempotency key (a replay answers the same run; corrected 2026-11-12 from sfx-api's sources), but the client never retries, so a lost answer still leaves an `uncertain` turn. Retrying with the same key by an explicit post waits for P0.2(h) (GD13).
- A follow-up starts a new OV3 run; continuing OV3's own conversation waits on an input contract that accepts its id.
- The browser polls the state answer. A website stream endpoint is a later option (L1).
- Followers live in one process (one instance today). A restart stops them; the next view or poll starts one, which reads the stream again from its start.
- The Page tab shows no bytes until a published read of a delivered page exists (U8).
- No action is declared, so there is no next action after a failure and no governed-change approval (A1–A4). Feedback and service levels wait for their capabilities (sfx-platform's units 8 and 9).
- Not built, because the view data has nothing to carry yet: the provider hop and the render step's phases while running, what is missing after a failure, what may repeat while reconciling, the page's digest and size on the result tile, "a newer presentation exists" on return, and Timing's three situations (no declaration names a render step). The Providers tab doesn't show the catalog's entry for the provider's connection, or what the estate has seen.
- A run the API keeps answering 404 for, or that never ends, stays `running` and its page keeps polling. The person can delete the conversation.
- The hourly admission count comes from stored turns, so deleting a conversation forgets its admissions. The caches are per process (one instance today).
