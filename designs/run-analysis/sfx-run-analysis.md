# SideFX Run Analysis

Design commission for sfx-website · 8 December 2026

Give an engineer the entire SFX identity database, the ability to execute capabilities, and the evidence to explain any individual attempt down to a source row. Everything works with the model disconnected. An engineer can start with a time, a fragment of output, a SQL query, a capability, an agent session or a disputed statement.

**The defining interaction** is to select any fact on a circuit, see the exact record behind it, open the query that produced it, change the joins, and follow any returned run back onto its own circuit. Keep every tab and selection throughout.

## What the website already gives us

Reviewed [sfx-website at 21408921b](https://github.com/BPMSoftwareSolutions/sfx-website/tree/21408921b). These observations describe that revision. The remainder is the requested design.

- [Workbench Runs](https://github.com/BPMSoftwareSolutions/sfx-website/blob/21408921b/src/server/workbench/runs.js) assembles the listing from the person's turns and kept accounts. A known ID opens deeper reads. A run with no local conversation can escape discovery. Replace that listing source with database-wide discovery. Keep My runs as a saved filter.
- Preserve the existing separation of store state, business outcome and retained evidence. Reuse readRun, readRunOutput, readRunEvents and readRetainedRun where applicable. The event reader verifies chunk digests. The call reconstruction in src/lib/run-calls.js associates calls with invoking cells and parent calls. Expose those relationships.
- [Circuit Maintenance](https://github.com/BPMSoftwareSolutions/sfx-website/tree/21408921b/designs/circuit-maintenance) keeps the path lit while a lens opens beneath the selected part. Carry that interaction into historical execution. Commit 6289152f3 establishes whole declarations through the API catalogue. a47ca2de7 captures missing support as needs. aebfe6287 pairs the guided SEJ tree with editable source. Apply that same guided/source relationship to queries and run inputs.
- The [agent demonstration](https://github.com/BPMSoftwareSolutions/sfx-website/commit/21408921b) reports five ask-model runs in assess-dividend-safety across Choose, Look and Specify. Use this as a session investigation. Show the actual run identities, rejected drafts, findings, corrections and accepted blueprint where recorded. Keep blueprint approval distinct from execution of the resulting capability.

The companion HTML illustrates navigation using invented records. Physical identity schema, production command coverage and live data have not been verified. Object names in the example are illustrative. Discover the actual objects for the repository design.

## Design delivery

Create designs/run-analysis/ with index.html for review, prototype.html for the working design, local assets, reproducible fixtures, playable scenes, checks, README and a needs register. Keep design work there. Follow the repository's current design rules. The later build integrates one Run Analysis workspace into Workbench. Existing Runs links open the equivalent view there. Avoid maintaining two inspectors.

Offer **Analyze runs** on a capability, scenario, provider, operation, outcome, agent round and maintenance trial. Pass the selected identity as a visible removable filter. Offer **New run** beside it. From analysis, return to the exact maintenance lens with the investigation intact. Global entry opens All history. Direct links restore the investigation, including the selected occurrence.

### Desktop composition

At 1600 × 1000 use a compact connection strip, document tabs, command bar, resizable object tree on the left, main editor above results, and a collapsible evidence inspector on the right. Start near 250 px left and 360 px right. Maximize any pane, split horizontally or vertically, detach a tab to another window, and restore layouts. The bottom strip shows database, session, transaction state, display zone, capture time, rows returned and completeness. A narrow display switches between the same panes while preserving context.

Reuse Circuit Maintenance typography, controls, light and dark tokens. Gold input, blue execution, violet provider, magenta model, green outcome, red failure, amber unmatched, cyan observation. Pair color with labels. Use aligned timestamps, monospace identifiers, sticky headers, copyable full values and adjustable row density. Let the engineer devote the entire window to SQL, a grid or the circuit. Open on useful records. Keep summary charts collapsible.

Support command palette, keyboard traversal, accessible focus, named splitters, context menus, column search and persistent tabs. F5 executes SQL in the focused editor, Ctrl+E also executes, Alt+Break cancels, Ctrl+R toggles results in SQL context. Show shortcuts on commands. Preserve unsaved text and distinguish each result's executed text from subsequent edits.

## 1 · Run Explorer

The first viewport answers what ran, when, where, on whose behalf, how far it got and what came back. Default grain is one row per run across all actors, origins, capabilities, versions and ages. Include orphaned, active, incomplete, archived where retained, failed and unknown records. Offer separate grains for requests, attempts, calls, events, receipts and sessions. A rejected request can exist without a run ID. Make it discoverable.

- Search any ID directly across the full database. Paste multiple IDs or a receipt digest. Search text and JSON paths in requests, outputs, errors and evidence. Traverse parent, child, retry, session, correlation and causation links in either direction. Mark inferred links and expose the matching rule.
- Choose requested, admitted, started, ended, observed, persisted or interval overlap. Support absolute instants, open ends, rolling intervals, recurring local hours, weekdays, offsets and database precision. Display UTC alongside local time on demand. Resolve ambiguous local times by offset. Use inclusive start and exclusive end. Overlap includes still-open runs and identifies unknown end separately. Freeze relative filters to exact instants for sharing.
- Combine nested AND, OR, exclusion, ranges, sets, null, absent, text, patterns and custom predicates. Filter by environment, principal, agent, harness, model, provider, kernel, release, digest, scenario, event, operation, outcome, refusal, evidence coverage, duration, cost, token count and arbitrary discovered fields. Save parameters and column layouts.
- Start with time, ID, origin, capability/version, state, outcome, evidence, elapsed and last event. Pin, reorder, sort by multiple keys, group, pivot, derive columns and filter from any cell. Select all matching across pages. Show distinct runs and expanded rows separately after joins.
- Query the entire matching population. Virtualize rendering, stream results and use stable continuation with a unique tie-breaker. No mandatory date, implicit owner predicate, hidden TOP, sampling, maximum history, fixed comparison count or export ceiling. Show exact totals when computed, pending otherwise. Separate rows loaded from rows matched. Freeze membership for reproducible paging or follow live arrivals without moving the selected row.
- Open selected records in tabs, compare, aggregate, fork, copy IDs, save a cohort, export, or **Open as SQL** with exact predicates, parameters and links back to the originating view.

## 2 · Run Inspector and flight recorder

Keep run ID, attempt, source environment, declaration digest, start/end, elapsed, store state, outcome and evidence visible. Show requested → admitted → dispatched → observed → persisted → fulfilled as independently evidenced milestones where applicable. A transport response alone establishes only what it actually reports.

Offer synchronized Circuit, Waterfall, Calls, Events, Documents and Raw rows. Selection follows the exact occurrence across every representation.

- Draw the historical declaration with observed calls lit. Distinguish declared, observed, explicitly skipped, refused and unknown. Preserve repeated calls and attempts. Show unmatched evidence beside the drawing. If the historical declaration is missing, show the observed tree and allow a separately labeled current overlay.
- Scrub, play, pause, step by cursor, jump to first refusal, last observation or next difference. Zoom from whole session to an individual call. Show queue, execution, provider, persistence and unaccounted time where measurable. Show overlaps, clock source, timestamp precision and event order independently. Preserve same-time events. Calculate exclusive time using the union of covered child intervals.
- The lens below a cell exposes declared obligation, actual input, resolved values, SEJ expression and operands where retained, emitted event, provider request/response, selected outcome, signal, exception and linked receipts. Switch tree, text, bytes and diff. Follow a value from output pointer through transformations to its source.
- Show original payload, source object and key, cursor, pointer, recorded and retrieved times, digest, verification method and result. Distinguish stored digest from independently recomputed digest. Open related rows, copy a citation or generate editable SQL. Expose missing chunks, decode failures, conflicting records and unread sources individually.
- Live follow resumes from the last observed cursor after reconnect. Deduplicate by source identity. Show late arrivals, gaps, last successful read and current connection independently of run state. Freeze a point in time while capture continues.

## 3 · Check a claim

Open beside any run, request or query. Paste a model statement or select its exact message from an agent round. Record speaker, session, round, timestamp, referenced IDs and the precise assertion. Split compound statements into separately testable propositions. Manual investigation is fully functional.

For “the run was locked” identify which resource, which attempt, which mechanism, and which interval. Offer application lease, admission refusal, SQL blocking, deadlock, timeout, provider refusal and no submission as independent lines of inquiry. Show the last proven transition and the next expected observation. Put raw records one click away.

| Finding | What the engineer sees |
|---|---|
| Supported | A matching denial identifies attempt, resource, holder and time. Link the refusal and ownership evidence. |
| Contradicted | The claim says the provider was never reached. A matching response proves it was reached. The denial belongs to another attempt. |
| Unresolved | No historical wait evidence covers the interval. Show exactly which sources were queried and which were unavailable. |
| Conflicting evidence | Matching sources disagree. Present both, with their clocks and identities. |

A later success does not disprove an earlier wait. An empty result establishes absence only within its demonstrated coverage. A current lock snapshot cannot reconstruct yesterday. Keep the original claim, corrections, engineer findings and subsequent evidence as separate timestamped entries. Show any automated finding's exact predicate and evidence. Allow independent review and revision.

**Blocking detail** opens a time-aligned chain of waiter → resource → holder. Show engine session/request IDs, wait type, duration, statement, transaction age, resource and lock modes, lease owner, acquisition, renewal, expiry, release, deadlock victim and graph where available. Distinguish database locks from application leases. Expose the correlation joining a run to a database session. Allow live capture, saved snapshots, interval comparison and session actions with resulting engine messages. Record historical capture coverage explicitly.

**Across claims**, group by model, harness, version, capability and claim type. Count supported, contradicted, unresolved and conflicting separately. Drill from each count to its exact population. Keep unreviewed claims visible. This makes repeated unsupported blocker reports measurable.

## 4 · Identity SQL Studio

Provide full database command access through the SideFX API catalogue. The engineer owns the statement, target and session. Every database object is addressable independent of whether a run relationship is known. A blank tab starts with no inherited predicate. Opening from a view shows every inherited predicate in editable source.

- Object Explorer discovers databases, schemas, tables, views, columns, types, keys, indexes, constraints, synonyms, routines, triggers, dependencies, definitions, catalogs and system views. Search names or definitions, inspect relationships, refresh metadata, script objects, edit rows by key and open related data.
- Provide unrestricted native SQL text, selected text or whole batches, parameters, variables, temporary objects, procedures, DDL, DML, administrative commands and engine diagnostics. Support client batch separators, multiple results, messages, row counts and exact error positions. Include completion, formatting, snippets, search/replace, line numbers, query history, files and named scripts.
- Each editor exposes the underlying session ID. Open independent sessions or attach tabs to the same session. Preserve temporary tables, settings and transactions across executions. Show isolation, transaction depth, affected rows, begin, commit, rollback, savepoints, cancellation and connection loss. On session replacement show the new identity and reconcile uncertain outcomes.
- Offer estimated and actual plans, operator details, estimates versus actuals, timing, reads, waits, blocking, statistics and plan comparison. Link engine diagnostics to the relevant query execution. Configure execution timeout and streaming explicitly, including no application timeout.
- Draw joins from metadata or arbitrary expressions. Support aliases, self joins, all join kinds, APPLY, CTEs, subqueries, unions, window functions, aggregates, JSON expansion and custom predicates. Show cardinality and missing matches. The visual editor and SQL share one document. Preserve arbitrary SQL verbatim when the diagram can represent only part of it. Keep execution available.
- Return every result set in grid, text or file form. Inspect large cells in full. Copy with headers, export the complete stream, save parameters and pin a result snapshot. Map any returned column or composite key to a run, attempt, event or receipt. Preserve duplicate rows. Open a query with no run columns just as easily.
- Keep executed text, bindings, target, session, time, messages, result identity and completeness together. Support CSV, JSON, JSONL and Parquet plus SQL scripts and evidence bundles. Distinguish exporting a captured result from executing again.

**Required join demonstration.** Start with all requests in an interval. Left join admissions, runs, attempts and lease observations. Retain requests with no admission. Expand events in another tab. Show how multiple receipts multiply rows, then aggregate by distinct attempt. Change the join by hand, run the selection, inspect the plan and open a returned attempt on its circuit.

## 5 · Create, control and repeat runs

Enter from anywhere. Start blank, choose an existing capability across the complete catalogue, import a request, fork a historical run, or bind query rows to inputs. Search namespace, identity, version and provider. Show the full declaration and contracts alongside the form and editable JSON.

1. Select environment, capability revision, input, bindings, provider pins, kernel, model, harness, execution policy and correlation. Show inherited values, overrides, resolved digests and differences from the source. Preserve unknown historical values explicitly.
2. Preview the exact request, declared circuit, expected obligations and evidence to capture. Save a parameterized recipe. Allow direct execution without an agent conversation.
3. Submit through the catalogue. Immediately display request identity and admission evidence. Follow the same request through refusal, uncertain response or assigned run ID. Reconnect by request identity. A deliberate new submission gets its own identity.
4. Open the live inspector. Offer cancel, stop, pause, resume, retry and execution from a selected checkpoint. Show command requested, acknowledged and observed effect separately. Surface required checkpoint state and captured dependencies. Record source lineage and partial effects.
5. Return directly to Compare with the source pinned. Keep historical evidence intact.

Make the action explicit. **Play recording** moves the evidence cursor. **Replay captured inputs and responses** evaluates against retained material and identifies missing dependencies. **Run pinned revision** invokes the recorded configuration live. **Fork and run** makes selected changes. **Run current** resolves today's declaration. Show provider contact and resulting identities for each mode.

For experiments, map a result set or uploaded cases to the contract. Vary any input, version, provider, kernel, harness or model. Set repetitions, scheduling, concurrency, order and stop conditions. Preview the expanded population and exact requests. Track each admission and result independently. Resume a subset, inspect partial completion and compare distributions. No fixed case count.

## 6 · Compare and Analyze

Pin any number of runs or cohorts. Choose a baseline. Align by scenario identity, invoking operation, parent path, occurrence and attempt. Expose match keys, ambiguity and manual pairing. Show added, removed, reordered and unmatched observations. Offer synchronized circuits, waterfalls, source documents, JSON pointers and a sortable difference grid.

Separate first configuration difference, first observed execution divergence and first different business outcome. Selecting a difference opens both source records. Show absolute and percentage deltas, denominators and missing observations. Preserve raw values alongside optional normalization. Never infer causality from ordering alone.

Analyze the entire selected population by time bucket, capability revision, provider, model, kernel, actor, outcome or arbitrary SQL expression. Show throughput, concurrency, p50/p95/p99, wait share, retries, refusal rate, tokens, cost, evidence coverage and outcome distributions where measurable. Expose units, formula, grain, sample count, missing count and source query. Brush a time interval, pivot a dimension, open every contributing row and launch a controlled comparison from that selection.

## Investigation persistence and platform boundary

Save a named investigation containing tabs, layout, selections, exact SQL, parameters, filters, frozen membership or live query, captures, comparisons, claims and notes. Reopen or share a deep link. Export a portable evidence package with original records, source keys, timestamps, digests, query receipts, findings and gaps. A fresh execution is a new observation. Preserve the earlier snapshot.

Keep the API catalogue and consumer identity database independent. The website submits declared capabilities through the existing narrow API. The identity database is the selected target. SQL text, session handles and query parameters travel as data. The catalogue owns the operations and their contracts. The language kernel translates. Database semantics stay with the engine. No browser-side SQL policy, hardcoded object inventory or model mediation.

Inventory the following against actual contracts. Record each missing operation or field as a named backend need with its triggering screen, request, expected response, evidence and acceptance scene. Draw the complete target interaction in the design.

| Operation family | Required return |
|---|---|
| Discover and search | Full metadata, stable source keys, complete population, continuation and coverage |
| Execute database session commands | Session identity, streams, messages, plans, transaction state and cancellation receipts |
| Resolve historical evidence | Declaration by digest, calls, raw records, ordering, source pointers and integrity |
| Capture diagnostics | Time-bounded waits, locks, leases, correlation, capture intervals and gaps |
| Submit and control execution | Request, admission, run, attempt, lineage, control acknowledgment and observed effect |
| Save and reproduce | Frozen results, recipes, investigation versions, manifests and exports |

## Playable review scenes and acceptance

Each scene starts with an engineer's question, runs through working controls and ends on inspectable evidence. Label live reads, captured records and synthetic examples at their source. Publish fixture provenance and checks beside the review page.

1. **Find the invisible run.** Discover an old run by another actor with no local conversation. Filter to a subsecond window, switch zones, clear scope and retrieve the same ID. Page across tied timestamps while new records arrive. Match the complete export against independent database counts.
2. **Challenge the blocker.** R103 has a lease denial. R104 reached its provider. Find the wrong attribution, then investigate an earlier possible wait with missing telemetry. Demonstrate all three findings and a conflicting source. Export citations.
3. **Follow the authoring agent.** Open assess-dividend-safety, expand the five reported model runs, follow each available round to its inputs, findings and revisions. Account for missing links. Show exactly where authoring ended and whether execution began.
4. **Work like SSMS.** Discover an object absent from the run model. Write a custom join. Execute selected SQL, inspect multiple results and a plan, carry a temp table across batches, demonstrate independent sessions, change fixture data in a transaction and roll it back. Open a result on the circuit.
5. **Recover an uncertain submission.** Lose the response, retrieve the original admission by correlation and attach to its live run. Show an actual refusal separately. Reconnect without duplicating events or execution.
6. **Explain a regression.** Start at a p95 increase, drill to contributors, align the same operation across revisions, inspect its provider evidence, fork with one changed binding, execute and compare. Show what changed and what remains unexplained.
7. **Prove portability.** Reopen the investigation in a fresh workspace. Reproduce every cited row from the frozen package. Rerun the query against changed data and display both observations.

Approve the design when an engineer can complete these investigations without asking a model what happened, leaving SideFX for a database console, or losing the original evidence. The build handoff includes screen states, interaction checks, actual contract mappings, outstanding needs and a trace from each scene to its proof.
