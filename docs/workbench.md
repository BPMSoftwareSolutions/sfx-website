# The agentic workbench

People state an **objective**. Once they approve it, **OV3**, the SideFX estate's objective entry, pursues it with their own SideFX session, and the workbench shows what happened: the run, its turns and its outcome, as the estate answered them. Conversations are kept, renamed, pinned, archived, deleted and moved into projects, in an interface shaped like a chat assistant.

- The public front door is `/workbench`: the same page for every visitor.
- The workbench itself is `/admin/workbench`, for people whose access includes the `workbench` role. Signing in lands there.

Plan, decisions and invariants: [workbench-plan.md](workbench-plan.md) (WD1–WD6, W1–W9). Design: [designs/agentic-workbench/](../designs/agentic-workbench/index.html). Sign-in: [identity.md](identity.md). Architecture rules: [README](../README.md#architecture-rules) and [architecture.md](architecture.md).

## Rings

| Ring | What | Where |
|---|---|---|
| 0 Invariants | The run client (admit once, never retried; read a run and its output, validated by their contracts); the conversation store, keyed by the signed-in person's principal; the service (the turn lifecycle, conditional writes, limits, run-read and catalog caches); every route and its post pipeline; the paths | `src/sfx-api/runs.js`, `src/server/workbench/{store,service,view,admin}.js`, `src/lib/workbench-paths.js`, `src/app.js` |
| 1 Contracts | `workbench/*` covers stored conversations and outcome views, display data, state and posts. Other contracts cover policy, run calls, query parameters, copy and projects, page context and client hooks | `contracts/` |
| 2 Variability | The views, the stylesheets, the client scripts, the copy and the declared projects | `src/views/pages/workbench*.js`, `src/views/workbench/`, `public/css/workbench*.css`, `public/js/workbench*.js`, `src/content/workbench*.json` |

## Who can use it

| Viewer | What they get |
|---|---|
| A SideFX identity whose access (`src/policy/access.json`) includes `workbench` | Their own conversations and runs. Sign-in lands on the workbench |
| A SideFX identity with `workbench` and `views` | Manages shared outcome views and previews them with their own retained outcomes |
| A SideFX identity without the role | 403, like any admin surface their roles don't include |
| Break-glass | The workbench opens, but nothing can run: it has no SideFX session to run as (W3). Runs show as needing a SideFX sign-in |
| Anyone, with SideFX sign-in off | No runs: the workbench says the network is disabled |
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

1. **Propose.** An objective starts a conversation, or adds a follow-up to one. Its turn is `ready`: nothing runs. A follow-up supersedes a turn still waiting for approval.
2. **Approve.** The approval card shows exactly what will run. Approving writes `admitting` with a conditional write, then makes the one admission: `POST /sfx/v1/runs` with the person's bearer and a fresh idempotency key (W1–W3). A second approval of the same turn loses the conditional write and admits nothing.
3. **The answer decides the phase.**
   - A run id: `running`.
   - A 4xx refusal: `refused`, with its status and code.
   - No answer, a 5xx, or an answer outside its contract: `uncertain`. The run may exist, so the workbench never claims either way, and never retries; the person decides whether to run again.
   - A 401 (their API session ended) or a body its contract refuses (nothing sent): back to `ready`.
   - Still `admitting` after `admittingMaxSeconds` (the server restarted during the call): `uncertain`, reason `timeout`. An answer that arrives later is still taken.
4. **Running.** The open conversation polls its state answer (`/admin/workbench/c/{id}/state`) every `pollSeconds`. The server reads the run at most once per `stateCacheSeconds`, with one read in flight per run, however many pages poll it. A read that fails shows as unavailable; the turn stays `running`.
5. **Finished.** When the run ends, its output is read once, and a bounded snapshot is kept with the run id, the SHA-256 of the answer's bytes and when it was read (W5): OV3's disposition, fulfillment, reply and turns. Past turns render from the store and never call the API.

`cancel` and `restore` apply to a turn waiting for approval. A conversation is busy while a turn is `admitting` or `running`.

## The interface

The design's layout, built on real data (WD6): nothing is simulated, and what isn't built yet says "coming soon".

- **Rail:** the workbench's destinations (new objective, projects, capability groups, the OV3 network, archived), the sidebar toggle, keyboard shortcuts and the account.
- **Sidebar:** New objective and Search. Then Pinned conversations, each project with its conversations, and the rest under Conversations, grouped Today, Yesterday, Previous 7 days and Older. Each row's menu renames, moves to a project, pins, archives or deletes it. With a mouse, a row can also be dragged onto a project. The account menu at the foot has Sign out.
- **Top bar:** the project and conversation title as a breadcrumb, the conversation's menu, and the OV3 pill: the SideFX API's last known state, never a live probe.
- **A conversation:** each objective, then OV3's card for its turn.
  - `ready`: the proposed workplan. It shows the objective, the objective entry and who it runs as, with Approve and run, Edit and Cancel. There is no estimate (WD3).
  - `running`: the run state as the API answered it, when it was approved and admitted, the elapsed time and the run id.
  - `completed` and `failed` show the run state, fulfillment, disposition, pursuit, steps and provenance. The answer below the run card renders as Markdown or a structured outcome. Structured answers have View and Data tabs.
  - `refused`, `uncertain` ("the run may exist"), `cancelled` (with Restore) and `superseded`, each saying what happened.
- **Composer:** Enter sends and Shift+Enter adds a line. The `+` menu (capability groups, files) and dictation are coming soon. The OV3 chip opens the network page.
- **Notices** appear as toasts. A move, pin or archive offers Undo.
- **Keyboard:** Ctrl+K (⌘K on a Mac) searches and jumps (the command palette), Ctrl+Shift+O starts a new objective, Ctrl+Shift+S opens or closes the sidebar, `/` focuses the composer, Ctrl+/ lists the shortcuts, and Esc closes a menu or dialog. Menus move with the arrow keys.
- **Phones:** the sidebar becomes a drawer behind the top bar's menu button.
- **Without scripts:** every action is a link or a form post. Menus are disclosures, and the delete confirmation is a page (`?confirm=delete`). The script (`public/js/workbench.js`) only enhances. It floats menus, runs the palette, shortcuts, drawer and drag, polls a running turn, and restores the front door's draft. It uses exactly the hooks `contracts/ui/workbench-hooks.json` declares.

## Routes

Every route is under `/admin/workbench`, behind the admin gate with role `workbench`, and is built by `src/lib/workbench-paths.js`.

| Path | Methods | What |
|---|---|---|
| `/admin/workbench` | GET, POST | A new objective. POST `objective` starts a conversation (303 to it) |
| `/admin/workbench/c/{id}` | GET, POST | A conversation. POST intents: `objective` (a follow-up), `approve`, `cancel`, `restore`, `rename`, `move`, `pin`, `archive`, `delete` |
| `/admin/workbench/c/{id}/state` | GET | JSON `workbench/state`, which the page polls while a turn is in flight |
| `/admin/workbench/p/{project}` | GET, POST | A project's conversations. POST `objective` starts a conversation in the project |
| `/admin/workbench/projects` | GET | The declared projects (managing them here is coming soon) |
| `/admin/workbench/capabilities` | GET | Capability groups (coming soon) |
| `/admin/workbench/network` | GET | The OV3 entry, the circuit catalog (read with the person's bearer, cached per person for `catalogCacheSeconds`), the client's last outcome, recent runs |
| `/admin/workbench/network/views` | GET | Shared outcome views and contracts seen in the editor's own runs. Requires `views` |
| `/admin/workbench/network/views/{contractId}` | GET, POST | Draft editor, server-rendered preview, save, publish, restore and archive. Requires `views` |
| `/admin/workbench/network/views/{contractId}/history[/{revision}]` | GET | Revision history or a single revision. Requires `views` |
| `/admin/workbench/archived` | GET | Archived conversations, with Restore |

**Posts** go through the editor's pipeline, in order: same-origin → content type → body limit (`formBodyBytes`) → a signed form token bound to the viewer → the post's input contract → the service. A refusal is 403, 415, 413 or 400 and changes nothing.

**Answers:**
- A change: 303 with `?notice=` (`query/workbench`). A move also carries `from`, and pin, archive and move notices offer Undo as a one-click post.
- A composer error re-renders the page with the objective kept: 422 (empty, too long, a limit), or 409 (busy, or a follow-up that lost a race).
- A form left open too long: the `expired` notice, and nothing is applied.
- An unknown conversation and another person's are both 404. A POST to a GET-only route is 405.

## Conversations and projects

**Conversations** are stored content: collection `workbench`, contract `workbench/conversation`, key `p<principal>.<conversation id>`. The key's prefix comes from the session, never the request, and a document whose own principal differs from its key is never returned (W6). Every change is a conditional write, so two tabs never overwrite each other. A conversation's title is its first objective, shortened. It is listed by its last activity: renaming, moving, pinning and archiving don't reorder the list.

**Projects** are declared data: `src/content/workbench-projects.json` (name, color). Moving a conversation records the project's id. Adding a project is a data edit and a deploy until managing projects in the app lands (coming soon, WD1).

**Limits** (`src/policy/workbench.json`, W7):

| Limit | Value |
|---|---|
| Objective length | 4,000 characters |
| Title length | 80 characters |
| Conversations per person, archived ones included | 200 |
| Objectives per conversation | 20 |
| Runs admitted per hour | 30 |
| Kept from a finished run | 64,000 characters each for the reply and summary, 60 steps, and reasons of 400 characters. `replyOmitted` counts the characters removed from a clipped reply |

## Outcome views

The workbench looks up a published view by the exact `contractId` in the retained answer. A published view applies to past turns as well as future ones. The card names the revision it used. Answers without a compatible declaration show a generic structured view, with the exact JSON data available in the Data tab. A binding mismatch names its pointer and the view revision.

The Views tab supports editing, checking, publishing and restoring declarations. Saves and restores create drafts. Publication applies the draft, and archive removes it from delivery. A preview uses the editor's retained outcomes and runs the same renderer as a conversation. Document blocks show artifact metadata until the SideFX API publishes the run-scoped read described in the plan. [Outcome views plan](outcome-views-plan.md)

## Logs and privacy

- Workbench logs carry operational metadata such as conversation, turn and run ids. `observed/log-record` v4 excludes objectives, replies, view labels and bound values. The contract crawl checks the emitted records.
- Workbench pages are admin pages: `private, no-store` and `noindex`, and robots.txt disallows `/admin`.
- The bearer stays in the sealed session cookie. It reaches the API only in `Authorization`, and never a page, a URL, a log or the state answer (G11).

## Checks

The contract suite's crawls cover the workbench (`test/helpers/workbench-admin.js`, `workbench-public.js`, `workbench-views.js`): every page's data, every post, every redirect's query, every stored conversation, every state answer, every run call and every log line, against their contracts. The workbench crawl also asserts W1 (nothing admitted without an approval), W2 (two approvals of one turn admit one run), W6 (another person's conversation answers 404) and the limits. The guard extensions for the workbench are pending the owner's approval; [testing.md](testing.md) lists them.

## Known gaps

- The run shapes come from sfx-platform's sources and retained runs, not yet from a call the website made itself. The first production run is that check: an answer outside its contract shows as unavailable, never partly used.
- The API doesn't honor idempotency keys yet, so a lost answer leaves an `uncertain` turn.
- A follow-up starts a new OV3 run; continuing OV3's own conversation waits on an input contract that accepts its id.
- Progress is the run state, polled. Streaming the run's events is a later step.
- A run the API keeps answering 404 for, or that never ends, stays `running` and its page keeps polling. The person can delete the conversation.
- The hourly admission count comes from stored turns, so deleting a conversation forgets its admissions. The caches are per process (one instance today).
