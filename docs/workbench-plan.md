# The agentic workbench: build plan

**Status:** built 2026-11-11, not yet deployed: the foundation (5b624ad), then the front door, the engine and the interface, built in parallel and merged. As built: [workbench.md](workbench.md). **Owner:** Sidney Jones. **Design:** [designs/agentic-workbench/](../designs/agentic-workbench/index.html) (draft 1). On 2026-11-11 the owner approved the design's recommended decisions ("I'll go with your recommendations") and asked for the build ("spin up multiple agents and get it done").
**Rules:** the [README architecture rules](../README.md#architecture-rules), [architecture.md](architecture.md), and the SideFX API plan's invariants H1–H12 ([sfx-api-integration-plan.md](sfx-api-integration-plan.md)), which this plan keeps unchanged.

## 1. Goal

People state an **objective**. The SideFX estate's objective entry, **OV3**, pursues it, and the workbench shows what happened: the run, its turns and its outcome. This is the ChatGPT-shaped experience of the design:
- a new conversation;
- conversations kept, renamed, pinned, archived, deleted and moved into projects;
- managing projects and building capability groups as "coming soon" placeholders;
- full navigation (rail, sidebar, breadcrumb header, command palette, keyboard shortcuts, phone drawer).

## 2. What OV3 is

OV3 is the estate capability `request-capability-from-objective-v3` in namespace `sidefx:capabilities`, as sfx-platform's objective turn control and objective routing taxonomy described it when read on 2026-11-11. Given a person's objective:
1. System One selects a capability per needed action.
2. DeepSeek supplies bounded arguments.
3. The selected capability runs.
4. Its declared outcome decides success.

The estate retains the request, the conversation and every turn. The website is a **consumer**: it presents published contracts and never acquires the estate's meaning (taxonomy: "No component acquires another component's meaning"). It must display truthful state (OI-11): the same request identity, retained result, progress and failure reason, and a refresh reads published state without creating a new execution.

The boundary is the declared SideFX API (sfx-api), with the person's own session:

| Operation | Call | Answer |
|---|---|---|
| `admitRun` | `POST /sfx/v1/runs` with `idempotency-key: <uuid>` and `{object: "capability", operation: "observe", subject: "request-capability-from-objective-v3", namespace: "sidefx:capabilities", input: {contractId: "agent-objective-request.v1", payload: {objective}}}` | `{runId, …}` (the run is registered under the caller's session) |
| `readRun` | `GET /sfx/v1/runs/{runId}` | `{status: "READ", runId, run: null}` while the run document is not written yet, then `run: {runId, state, capability, exitCode, startedAt, endedAt, partial, output: {available}}` |
| `readRunOutput` | `GET /sfx/v1/runs/{runId}/output` | `{status: "READ", runId, output}`. OV3's output is `objective-pursuit.v1`: `conversationId`, `disposition`, `pursuitDisposition`, `objectiveFulfillment`, `reply`/`summary`, `turnCount`, `turns[{turn, action, capability, disposition, status, reason}]`, `callsFailed`, `callsDeviated` |

**Where these shapes come from:**
- The admission body is the one sfx-platform's browser client sent, recorded 2026-10-26.
- The read shapes come from sfx-platform's shared API client and its retained runs of 2026-11-08, as read on 2026-11-11.
- None has been read with the website's own call yet. The first production run is that check (as plan I0.1 was for the catalog): an answer outside its contract is reported as unavailable, never partly used (H4).

## 3. Decisions (owner, 2026-11-11)

| Id | Decision |
|---|---|
| WD1 | **Where it lives.** A public front door at `/workbench`, the same for every visitor (H6), and the signed-in workbench at `/admin/workbench`. Sign in lands there for anyone with the `workbench` role. The session surface stays exactly the admin URL space (H11 unchanged). A customer-facing URL comes with customer accounts (plan Phase 3) |
| WD2 | **Approval before every run.** Nothing is admitted without an explicit approval of that exact objective |
| WD3 | **Cost.** Shown when OV3 reports it. Today a run answers no cost or estimate, so the workbench shows none rather than inventing one |
| WD4 | **Words.** *Objective* is what you send, *conversation* the thread, *OV3 network* the estate's objective entry and the capabilities it can call, *workplan* what you approve (the approval card) |
| WD5 | **New tokens.** `rail`, `side`, `raise`, `raise-2`, `orchid` join `designs/tokens.json` when the workbench styles need them |
| WD6 | **What the prototype simulated is real or labeled.** Turns, outcome and fulfillment come from OV3's output. There are no invented findings, consensus, agents or estimates. The network page shows the real catalog. Mode and depth controls are not offered (OV3 takes only an objective) |

## 4. Invariants

These come on top of H1–H12. Each is enforced by a contract where it can be.

| Id | Invariant | Enforced by |
|---|---|---|
| **W1** | **Approval first.** An objective is admitted only by an approve post (form token bound to the viewer, `workbench/input/approve`) naming that turn. A page view, a refresh or a state poll never admits (OI-11) | The admit path is reachable only from the approve handler |
| **W2** | **At most one admission per approval.** Approving moves the turn from `ready` to `admitting` with a conditional write *before* the API call. A second approval of the same turn loses the race (conflict) and admits nothing. The admission POST is never retried (the API does not honor idempotency keys yet). An answer that never arrived is recorded as `uncertain`, never as success. **The Scene Builder's composition (2026-11-21):** one approval covers its recipe's station calls, the agent loop rule 20 of AGENTS.md puts in the consumer. Each call is written with its own idempotency key *before* its admission and admitted once. A lost admission is recorded `uncertain` with the transport's reason, and it stops the composition; nothing is sent again. Sending the description again is a new approval that reuses, by run identity and digest, the calls that finished. The owner, 2026-11-21: “Proceed with the fixes, keep the worker, and take the publish, editions, and lesson picker out of the change.” | `policy/sfx-api` `admitRun.retry` const false; the store's `ifMatch`; `workbench/scene-composition`, `workbench/scene-model-call` |
| **W3** | **Runs as the person.** Admission and reads use the viewer's own SideFX bearer from the sealed session (H5). A break-glass viewer has none, so it can read its conversations but not run | The bearer comes only from the sealed session (`identityBearer` in `src/app.js`, as estate readings use it) |
| **W4** | **Truthful status (OI-11).** Every state shown is a run state the API answered or a retained result: `ready`, `admitting`, `running`, `completed`, `failed`, `uncertain`, `refused`, `cancelled`, `superseded`. OV3's dispositions are shown as answered. An unavailable read says so | `workbench/conversation` `phase` enum; `workbench/state` |
| **W5** | **Retained results carry provenance.** A finished turn stores a bounded snapshot of the output (`workbench/conversation#/$defs/result`): the run id, the SHA-256 of the answer's bytes, and when it was read. Past turns render from the store without calling the API (H7 for history) | `workbench/conversation` |
| **W6** | **Private to the person.** Conversations are stored under the viewer's principal, and the key prefix comes from the session, never the request. A viewer reaches only their own. Pages are `private, no-store` and `noindex` | Store keys (`src/server/workbench/store.js`); admin-space headers |
| **W7** | **Bounded.** Objective length, title length, conversations per person, turns per conversation, admissions per hour, and the retained reply and turns all have bounds. The Scene Builder is held to the same bounds, not bounds of its own: its description is the objective, its compositions count against conversations per person, and each admitted call counts into the same admissions per hour as the person's turns, both ways. A person runs one composition at a time | `policy/workbench` |
| **W8** | **The front door doesn't vary.** `/workbench` never reads the session and never calls the API. A draft objective survives sign-in only in the visitor's own browser (`sessionStorage`, key `sfx-wb-draft`) | page-context rule 17; G13 |
| **W9** | **Logs carry no content.** A log line names conversation, turn and run ids and dispositions, never an objective, title, reply or bearer | `observed/log-record` v3 refuses `objective`, `reply` and `summary` fields |

## 5. Routes

Every route sits under the `adminWorkbench` endpoint (`/admin/workbench`), behind the admin gate with role `workbench`, and is built by `src/lib/workbench-paths.js`. The one exception is the public front door.

| Path | Methods | Page key / answer |
|---|---|---|
| `/workbench` | GET | `workbench`: the public front door (route registry) |
| `/admin/workbench` | GET, POST | `workbench-home`: a new objective. POST `objective` starts a conversation (303 to it) |
| `/admin/workbench/c/{id}` | GET, POST | `workbench-conversation`. POST intents: `objective` (a follow-up), `approve`, `cancel`, `restore`, `rename`, `move`, `pin`, `archive`, `delete` |
| `/admin/workbench/c/{id}/state` | GET | JSON `workbench/state`, which the page polls while a turn is `admitting` or `running` |
| `/admin/workbench/p/{project}` | GET, POST | `workbench-project`. POST `objective` starts a conversation in the project |
| `/admin/workbench/projects` | GET | `workbench-projects` (managing projects is coming soon) |
| `/admin/workbench/capabilities` | GET | `workbench-capabilities` (coming soon) |
| `/admin/workbench/network` | GET | `workbench-network`: the OV3 entry, the catalog (`readCircuits`, cached), the client's last outcome, recent runs |
| `/admin/workbench/archived` | GET | `workbench-archived`: archived conversations, with Restore |

After a successful post the response is a 303 with `?notice=` (`query/workbench`). A move also carries `from` (the previous project, or `none`), so the notice can offer Undo as a one-click post.

## 6. A turn's life

```
ready ──approve──▶ admitting ──answer {runId}──▶ running ──run completed──▶ completed
  │                    │                             └──run failed────────▶ failed
  ├─cancel─▶ cancelled ├──refusal (4xx)─────────▶ refused
  └─newer objective─▶ superseded └──timeout / network / 5xx─▶ uncertain
```

- `admitting` is written with `ifMatch` before the call (W2). `running` stores `runId` and `admittedAt`.
- A 5xx answer to the admission is `uncertain`, not `refused`: a gateway error can sit in front of a run that was admitted. A 401 (the person's API session ended) or a body its contract refuses (nothing sent) returns the turn to `ready`, since nothing was admitted.
- A turn still `admitting` after `admittingMaxSeconds` (the server restarted during the call) is recorded `uncertain` with reason `timeout`, so the conversation isn't busy forever. An answer that arrives after that is still taken.
- A `running` turn is refreshed by reading the run: on a page view and on each state poll, at most once per `stateCacheSeconds` per run.
- `completed` and `failed` read the output once and store the result snapshot (W5).
- `cancel` and `restore` apply only to a `ready` or `cancelled` turn.
- A follow-up objective supersedes a `ready` turn.

## 7. Data

- **Conversations:** content-store collection `workbench`, contract `workbench/conversation` v1. Ids are `<principal key>.<conversation id>`, and listings use the principal's prefix. Each document holds its turns.
- **Projects:** declared data, `src/content/workbench-projects.json` (`content/workbench-projects` v1), with the generated enum `workbench-project-ids`. Creating and managing them in the app is coming soon (WD1). Moving a conversation records the project id.
- **Policy:** `src/policy/workbench.json` (`policy/workbench` v1) holds the OV3 entry (capability, namespace, input contract), the limits (W7), the poll and cache intervals, how long an admission may stay unsettled (`admittingMaxSeconds`), and the largest post read (`formBodyBytes`).
- **Copy:**
  - `src/content/workbench.json` (`content/workbench` v1): every string of the signed-in workbench, with one message per notice code.
  - `src/content/workbench-front-door.json` (`content/workbench-front-door` v1): the front door.

## 8. Contracts

New:
- `policy/workbench` v1.
- `content/workbench` v1, `content/workbench-front-door` v1, `content/workbench-projects` v1.
- `workbench/conversation` v1.
- `workbench/input/{objective, approve, cancel, restore, rename, move, pin, archive, delete}` v1.
- `query/workbench` v1, `workbench/view` v1, `workbench/state` v1.
- `external/sfx-api/{admission, admitted, run, output}` v1.
- `ui/workbench-hooks.json` and `ui/workbench-door-hooks.json`: data files under `ui/hooks` v2.

Changed:

| Contract | Change |
|---|---|
| `policy/sfx-api` v3 | `admitRun`, `readRun`, `readRunOutput`, with a `{runId}` path parameter and the idempotency header |
| `policy/access` v2 | Role `workbench` |
| `identity/view` v2 | The viewer's role list includes `workbench` |
| `policy/endpoints` v4 | `adminWorkbench`, under admin |
| `page-context` v8 | Each workbench view's data; the front door is a public page |
| `ui/hooks` v2 | One hooks file per client script |
| `observed/log-record` v3 | W9 |

## 9. Components and ownership

| Ring | Module | Owner |
|---|---|---|
| 0 | `src/sfx-api/client.js` (path parameters, the idempotency header), `src/lib/workbench-paths.js`, `src/server/router.js`, `src/app.js`, `src/views/layout.js` (`scripts`) | Foundation |
| 0 | `src/sfx-api/runs.js` (the three operations), `src/server/workbench/{store,service,admin}.js`, `test/helpers/sfx-api-fake.js` (run routes), `test/helpers/workbench-admin.js` | Agent A, **engine** |
| 1–2 | `src/views/pages/workbench-*.js`, `src/views/workbench/*.js`, `public/css/workbench.css`, `public/js/workbench.js`, `contracts/ui/workbench-hooks.json`, `src/content/workbench.json` (+ its contract) | Agent B, **workbench UI** |
| 1–2 | `src/views/pages/workbench.js` (front door), `src/content/workbench-front-door.json` (+ contract), `public/js/workbench-door.js`, `contracts/ui/workbench-door-hooks.json`, `src/content/navigation.json`, sign-in landing (`src/server/sign-in.js`), `test/helpers/workbench-public.js`, docs | Agent C, **front door and identity** |

The interfaces between agents are contracts:
- Views render `ctx.data` exactly as `workbench/view` defines it.
- Every form posts the fields its `workbench/input/*` contract names.
- The state endpoint answers `workbench/state`.

**Form conventions.** The crawls find forms the way a person does, by action and fields (`test/helpers/workbench-forms.js`). Every view keeps them. The foundation's `src/views/workbench/stub.js` renders them all.
- Every post: `method="post"`, its action (`src/lib/workbench-paths.js`), `data-intent="<intent>"`, and hidden `_token` and `intent` fields.
- Approve, cancel and restore: also `data-turn="<turnId>"` and a hidden `turn` field.
- One move form per target: `data-project="<id|none>"` and a hidden `project` field.
- Pin and archive post to the conversation's path, with a hidden `pinned` or `archived` field (`true` or `false`).
- Delete: rendered only with `?confirm=delete`, with a hidden `confirm` field `delete`. The menu's Delete links there; a script may confirm in a dialog instead.
- The objective composer: a textarea named `objective`. On a project page it also has a hidden `project` field.
- A notice's Undo: `data-undo`, posting the undo intent with its field (`project`, `pinned` or `archived`).
- A running conversation renders `data-wb-poll="<state path>"` and `data-wb-poll-seconds`, for the script that polls.

## 10. Checks

The testing policy holds: contracts are the authority, and a new check needs the owner's approval. The workbench is covered by the contract suite's crawls, through hook files driven against the fake API:
- page contexts against `page-context` v8;
- every post against its input contract;
- every redirect's query against `query/workbench`;
- every stored conversation against `workbench/conversation`;
- every state answer against `workbench/state`;
- every log line.

Guard extensions, **pending owner approval** (registered in [testing.md](testing.md)):
- G3: the workbench's posts refuse cross-origin, cross-site, origin-less, tokenless, forged and other-viewer posts; nothing is stored or changed and no run is admitted (`security.test.js`).
- G7: the front door's composer sends no field, so an objective never reaches a URL (W9).
- G11: a workbench viewer proposes, approves and polls under the credential checks; the bearer reaches the run calls only in `Authorization` (W3).
- G12: rendering `/workbench` makes no API call (W8).
- G13: `/workbench` is also identical with a break-glass session (W8). With and without a SideFX session is already covered: it is a registered page.

The workbench crawl (`test/helpers/workbench-admin.js`) asserts the states it reaches, as the editor and readings crawls do: nothing is admitted without an approval (W1), two approvals of one turn admit one run (W2), another person's conversation and state answer 404 (W6), and the limits hold (W7).

## 11. Known gaps

- The admission and read shapes are from sfx-platform's sources and retained evidence, not yet read with the website's own call (section 2). The first production run is that check.
- A lost answer leaves an `uncertain` turn, and the person decides whether to run again. (2026-11-12: sfx-api's sources show the live admission replays a key it has seen, without comparing the input; the workbench still never re-sends, and a retry with the same key waits for the live evidence of P0.2(h): [gcp-integration-plan.md](gcp-integration-plan.md) GD13 and section 5.1.)
- A follow-up starts a new OV3 run. Passing OV3's `conversationId` to continue the estate's conversation waits on a published input contract that accepts it.
- Live progress is the run state, polled. Streaming the run's events (`/events/stream`) is a later step.
- The hourly admission count comes from stored turns, so deleting a conversation forgets its admissions.
- A run the API keeps answering 404 for, or that never ends, stays `running`, shown as unavailable, and its page keeps polling. There is no "lost" phase; the person can delete the conversation.
- The run-read and catalog caches are per process (one instance today).
- If an admission's outcome can't be recorded (the conversation was deleted during the call), its only trace is a warning log line with the run id.
- Archived conversations count toward the conversation limit, because W7 bounds what is stored.
