# Authoring in the API capability catalogue, autonomous OV3, and an estate that only stores

## The API capability catalogue authors; the estate only stores

**Owner decision, 2026-12-07. It supersedes every statement below that puts authoring in the estate or in the consumer.** The owner: “the objective is not to rely on 'estate writers' to do the authoring. The objective is to rely on the API's capability catalogue to do the authoring. We want to move away from depending on the consumer's estate to do authoring on its own surface (high-change surface).” And: “We no longer want the consumer application to use the consumer's estate capabilities to alter its own estate. That creates a recursive pattern in a high change surface, which is risky. It causes a risk of breaking the engineering process. The engineering process belongs in a stable surface (API capability catalogue).” Asked where an authored declaration lands: “Option (a): the estate only stores, the catalogue composes.”

- **The engineering process is the catalogue's.** These are all capabilities in the API's capability catalogue:
  - compiling and validating a declaration;
  - composing it whole: contract schemas, scenarios, port bindings, outcomes and what selects each, envelope, topology, interface, feature, MCP flag, inquiries, label and debt classification;
  - minting its digests and checking its completeness;
  - trying it under a candidate, verifying it, retiring it, and re-pinning what depends on it.

  Each is published by its digest, proven by its fixtures before it is activated, and admitted through `POST /sfx/v1/runs` like any capability. No route is added, so the [Host API boundary](sfx-api-foundation-boundary.md) holds.
- **The estate only stores.** It keeps one narrow, versioned persistence contract. That contract stores a finished declaration as given, against its expected digest, and returns it by its digest. It holds no authoring logic. The estate database still owns declarations, and runs still read them there.
- **Nothing alters the estate through the estate.** No one authors through the estate's own writers, declared-change kinds or DSL builder: not OV3, not a person, and not the consumer. Those leave the authoring path as the catalogue's capabilities replace them. Until then they are migration debt, never the pattern a design, plan or build reaches for.
- **The consumer's direct declaration leaves with them.** It was built on 2026-11-17 (below) and ran the estate's own compiler and writer, which is the same recursion. The requirement it met, authoring without depending on the estate, is now the catalogue's: the catalogue composes without the estate and only lands the result there. The consumer admits the catalogue's authoring capabilities like any client, and authors nothing itself.
- **OV3 still authors autonomously**, through the catalogue's authoring capabilities, under the same qualified contracts. The sections below keep their rules on stages, plans, acceptance and evidence. Where they name the estate or the consumer as the author, read the catalogue.

The review that measured the gap is sfx-embody's `docs/research/maintenance-authoring-review` (commit `790261f`). It lists every authoring service the estate's lineage ran, level by level, for a capability and for a provider's pin chain. That list is the specification of the services the catalogue takes over.

**Owner decisions: 2026-11-14, 2026-11-15 and 2026-11-17. Status: governing product requirement; flight-foundation implementation and qualification are open.** This is the authoritative decision for authoring-flight ownership, composition, execution semantics and autonomous operation. Read it before changing authoring, flight planning, OV3 integration, composition profiles or their acceptance contracts.

The owner identified authoring as a critical product foundation: the application must stand alone, OV3 must operate the authoring network without depending on a frontier model, and the high-change estate must not inadvertently change the process by which deterministic capabilities are created. This decision extends the [consumer stability contract](consumer-stability-contract.md) and [authoring lifecycle](capability-authoring-lifecycle.md). It does not limit OV3 to proposing work for an external agent to finish.

**Owner clarification, 2026-11-15: OV3 and the estate are the primary authoring and repair path. The consumer is a disaster-recovery backup for estate repairs and outages that OV3 cannot yet fulfill. The consumer must never be bespoke: it uses generic, contract-driven mechanisms and the same qualified semantics, with capability identities, repair details, providers and outcome meanings supplied as declaration data. This supersedes consumer-primary ownership and a mandatory consumer-first delivery order.**

**Owner requirement, 2026-11-17:** “we need full ability to author a capability in the estate database without dependency on the estate itself.” This includes the estate's own writer being down: “Yes, DR is supposed to cover that as well.” **Built, and proven live on 2026-11-17.** The website signs in to the estate database (`src/lib/tds.js`: Entra or a SQL login), runs the estate's own compiler and writer, and reads the declaration back (`src/server/workbench/estate-database.js`). It declared `estate-database-direct-check` (version 5273231, ledger change 325B64D1-D228-4903-9930-7D1F0715613E, COMMITTED), and the composition proof: `generate-executive-financial-report-v5` (version 5273236, ledger change 48FD64E9-32F5-47A2-B5EE-04F7EA78E9FE, COMMITTED; source digest `sha256:072c400d80be70750d7841e3be1664a99f290a3ff4bfa32a10fd62db1c71754c`), binding the 15 capabilities of composition `mcie4vckvq7qu` (run `321bffd5`) as providers ([lifecycle, 2.7](composition-lifecycle.md#27-promote-the-consumer-declares-the-composition-as-a-capability)). Composition promotion ([lifecycle, 2.7](composition-lifecycle.md#27-promote-the-consumer-declares-the-composition-as-a-capability)) and the `/admin/workbench/declare` page use it: no turn, no OV3, no sfx-api call, no estate run. DR covers the estate's own writer being down only as far as the database and its procedures are up. If the database or its procedures are down, nothing can be declared here, and the answer says so (`promotion-unavailable`). The local build is not in production until the owner's push.

**Access from this machine is established (2026-11-17), so the owner stays out of the middle.** The az CLI identity `sjones@bpmsoftwaresolutions.com` holds Storage Blob Data Contributor on the content container (`https://sfxweb878efc24.blob.core.windows.net`, container `content`, key `compositions/p565de6d4ebcd408b935904d21dc62183.<id>.json`) and signs into the estate database (server `bpmsoftwaresolutions.database.windows.net`, database `sidefx`) with an Entra token (`https://database.windows.net/`). The website's own modules are the only path (`src/store` for blobs, `src/server/workbench/estate-database.js` for the database); no secret is stored in this repository.

Documentation is not executable enforcement. Existing authoring editors, successful capability invocations, a deployed consumer, an estate flight recorder or a passing historical suite do not establish this expanded invariant. The [implementation plan](authoring-conformance-plan.md#82-consumer-owned-flight-foundation) tracks the work. Historical implementation claims in linked documents retain their original scope.

**General composer purpose (owner clarification, 2026-11-15):** the [planned work invariant](architecture.md#3-target-model-invariant-core-variability-shell) applies to every foundational invariant OV3 uses for variable work. The flow is declared intent and authorization → deterministic retained flight plan → execution of that plan → landing with actual outcomes, evidence and deviations → governed promotion of qualifying work into a reusable workflow/composed capability → reuse in subsequent flights. Both primary operation and generic consumer DR follow it. Failed or unresolved flights retain their truthful landing state. Planning alone is not completion or promotion, and ad hoc calls cannot acquire planned-work status retrospectively. This is the capability composer's purpose; variable work is declared composition data, never bespoke consumer behavior.

## Implementation scope: the smallest composition invariant

### Frontier local work and model variability

**Flight foundation (owner decision, 2026-11-15):** every flight, authoring or not, is composed from a versioned foundation (open, step obligations, closed transitions, close) and a mission that carries only the flight's variability. The authoring flight is the foundation's `authoring` class. There are no fallbacks, alternate read paths, recovery routes or retries. The rules are in [Flights: foundation invariant, mission variability](architecture.md#flights-foundation-invariant-mission-variability).

**Owner clarification, 2026-11-15:** the retained plan → authorized execution → truthful landing process is the standard for all Frontier model work. Every local action supporting a flight belongs to that plan, including discovery, inline commands, scripts, drafts, generated artifacts, failed attempts and verification. Temporary location does not exempt work from accounting. Earlier untracked work is a disclosed deviation, never retrospectively relabeled as planned execution.

Use the tracked [flight-work/](../flight-work/README.md) directory in this consumer repository for working source, scripts, draft schemas and declarations, organized by flight and step. The same estate flight plan captures all execution steps, including local actions, inputs, outputs, locations and expected results. **Receipts, evidence and transactional data are stored in the identity database (`sfx-identity-database`), not on disk.** Existing API runs retain their evidence; additional local-work evidence uses existing identity run-evidence and flight-recording capabilities. The estate declaration store retains declared authority, not execution evidence. The flight references database run/artifact identities and digests. Verify retention before removing local evidence duplicates. New work outside scope requires a recorded successor plan before execution.

**The Frontier model is the executor of a Frontier flight.** It reads the approved plan snapshot, executes dependency-ordered steps through existing admitted estate capabilities and local coding tools, checks the declared acceptance before advancing, and lands the actual outcomes with database evidence and deviations. `begin-flight-recording` snapshots the plan and `complete-flight-recording` retains the Frontier response; neither executes or independently verifies local commands. Execution and verification remain the Frontier executor's responsibility. Beginning or closing a recording is not proof that the mission was fulfilled.

Frontier models, vendors and coding tools are variability. Their identities are record data; none defines the workflow, authority or acceptance. Reuse the existing estate plan, approval, execution and landing contracts. This directory requires no separate tracking framework, checker or runtime.

**Owner clarification, 2026-11-15:** implementation must remain simple and limited to the deterministic foundational invariant that streamlines flight-plan composition. The owner set a ten-minute total timebox for the current implementation task. That is a work constraint, not permission to weaken acceptance or claim unfinished work is complete.

Reuse the existing authoring grammar, schema evaluation, projection, revision storage, authorization, invocation and flight-execution machinery. Add only the missing generic composition mechanism and the contracts/shared observations that govern it. Every addition must address an observed composition gap and a required contract. Broader lifecycle, recovery, autonomy and scale requirements below describe obligations to preserve and integrate; they are not authorization to rebuild their existing owners.

Do not add speculative defensive conditionals, duplicate validation layers, catch-all recovery, compatibility shims, silent fallbacks, a replacement runtime, workflow language, scheduler, queue/recovery framework, provider framework or cloud provisioning. Required invalid-input and failure handling uses the existing contracted boundaries. If an actual defect prevents composition, make the smallest shared correction needed, with contract-derived evidence. No bespoke guardrails or unrelated hardening. Work that exceeds the agreed timebox is reported with its exact remaining gap, not silently expanded.

## 1. What must remain stable

The protected product capability is the complete authoring process: accepting a typed request, composing its flight, producing a candidate, checking it, executing proof, submitting it for admission, publishing its products and returning evidence that supports subsequent reuse. A changing estate must not be able to remove a required stage, insert arbitrary executable behavior, reinterpret a retained result or lower an acceptance rule.

| Layer | Owner and allowed contents | Prohibited authority |
|---|---|---|
| Ring 0 mechanisms | Shared generic composition, validation, binding, revision handling, retention and evidence acceptance; the consumer uses them for DR | Capability-, business-, SQL- or cloud-specific branches in the foundation |
| Ring 1 contracts | Versioned document and flight grammar, required stage obligations, transition semantics, supported inference roles, authorization requirements and qualification minimum, shared by primary operation and DR | An estate-selected schema replacing or weakening these rules |
| Ring 2 variation | Admitted declarations: candidate contents, compatible recipes, profiles, capability/provider bindings, schemas, view declarations and policy values within the foundation's contracts | Changing stage obligations, transition meaning, permissible effects or the verification minimum through a data edit |
| OV3 operation | Primary owner: discover, compose through the foundation, bind, initiate, supervise, resume, repair candidates within declared rules and return results under valid authorization | Inventing a workflow, granting itself authority, bypassing proof or silently changing an executing plan |
| Estate execution | Execute admitted capabilities, access providers, retain authoritative outcomes and make governed admission/publication decisions | Redefining qualified authoring semantics through an unqualified executor or declaration change |

OV3 and the estate operate the normal process without the consumer being in the execution path. The consumer retains generic local construction, inspection and contract enforcement for DR. It invokes repair effects through existing authorized estate mechanisms when those are available; it cannot repair an unavailable dependency by inventing an endpoint, executing SQL itself or manufacturing a receipt. The same qualified semantics apply to both paths. Authoring a capability is the exception: the consumer must be able to author it in the estate database without the estate (owner requirement, 2026-11-17, above).

“No workflow ownership” includes repair-specific behavior in the consumer. A composition canvas and DR composition remain generic projections, not a second workflow engine. The existing authoring stage grammar expresses shared lifecycle obligations; no capability identity, repair sequence or domain verdict is hard-coded into consumer behavior.

## 2. One qualified foundation, primary operation and DR

Qualification precedes reliance on a release; it does not make the consumer the primary runtime:

1. Maintain versioned shared contracts for authoring requests, flight composition, plans, execution records, evidence and acceptance.
2. Qualify the shared generic mechanisms through the existing schema-driven observation suite; maintain consumer compatibility for DR.
3. Produce a release record that identifies the exact foundation, contracts, implementation and qualification evidence.
4. Bind the qualified foundation through established estate mechanisms. Qualify its actual behavior against the same contracts and cases before OV3 relies on a new binding.
5. Let OV3 operate that admitted binding for normal authoring requests, with every flight retaining the foundation version it uses.

There is one normative implementation and contract source. An independently maintained consumer repair workflow is a fork, not a DR path. If deployment needs another executable form, it must be a reproducible release projection of that source with measured behavioral conformance. A consumer digest copied into an unrelated procedure's metadata proves nothing.

The estate declaration must identify the foundation release, grammar and contract digests, executable binding revision, supported profile/recipe revisions and qualification evidence. Execution must establish which binding actually ran. A mutable name or “latest” alias cannot substitute for those pins. Use the existing declaration, admission and evidence surfaces; this requirement does not authorize a new Host endpoint.

A consumer rejects unqualified substitutions even if the estate reports success. A compatible retained foundation remains usable for local construction and inspection while the estate is unavailable. Remote effects may wait for their dependency; they must not silently fall back to another workflow. Authoring a capability is the exception (owner requirement, 2026-11-17, above). Active flights retain their original foundation and plan. Migration is explicit, versioned and preserves history.

## 3. What an authoring flight plan contains

The following is the required logical plan model shared by primary operation and DR, not a claim that an existing `stepsJson` wire format implements it. The implementation must map it to established execution machinery without losing its semantics. Schema identifiers and wire spelling are established during consumer contract implementation; illustrative names here are not published API contracts.

| Plan part | Required content and meaning |
|---|---|
| Identity and lineage | Flight identity, request identity, owner/tenant scope, causation, and parent or superseded flight where applicable |
| Foundation | Exact qualified foundation release, implementation identity and consumer contract snapshots/digests |
| Subject | Complete typed authoring intent and candidate identity/revision/digest; new, revise, clone and inspect-derived entry forms remain data |
| Recipe and profile | Versioned compatible recipe/profile snapshots, supported stage expansion and required obligations; no live mutable lookup changes an executing plan |
| Discovery and binding | The actual declaration snapshots used to resolve each abstract role, with capability, input/output contract and execution revisions and digests |
| Authorization | Principal, scope and retained authorization basis for the plan's effects; standing or delegated authorization is honored within scope |
| Steps and dependencies | Stable step identities, declared role/primitive, dependency edges and deterministic ordering rules; no hidden planner or free-text instruction chooses the next fixed step |
| Inputs and outputs | Typed literals or explicit bindings to request/candidate/prior-step products, with complete bytes or retrievable digest-bound artifacts and declared output contracts |
| Inference | Where needed: admitted inference role, provider selection snapshot, request/output schemas and response acceptance; model output is a retained proposal or judgment |
| Acceptance and proof | Shared verification minimum plus profile obligations; required proof cases, actual execution evidence and declared interpretation of their outcomes |
| Transitions | The foundation's closed set: a step runs after its dependencies passed and passes only when its acceptance is met; otherwise the flight stops with the step's actual state retained. A candidate revision is a successor plan revision. There is no retry, waiting route, repair route or undeclared success edge ([rule 3](architecture.md#flights-foundation-invariant-mission-variability)) |
| Effects | Idempotency/correlation keys, retained attempt identity and effect reconciliation; an uncertain effect is an explicit, retained state that stops the flight, never a retry |
| Products and completion | Candidate and admitted artifacts, outcome schema and any requested view declaration, publication/discovery receipts and the result contract returned to the caller |

The generic composer expands a compatible recipe, resolves typed roles against authorized declaration snapshots, validates all bindings and required obligations, and retains the resulting plan before effects. A recipe can add profile obligations and select supported paths. It cannot omit foundation obligations. A required obligation satisfied by reuse needs evidence for that reuse; deleting its step is not satisfaction.

Bindings and transition predicates use the foundation's closed, versioned grammar. They are not JavaScript, SQL, prompt fragments or arbitrary executable expressions. Mechanic source is an opaque candidate artifact for an admitted executor; it is never executable authoring-control data in the consumer.

Given the same semantic request, candidate, foundation, recipe/profile and discovery snapshots, composition must yield the same canonical semantic plan and digest. Timestamps, allocated run IDs and observation arrival times belong in execution records, outside the semantic digest. If inference helps choose a recipe or fills a candidate, retain and validate that proposal first; it becomes explicit input to deterministic composition rather than an invisible source of plan variation.

## 4. Required stage structure

The following stages define the generic responsibilities. They do not hard-code nine capability identities or require a model call when existing data already supplies the answer.

```mermaid
flowchart TD
  R[Typed authoring request and authorization] --> C[OV3 composes and pins through the shared foundation]
  C --> E[Resolve reuse or entry material]
  E --> P[Produce or revise candidate data]
  P --> V[Validate and construct through foundation]
  V --> K[Declared checks and actual proof execution]
  K --> A[Governed admission of pinned artifacts]
  A --> D[Publish products and verify discovery]
  D --> O[Return retained result and evidence]
  O --> U[Subsequent objective reuses capability]
  V -->|declared repair transition| P
  K -->|declared repair transition| P
```

| Stage | Deterministic responsibility | Permitted inference and existing components |
|---|---|---|
| Accept and compose | Validate typed intent, authorization and subject; select a compatible recipe under declared rules; pin the full plan | OV3 can interpret natural language into a typed proposal. Ambiguity is retained and resolved under the request contract; inference cannot waive missing requirements |
| Resolve entry/reuse | Bind existing declarations and retained source at exact revisions; choose the declared new/revise/clone/decompose path | Existing scaffold, clone and decompose capabilities are candidates for these roles, subject to qualification |
| Produce candidate | Supply feature, input/outcome schemas, mechanic, proof cases and requested outcome-view declaration | `ask-model` may generate or repair the missing data. Existing feature, contracts, mechanic and proof components construct/check their respective parts |
| Validate and assemble | Apply shared grammar/evaluation, profile obligations, complete binding checks and canonical construction | Typed semantic review may contribute evidence through `ask-system-one`; assemble and draft components may supply qualified products |
| Prove | Execute the declared cases against the pinned candidate through admitted mechanisms; retain inputs, outputs and expected/actual comparisons | Preparing proof inputs or obtaining model confidence does not execute a proof |
| Admit and publish | Submit exactly the proven artifacts, verify the authoritative admission, publish requested products and rediscover the resulting revision | Estate lifecycle capabilities retain their authority; model text cannot manufacture receipts |
| Return and reuse | Return the complete contracted result with lineage; expose the admitted capability to a later authorized objective | Optional explanation through `ask-model` cannot change the evidence or fulfillment decision |

The nine `analysis-capability-composition-*` capabilities supplied by the owner are reuse candidates, not the definition of the invariant. Their SQL naming, inquiry counts, proof shapes and other profile restrictions must not become universal rules. Qualify them against their bound roles, revise actual defects through governed estate changes, and keep their identities in declaration data.

`plan-capability-flight` was inspected as requiring an existing draft artifact. That later build stage alone cannot implement flight composition for the preceding authoring process. An executor accepting `stepsJson` likewise does not prove that it preserves typed bindings, revision pins, failure transitions or resumption semantics.

## 5. Inference providers are explicit participants

The inspected estate declarations distinguish two existing capabilities:

| Capability | Declared role | Authoring boundary |
|---|---|---|
| `ask-model` | Governed model request/response. Its declaration resolves a provider through the explicit `modelProvider`, otherwise the declared model selection for `modelRole`/`requestId`, otherwise the default | Generate or repair candidate data and explanations under a declared response schema. Resolve and retain the actual provider/model selection; mutable defaults must not silently alter a pinned flight |
| `ask-system-one` | Typed questions over supplied state; typed answers including choices/probabilities and scores, without text generation | Supply declared classification, selection or semantic-review judgments. The foundation controls the permitted choices, evidence requirements and resulting transitions |

These descriptions come from the test estate's inspected declarations on 2026-11-14, not a guarantee of every current deployment. The current OV3 controller was observed using System One for control selection and `ask-model` for entry, argument and reply variation. There is no universal rule that every flight calls `ask-model` and then `ask-system-one`. Provider and role bindings remain data; inference capability identities do not become consumer branches.

Model responses may vary. Determinism means fixed control semantics over retained, validated inputs and outcomes, not a promise that repeated inference produces identical text. Downstream steps consume the accepted proposal's exact revision/digest. A new proposal or semantic repair creates a new candidate revision and invalidates affected evidence; it cannot alter earlier records or silently rewrite an approved flight.

Output that breaks its contract is mended in the step's agent loop (5.1). Refusal, overload, timeout or provider unavailability stops the flight with the step's actual state retained. There is no fallback provider: a different provider binding is a successor plan revision, qualified and pinned like the first. No silent provider substitution or automatic confidence-threshold reduction is allowed. A typed answer and a high confidence score are evidence, not admission, proof or permission.

### 5.1 Model output that must hold a contract is made in an agent loop

The owner, 2026-11-21: “If a model produces JSON, it should be able to validate that it's JSON is valid. Agent loop solves that: produce JSON, validate it, fix it, validate and move on. We have the ability to build the harness.” Before that: “create a conveyor of models that refine the outputs (briefs, etc.) until high-fidelity is achieved”, and “Do not put superficial constraints in the conveyor.”

- **Produce, validate, fix, move on.** A model's answer is read by the harness (also when the provider could not read it as JSON), held to its contract and its rules, and what was found goes back to the same model in the same conversation, until the answer holds. The conversation keeps every answer and finding, so the model sees what it already fixed.
- **A conveyor of such loops.** A brief, then the work composed from it, then reviews against the request, whose gaps go back to the conversation that made the work. Each station is its own loop.
- **No superficial constraints.** No cap on rounds and no limit the work's own contract does not have. A loop stops only when a turn changes nothing (the same answer back, the same findings again); what a review still finds is recorded, never hidden.
- **Mechanical clashes are settled by the harness**, the one way they can be (a repeated id renamed, two identical links merged), so the model's turns go to what needs judgment.
- **The loop validates the finished work, not only the model's JSON.** What the loop delivers is checked inside it (for a Scene Builder episode: typed, assembled, landed in the business world and held to that world's own checks), and what the checks find goes back to the same conversation. A loop that hands on work its consumer then rejects is not complete. The owner, 2026-11-21: “Is the agent loop implementation complete??”
- **No call stalls it.** Every model run has a wait; one that gives no answer is asked again as a new run, and three in a row stop the work.
- **What the work cannot hold is declined, with why.** The reviews see what was declined and raise it again only when the reason is wrong, so a review converges instead of repeating itself.

Scene Builder runs this loop in `src/lib/learning-scene-agent.js`. Its stations live in `src/server/workbench/learning-scene-conveyor.js`. Every sentence it sends the models is policy data under a registered contract: the request framing and the findings about an answer (`policy/learning-scene-conveyor` words), the rules a world plan is held to (`policy/learning-scene-world-questions` problems), the estate's and the pattern's findings, and the noise and landing findings (`policy/learning-world-noise` findings). System One's answers are held to `workbench/scene-conveyor/system-one-answer` before their choices are checked against the questions asked. A business-world episode teaches the lesson the world questions declare (`assemble`: the approved design's module, Reliability R01, lesson R01.1), never one picked per request.

One approval pins the recipe, that lesson's vocabulary and the provider declarations. Each call records its station, request digest and idempotency key before admission, then its estate run identity, output digest and the findings about its answer. An admission the estate never answers is recorded uncertain with the transport's reason, a refusal with its status and code, and a session that ended as ended; each stops the composition, and nothing is sent again (W2). A timed-out run with a known identity remains visible. What the landing finds belongs to the composition, not to a call. Opening the page reads those records, and a composition whose worker stopped without recording a result is recorded uncertain on that read. Sending the description again is a new approval that reuses the calls that finished, each read back by run identity and digest instead of admitted, until the first that did not finish. On 2026-11-21 the estate's run table showed why that matters: a warehouse composition's five calls before its plan revision were each admitted in about a second, and the revision, whose admission the website gave up on after its 15-second request time, was never admitted at all.

**What it costs.** A business-world episode takes at least six estate runs per approval (kind of scene, brief, plan, fidelity review, plan structure, lesson grounds), one more when a new person or machine takes kit parts, and one for each repair or review round; a teaching pattern takes two. Every run is one admission, counted into the person's hourly admissions with their turns (W7), and a person runs one composition at a time. A repair request carries the task, the latest answer whole and the findings, so it grows by one answer each round until the conversation's byte window (`policy/learning-scene-conveyor` `conversation.maxBytes`) drops the oldest answers and keeps their findings as earlier findings. Each call writes its record four or five times (written, running, answered, findings) and the composition once before each admission. A page refresh while a composition runs reads the composition and lists its calls. Review and approval each read the catalogue once, then the declaration and input contract for each distinct provider. A reused call is one output read instead of an admission. A landed scene is kept once under its content digest; playback reads it and the shared Studio data.

**The agent loop lives in the consumer, and the estate stays stable.** The owner, 2026-11-21: “We don't need to move the agent loop into the estate. The agent loop will exist in the consumer. … The estate will remain stable. The agent loop in the consumer will serve up whatever data the inference models need to make their propositions. Therefore, we will follow the same contract-driven/data-driven patterns we use in the consumer to manage diagram/film data (no hard-coding).” So the loop moves from the design surface into the consumer's source as the Learning Studio's data already does: its briefs, questions, rules and settings are content and policy under registered contracts; the models' runs (`ask-model`, `ask-system-one`) stay what the owner monitors. No step of it depends on a frontier or coding agent: the owner, the same day, “I don't want my learning studio or application dependent on "claude" agents.”

Existing database-access and inference capabilities own their credential resolution inside their circuits. Callers supply published business inputs. They do not duplicate credential access or pass vault reference names to capabilities that already resolve them. Creating a genuinely new credential-owning capability is a separate declared concern.

## 6. Durable execution and autonomy

Every accepted authoring request binds to a retained flight under valid authorization. OV3 composes, starts, supervises and resumes it through the declared foundation; a person does not need to hand off between nine tools or run SQL manually. Existing authorization is not replaced with a fresh human prompt at every internal step. Effects outside that scope require the established authorization path.

The state contract must distinguish at least these meanings; names may be mapped to established execution states without losing the distinctions:

| State meaning | Required behavior |
|---|---|
| Prepared | Validated and retained plan; no implied effect or external success |
| Running | Declared step/attempt is in progress with its exact bindings and authorization |
| Uncertain | Authorization, a dependency, information or an effect's outcome could not be established; the flight stops with the reason retained, and continuing is a successor plan revision |
| Refused or failed | Required input or obligation was not satisfied; the flight stops with retained diagnostics, and a repair is a successor plan revision |
| Cancelled | Further dispatch is stopped; already completed or uncertain effects remain recorded |
| Completed | Every required obligation is supported by accepted evidence and the full result is retained/returned |

Durable records, conditional state transitions and correlation to the request, plan, candidate and step attempt keep each step's state exact. A flight is never retried or resumed past a stop; different work is a successor plan revision. Duplicate delivery or concurrent workers must not duplicate a proven completed effect. If an executor cannot establish idempotence or whether an effect occurred, reconcile it or retain uncertainty; do not claim exactly-once execution from a client-generated key alone. Completion remains observable after a browser closes or a worker restarts.

A capability's domain outcome and the flight's execution state are different. For example, a requested summary correctly reporting failed release checks may satisfy its contract with `BLOCKED`. Completion follows the declared obligations and actual evidence, not a global interpretation of a word such as `READY`, `SUCCESS` or `BLOCKED`.

**Normal operation has no required frontier-model dependency.** The product must complete authoring through OV3, its qualified admitted inference routes and the deterministic foundation without a frontier-model coding chat, repository agent, local CLI operator or manual intervention that supplies missing orchestration. A mandatory frontier model hidden behind `ask-model` would still violate this requirement. Qualification must demonstrate a working routine inference configuration without that dependency; this document does not claim current provider selections already prove it.

A frontier model may assist maintainers when there is an actual defect in the authoring foundation. Record a reproducible contract case, repair the shared foundation, qualify it and publish an explicit version. Candidate validation failures, routine provider recovery and ordinary authoring requests are handled by the normal network. Frontier assistance must not become a silent fallback or an untracked repair of one user's flight.

Stand-alone does not mean disconnected from all services. Local authoring, plan construction and retained history remain available when remote execution is unavailable. The application and network remain responsible for the workflow; they do not require this development conversation to remain alive.

## 7. Outcome contracts and views belong in the same process

An authoring flight can produce both a capability's outcome JSON Schema and a separate versioned outcome-view declaration. The schema describes the result's meaning/structure. The view binds supported presentation primitives to that structure. Select views by outcome contract identity, never by a capability-specific consumer code branch.

Use the existing [outcome-view grammar](outcome-views-plan.md), safe primitives and pointer bindings. A flight must validate the requested view against actual retained outcomes, retain coverage and incompatibility evidence, publish it through an authorized declared path, and prove the consumer receives and renders it. A JSON schema by itself does not select a useful presentation. Saving view data in the consumer does not prove estate-to-consumer publication.

New business views using supported primitives require data publication, not a consumer release. A genuinely missing primitive is a versioned foundation change. The generic fallback preserves the complete outcome and exposes incompatibility; it does not satisfy a request for a published specialized view unless the request contract explicitly permits that result.

## 8. Generic contracts and observations enforce the rule

Extend `contracts/manifest.json`, `contracts/boundaries.json` and the existing generic contract/observation suite. This decision authorizes no parallel runner, per-capability test, case-name dispatch or new bespoke guard. Keep the five existing authoring findings and their acceptance intact.

Required contract families cover: foundation release/qualification, typed authoring request, recipe/profile compatibility, flight plan, step invocation/result, durable flight state, candidate/evidence lineage, estate declaration association, publication/result and qualification cases/observations. Reuse existing definitions wherever their semantics hold; these are requirements, not claims of registered schemas.

JSON Schema governs shapes, required facts and acceptance. A generic observer must independently measure runtime facts such as digest equality, actual execution pins, dependency order, authorization association and duplicate effects, then validate the resulting record against those schemas. JSON Schema alone cannot prove an executor's identity or that an effect happened. Self-reported `conformant: true` is not an observation. The observer cannot get its acceptance minimum from the mutable estate being evaluated.

| Required observation | JSON case variation and independently measured evidence |
|---|---|
| Composition fidelity | Same semantic inputs produce the same plan/digest; unrelated subjects and identity renames use the same path; changed meaning changes the relevant revision |
| Ownership resistance | Estate recipe/profile/schema attempts to remove proof, change control semantics, weaken acceptance or substitute a foundation; rejection preserves the consumer minimum and prior history |
| Declaration fidelity | Consumer release, admitted executable binding and actual executed revision agree; missing pins, changed executable, forged digest and mutable aliases fail qualification |
| Inference boundaries | Valid/invalid proposals, typed judgments, refused/missing answers and provider variation; only declared transitions occur and exact accepted products flow downstream |
| Typed delivery | Nested values, null versus absence, long/expanding payloads, complete artifact retrieval and schema revisions preserve the exact approved meaning across transport |
| Recovery and isolation | Duplicate request, repeated event, worker restart, concurrent resume, unknown effect, cancellation and different principals/tenants; no unauthorized cross-flight evidence or repeated proven effect |
| Evidence and proof | Cases execute; stale/foreign/malformed receipts cannot satisfy obligations; an admission binds the proven candidate; business result labels cannot spoof completion |
| Publication and views | Requested schema/view products reach their declared destination and render through supported primitives with complete retained outcomes |
| Routine autonomy | Two real cycles succeed through OV3 without frontier assistance, manual SQL, a local operator or repository changes between cycles |
| Consumer independence | Foundation, shipped consumer artifact and Host surface stay identical while unrelated capabilities, supported profiles and providers vary as data |

New requirements that the implementation does not satisfy remain visibly unqualified and, once executable observations exist, red. Do not insert a placeholder success, accept unresolved state as positive coverage, remove the case, weaken a schema or declare an expected failure. Documentation-only work does not create executable red gates; the plan must track that gap explicitly.

## 9. Scale and infrastructure are supporting variation

The target is a product operated by an autonomous network for millions of users, not a development-session workflow. Durable request/flight identity, ownership isolation, scheduling, backpressure, recovery and observation must therefore be product mechanisms. Scope content and effects to authorized principals; partition and resume work without mixing candidates or evidence.

GCP, AWS and Azure can supply compute, storage, queues, inference or other infrastructure behind admitted provider contracts. No cloud identity, SQL scaffold or deployment recipe defines the authoring grammar. An infrastructure substitution cannot change proof requirements or control semantics. Generic adapters and policy handle supported variation; cloud strategy does not authorize a new consumer control path.

Capacity, quotas, latency, retry/backoff and delivery bounds must be explicit policy with measured behavior. Large requests use complete contracted delivery/retrieval; load yields an honest queued/waiting/refused result rather than truncation or weakened checks. The million-user goal requires separately recorded workload/SLO qualification. Neither a successful single flight nor this document claims that scale has been achieved.

## 10. Change classification and release protection

| Proposed change | Required treatment |
|---|---|
| New business capability, compatible view or supported profile/recipe values | Data/declaration change under the existing foundation; no consumer release |
| New permitted provider binding | Qualify its contracts and actual behavior, retain its identity/revision and use it only under declared selection rules |
| Change to stage obligations, plan composition semantics, transition grammar or evidence minimum | Versioned shared foundation revision with contract cases and qualification before adoption; preserve primary/DR compatibility and explicitly admit estate changes |
| Discovered foundation defect | Reproducible generic case, shared repair and versioned release; frontier assistance may help maintainers here |
| Estate executor changes or disappears | Existing authoring/history remain intact; affected remote effects are explicitly incompatible/unavailable until a qualified binding is available. Authoring a capability in the estate database still works without the estate (owner requirement, 2026-11-17; not built yet) |

An estate update cannot auto-upgrade an active flight. Old release evidence and plans remain readable. An explicit migration must identify old/new foundations and candidate/plan lineage, preserve completed effects and obtain any newly required authorization. The ordinary authoring process cannot grant itself permission to rewrite its own governing foundation.

## 11. Implementation order and completion evidence

1. **Protect the shared boundary.** Register schemas and generic case/observation requirements for the model above. Expose current failures honestly.
2. **Repair the observed gap.** Reuse existing composition, execution, storage and Host mechanisms. Consumer changes are generic DR support only; no capability-specific handler or second runtime.
3. **Qualify primary and DR behavior.** Demonstrate generic deterministic composition, acceptance, local stability during outage and compatibility with existing execution/recovery using the shared suite.
4. **Declare the qualified foundation.** Bind the exact release through existing estate mechanisms and prove executable/declaration fidelity. Earlier remote experiments are supporting evidence, not the foundation's source of authority.
5. **Qualify autonomous flights.** Exercise real OV3 authoring and subsequent reuse, including inference, proof, admission, requested publication/views and complete result return. Preserve unchanged consumer and Host artifacts throughout those cycles.
6. **Qualify operational scale.** Retain real concurrency, recovery, tenant isolation and workload/SLO evidence for the intended deployment strategy; report achieved scope accurately.

Completion evidence must identify the consumer release, contract/recipe/profile snapshots, admitted foundation binding, actual flight and run identities, provider selections, candidate and plan digests, executed proofs, admission/publication/discovery receipts, returned result and subsequent reuse. No required stage can be supplied secretly by an external coding agent.

## 12. Reading rule for future people and agents

Before proposing an authoring change, establish whether it changes the stable process or only permitted data. A design that permits a prompt, provider default, mutable recipe or external agent to bypass qualified contracts violates this decision. A consumer implementation that becomes the primary authoring runtime or contains repair-specific behavior also violates it.

**The API capability catalogue authors and the estate only stores (2026-12-07, at the top). OV3 authors through the catalogue's capabilities, under qualified contracts. Nothing alters the estate through the estate's own writers. Frontier assistance is not a normal authoring dependency.**

A capability a change needs that the estate does not declare yet is never handed back as OV3's work, a blocker or a reason to wait. The catalogue's authoring declares it, and the estate stores it, or the change goes ahead without it and draws its absence truthfully. Until 2026-12-07 the consumer's deterministic authoring ([estate-authoring.js](../src/server/workbench/estate-authoring.js)) declared it, through the estate's own writer; that path leaves with the estate's writers. The owner, 2026-11-20, on a plan that called a missing shelf writer “OV3's and the estate's to declare, not the consumer's”: “We have deterministic estate authoring here in the consumer. Is there some confusion on what to do?”
