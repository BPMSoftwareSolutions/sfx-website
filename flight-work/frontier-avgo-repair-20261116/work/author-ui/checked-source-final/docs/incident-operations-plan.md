# Cloud reliability and incident operations: build plan

**Boundary correction, 2026-11-14:** sfx-api is a foundational invariant. The business reads in this plan are capabilities declared in the estate, using existing authorized admission and run/output/evidence operations. No new Host HTTP operations or website-invented API response contracts are requested. The changes below supersede the earlier API-read proposals; [the independent boundary contract](sfx-api-foundation-boundary.md) governs optional and fake-only operations too. This is a plan correction, not a claim that estate capabilities or consumer adapters have been implemented.

**Status:** draft 2 of 2026-11-12 (draft 1 held to the target architecture model, then corrected after an independent audit against it, both the same day), designed (DS1), reviewed by the owner and built on 2026-11-13 and 14 (section 13): the first evidence (FE1, FE2, FE7), the record contracts, and the website's half of every proof step and of the runs pages. Nothing is declared in the estate or provisioned in Google Cloud yet: every proof step's estate and environment work rides on the program's units (9.9), and the existing optional incident-read adapters require migration to estate query capabilities under the boundary correction above; U19 to U21 are not requests to sfx-api. Section 9 says, per item, what is built and what remains. **Owner:** Sidney Jones. **Source:** the owner's direction, [SideFX Cloud Reliability & Incident Operations](SideFX%20Cloud%20Reliability%20and%20Incident%20Operations.md) (2026-11-12; cited below as "the source", by its section numbers). **Design:** `designs/incident-operations/`, draft 1 (2026-11-12), drawn to this draft: the 22 screens of section 6 and seven for inspecting runs, which the owner added (7.8), published privately for the owner's review. [Section 6](#6-design-brief) is its brief; what drawing it found is answered by DS3 (section 13). **Extends:** the GCP integration program ([gcp-integration/implementation-plan.md](gcp-integration/implementation-plan.md), fifth revision, "the program"; its [realization](gcp-integration/realization.md) and [provider verticals](gcp-integration/provider-verticals.md)), the workbench that program runs in ([gcp-integration-plan.md](gcp-integration-plan.md), "the GCP plan") and the outcome views ([outcome-views-plan.md](outcome-views-plan.md)).
**Rules:** the [README architecture rules](../README.md#architecture-rules), [architecture.md](architecture.md), H1–H12 ([sfx-api-integration-plan.md](sfx-api-integration-plan.md)), W1–W9 ([workbench-plan.md](workbench-plan.md)), X1–X11 (the GCP plan), W10 and V1–V9 (outcome views) and the program's invariants A–G. This plan keeps them, and holds the whole of the work, the estate's circuit and the tooling included, to the target model of architecture.md's section 3: [section 4](#4-the-architecture-it-holds-to) places every element in its ring, writes each invariant as a schema constraint, and shows what each kind of change takes. [Section 4.5](#45-statements-this-plan-changes) lists every statement it changes, with the choice that makes the change and the contract that carries it. It was written against the system at `666bfce`: the as-built documents, the live contract versions, the policy and content files, the import guard's rules and the program's plan set. Testing policy: [testing.md](testing.md).

**How to read it.** For the design pass: sections 1, 3, 4, 5 and 6. For the build: sections 7 to 11. Section 2 is the evidence both rest on.

## 1. Goal

> SideFX should be able to recognize a service-level threat, establish which promised experiences are affected, coordinate an authorized response, verify recovery, and preserve what was learned so the next comparable incident is easier to resolve—or prevented altogether. (The source.)

The shift is from infrastructure monitoring to governed operational responsiveness. In this repository that is three kinds of work, which this plan keeps apart:

| Work | Where it is done | Sections |
|---|---|---|
| **The circuit:** nine narrow capabilities, the records they produce and the protocols that say how responders may act | The SideFX estate, as this program's units, carried out through the estate's governed paths: capability authoring and owner-approved flights, through the SideFX API and the installed `sfx-api` CLI | 3, 7.6, 9 |
| **The signals:** service-level objectives, alerts, and their delivery to the estate | Google Cloud, as the program's unit 9 and new revisions of the environment's OpenTofu profile (`infra/gcp-integration/`) | 7.7, 9 |
| **The experience:** what a person with the `operations` role, and the person whose request is affected, can see and may approve | The workbench | 5, 6, 7 |

**Done when** the first complete proof holds (the source, section 9): a simulated failure of the renderer on GKE is detected, correlated with a real executive-financial-review obligation, responded to under admitted authority, recovered or accurately classified as unresolved, and converted into retained learning. In the workbench, a person with the `operations` role can follow each of those steps and approve the acts that need approval; the person whose review was affected sees a true advisory in their own conversation; and every screen shows only what the estate declared, retained or verified.

**What this plan is not.**
- **Not an incident system inside the website.** The website stores no incident of its own, receives no alert, and sets no state, severity, owner or closure (RI2, RI4).
- **Not monitoring rebuilt.** Cloud Monitoring evaluates and alerts; Cloud Logging and Cloud Trace hold the diagnostic evidence. The workbench copies none of it and links nothing there.
- **Not a public status page.** Nothing public changes (H6, H11, W8).
- **Not a paging product.** People are notified through Cloud Monitoring's channels and as the pilot agreement says (the program's owner input 1).
- **Not every provider.** One incident is carried to completion before any other provider vertical joins (the source, section 9).
- **Not production, and no sample workload.** Disturbances run in the governed development environment, on the real renderer and the real route. The program declares no production environment and excludes "any service whose only purpose is to exercise a Google Cloud product".

## 2. Where this starts from

### 2.1 What the program already says

The source asks for "an extension of the work already underway". Most of its ideas already have a place in the program, as proposals. This plan adds the part in the last column and restates none of the rest.

| The program says | Where | This plan adds |
|---|---|---|
| Demonstration 1, unit 9: the service-level evaluation (`evaluate-review-service-levels`, a proposed name), its checkpointed export, the Cloud Monitoring objectives, and a fast-burn and a slow-burn alert "that reach the responsible owner" | Implementation plan, section 6; realization, "Evaluating the objectives" | The same alert also reaches the estate as an observation |
| "An alert leads to an operating decision": identify the affected runs, notify the responsible owner, evaluate the permitted response. "An alert is evidence of a condition. It is not permission for a model to change infrastructure. A pre-authorized remediation runs within its scope" | Section 4, "From records to a decision" | The decision becomes a retained incident with a resolved protocol and named authority |
| "A breach produces a recorded service finding, a clear message to the affected users, and a decision about repair or further rollout" | "The pilot agreement" | The finding, the message and the decision are records of one incident |
| "When an authority or integrity invariant is violated: treat it as an incident to contain and correct. It is not budget consumption" | "Pace of change" | A second way an incident starts, with no objective involved. Designed here (screen 22), proven later |
| Demonstration 2, the controlled disturbance: state each expected outcome first, run the journey into it, explain it from what was retained, recover on the supported path and record which act occurred (repeating a read, continuing retained work, starting a new effect), verify what the user sees. "A disturbance that degrades delivery appears in the service-level evaluation and reaches the responsible owner" | Section 6 | The same disturbance carried through the incident circuit: RD1 |
| The declared recovery behavior (proposed): a render is repeated; generating the review is not; anything whose identity cannot be established is "left uncertain and reconciled before any repeat" | Realization, "Declared recovery behavior" | The first protocol's permitted acts |
| Demonstration 3: a finding, the layer that should change, a governed change by its route, verified with the same cases. "'It did not improve' is a valid result" | Section 6 | Incident learning takes the same route; a hypothesis that fails in rehearsal stays in the record |
| Counting: deadlines in the denominator; "a late delivery … never becomes on time"; "an empty cohort is no observations"; "missing telemetry is not success"; "at pilot volume a burn rate is unstable, so the report with counts stays primary" | "How fulfillment is counted" | Kept as written (RI5, RI7, RD10) |
| Triggers after the MVP: Pub/Sub when "one event has more than one independently authorized consumer"; telemetry read by the estate when "a diagnosis … has to run without a person" | "Candidates and their triggers" | The first is met by this plan's first step: the alert is one event with two consumers, the responsible owner and the estate (4.5). The second stays on its trigger: the observation reads the alert's notification, never the telemetry behind it |

The four objectives are proposals, none adopted. All three demonstrations are not started; of Demonstration 1 only unit 2 (the environment) has records. No renderer runs on GKE yet.

### 2.2 What the workbench already has

| Surface, as built | Today | This plan adds |
|---|---|---|
| Network page, Service levels tab (role `operations`) | One state, `no-capability`: no evaluation capability is declared (the GCP plan's M2, blocked on unit 9) | The evaluated states, each service's condition, its signals, the measures |
| Network page, Providers tab | Declared providers from their captured inspections, with whose read each is | Nothing new in kind. An observation source is a provider once the estate declares it: a data edit |
| A running turn | The follower's steps and kept rows, the observation state. No event carries a message, and the follower reads none: the GCP plan's 6.5 rule 4 is not built | The advisory to the person whose request is affected |
| A finished turn | The run's declared outcome, the result tile, the review's Basis and Timing. "What exists and what is missing" and the next action wait for U11 and A2 | A delivery after its deadline stays late; the advisory's last state is kept with the turn |
| Declared actions | The post, the turn's place and the approval card exist. `policy/workbench` `actions` is empty until P0.2(j), so nothing is offered (A1) | The incident's acts join the closed map, each when its capability is declared |
| Outcome views | Thirteen primitives; a view per outcome contract, chosen by data; the generic view; the exact data on the Data tab | Every incident record is an outcome drawn this way (RD5) |
| Program board | The GCP integration program on its own project, for `operations` | A second program: the five proof steps (RD2) |
| The GCP integration design | Screens 9 (not delivered), 10 (reconciling), 15 (service levels), 17 and 18 (a governed change and its closure) | The incident design starts from these and repeats none |

### 2.3 What exists in Google Cloud and the estate

- **The environment:** project `sidefx-514513`, region `us-east4`, the network and the Autopilot cluster `sfx-development` (revisions 1a to 1c, applied). The plan set calls the pilot's environment `pilot`; what exists is named development. The environment declares nine services (`scripts/gcp-integration/bootstrap/step-1.config.json`; revision 1c repeats two). Cloud Monitoring, Cloud Logging, Pub/Sub and Service Health are not among them. Google may have enabled some as dependencies of GKE; nothing here has checked, and SL2 declares what it uses either way.
- **The catalogue:** the baseline of 2026-11-11 holds 104 of the catalogue's 836 entries, chosen for the program. None of the nine capabilities is in it, and nothing in it names an incident, an alert or a service level. That settles nothing about the other 732 (FE1).
- **Flights:** the chain this repository's tooling already drives (`scripts/gcp-integration/capabilities/build.mjs`): a promise with its obligations, `record-flight-plan`, `review-flight-plan` (conformant or not), the plan's report, `approve-flight-plan` (the owner's statement with the plan's digest), `fly-flight-plan` (which opens and closes the flight recording) and `read-flight-closure` (`PROMISE_CLOSED` or not, per obligation and per step).

### 2.4 Who owns what

| Party | Owns | Never |
|---|---|---|
| **The estate** | What the service means (its promise and objectives), the incident scenarios and protocols, who may act and under which authority, the nine capabilities and their records, the proof of restoration | Takes its meaning from a cloud alert |
| **Google Cloud** and other admitted providers | Observations (alerts, burn signals, logs, traces, workload state, audit logs, service health) and bounded physical operations (a restart, a rollout), each under the estate's authority | Decides impact, severity or restoration |
| **The workbench** | Showing what the estate published or retained; offering declared acts for a person's approval, as that person; drawing each record through its view | Receives a notification, keeps an incident of its own, sets a state, or acts without an approval |

## 3. The model

Everything in this section is the estate's to declare. The names and codes are proposals for the units of section 9; the design uses them as sample data.

### 3.1 Three things that stay distinct

A **cloud alert**, a **SideFX incident** and a **failed request** are three different things (the source, section 1). One alert can affect several capabilities; several alerts can describe one incident; a failure can be contained with no request failing. The model keeps them as separate objects with explicit links, which is what stops alert volume from becoming incident volume.

Cloud Monitoring calls an open alert an "incident". This plan, the design and the copy never do: Google's is an alert, and an incident is SideFX's.

### 3.2 The objects

| Object | What it is | Produced by (proposed) | Carries |
|---|---|---|---|
| **Signal** | One observation from one source, kept as the source gave it | A provider, through the estate's admitted receiver | Its source and the source's own identity for it, its kind (3.3), when it was observed, how many notifications repeated it, its payload's digest |
| **Condition** | The estate's classification of one or more signals | `observe-service-condition` | The signals it rests on, each by its source identity |
| **Service-level evaluation** | A service's performance against a declared objective | `evaluate-service-level` (the program's unit 9) | Counts first: eligible, good, late, failed, unresolved, pending; one classification per request |
| **Obligation** | A promised experience owed to someone: one request of a declared service, with its deadline when one is declared | The request's own run | The run, the service, the deadline, its state: threatened while it is open; met, late or missed at its end |
| **Impact assessment** | Which capabilities, consumers and obligations a condition affects | `resolve-incident-impact` | The affected capabilities as a graph, the obligations, the severity with the criteria that set it |
| **Incident** | One identity and one response context for an operational situation. A record: evidence, not rules | `establish-incident` | Its conditions, its impact, its accountable owner, who holds each responsibility, its state |
| **Protocol** | A declaration: how authorized responders may act in a named scenario. Rules, not evidence | Authored and admitted like any declaration | The permitted acts and each one's authority, what is not permitted, when a person is required, the restoration condition |
| **Response plan** | The protocol and authority that apply to this incident | `resolve-incident-response` | Each act, its kind, whether it is pre-delegated or needs an approval, and whose |
| **Response act** | One executed step, human or automated, with its own flight recording | `coordinate-incident-response` | Who or what acted, under which authority, the effect, whether the effect is established |
| **Communication** | An update to responders or to the people affected | `coordinate-incident-response` | Who it reached, when, and the evidence each statement rests on |
| **Restoration assessment** | Whether the promised experience has returned, from a new observation of it | `verify-service-restoration` | The observation, the restoration condition it was held to, its verdict |
| **Learning product** | Findings and candidate corrections from retained evidence | `resolve-incident-learning` | Each finding's evidence, each hypothesis and its state |
| **Rehearsal** | An admitted disturbance run in a confined environment, with the circuit it was predicted to produce and the one it did | `rehearse-reliability-scenario` | The scenario, the prediction, the recording, the comparison |
| **Measures** | The six measures of the source's section 9, over a window | `evaluate-service-level`, as a later revision of its declared objectives (LR1): an evaluation of retained records, as the program's "From records to a decision" has it | A count beside every figure; real incidents and rehearsals apart |

An act is one of three kinds, in the program's words (Demonstration 2, unit 4): repeating a read (no new effect), continuing retained work (no new effect: the review is not generated again), or starting a new effect.

### 3.3 The circuit

```
declared promise + objective ─┐
flight plans, live execution ─┼─▶ evaluate health and impact ──▶ response required?
flight recordings, cloud      ─┘                                   │
observations                                      no ◀─────────────┴────────────▶ yes
                                                  │                               │
                                       retain evidence and trends     classify the incident and what it affects
                                                                                  │
                                                              resolve the protocol, ownership and authority
                                                                                  │
                                                             execute or coordinate the permitted response
                                                                                  │
                                                          verify the promised experience has returned
                                                                                  │
                                                             retain the incident and recovery evidence
                                                                                  │
                                                        learn, rehearse, improve the capability ──▶ (the next flight)
```

It is a logical circuit, not another runtime or database (the source, section 1). A signal is one of three kinds, and the kinds are never merged:

| Kind | Says | Example |
|---|---|---|
| **Service evidence** | A promised outcome is threatened | A run's render step has not established its result and its deadline is near |
| **Physical evidence** | A workload is exhibiting a failure | Cloud Monitoring: the renderer's workload is unavailable |
| **Provider-reported** | Google reports a disruption that may concern this project | A Personalized Service Health event for the region |

Two signals can be correlated without either proving the other. A provider-reported event "may affect" a service until the estate's own evidence establishes that it does.

### 3.4 Three states, never one

| What | Proposed codes | Notes |
|---|---|---|
| The service's **condition** | `WITHIN_OBJECTIVE`, `AT_RISK`, `DEGRADED`, `UNAVAILABLE`, and `UNOBSERVED` | `UNOBSERVED` is a state of its own: losing the observation channel is not evidence of health (RI5) |
| The **incident** | `ESTABLISHED`, `RESPONDING`, `RESTORATION_PENDING`, `CLOSED_RESTORED`, `CLOSED_UNRESOLVED`; before any incident, the disposition `NO_RESPONSE_REQUIRED` | "Unresolved" is a truthful closure, not a failure to close |
| The **recovery** | `UNVERIFIED`, `VERIFIED`, `NOT_RESTORED` | A successful restart leaves it `UNVERIFIED` (RI6) |

The source's own sample reads "Service: Degraded · Incident: Responding · Recovery: Unverified". An act that is a flight shows the flight's own declared verdicts (`CLEARED`, `COMPLETE`, `DEVIATED`, `NOT_CLEARED`, `PROMISE_CLOSED` and the rest), and "uncertain" when its effect is not established. The workbench names none of these codes. Their labels and tones come from each record's published view (V7, X1), so a code the estate adds later needs no website change.

**Three facts the frame draws itself.** The laws of the circuit turn on three facts, and a view must not be able to recolor them: a view is data, changed with no review. So each read answers them as members of their own, with no code to interpret, and the frame draws them above any view, as the run card is drawn above an answer (V7): whether the service is **observed**, and if not since when; whether the incident is **active or closed**; and whether its restoration is **verified**. Everything else a record says is its view's to draw.

### 3.5 The nine capabilities against the catalogue

The source proposes identities and asks that they be resolved against the catalogue before any is introduced. FE1 read the whole catalogue on 2026-11-14 with the owner's session, admitting nothing (840 entries; the record is [records/incident-evidence-2026-11-14.json](records/incident-evidence-2026-11-14.json), reproduced by `scripts/records/incident-evidence.mjs --cli-session`). None of the nine is declared, and no entry is shaped like an incident, an alert, a service level, a restoration, a rehearsal or a disturbance: 18 entries match one of those words in another sense ("sla" names an authoring workflow). The digests are the catalogue's definition digests, shortened; all are in `sidefx:capabilities`.

| Proposed | Result | Nearest declared today | Resolution (FE1) |
|---|---|---|---|
| `observe-service-condition` | An identified condition with its source evidence | None. `publish-estate-live-observation` (`740a76db…`) publishes executions into the estate's live channel, a different responsibility | New |
| `evaluate-service-level` | A service-level evaluation | None. The program's `evaluate-review-service-levels` is not declared; `verify-objective-fulfillment` (`5b133b57…`) and `prove-experience-closure` (`b1d016e6…`) judge one artifact or one experience, never a service over a window | New, and one capability, not two: unit 9's. Unit 9 settles whether its identity is general or the review's before it is declared |
| `resolve-incident-impact` | An impact assessment | None | New |
| `establish-incident` | A retained incident record | None | New |
| `resolve-incident-response` | A response plan | The plan is made and cleared by the existing chain: `start-workflow-run` (`2aee289a…`) composes a workflow's run into a flight plan, then `record-flight-plan` (`f9b6300f…`), `review-flight-plan` (`72c637aa…`), `approve-flight-plan` (`a4d33f35…`) and `resolve-flight-clearance` (`ba329ec6…`) | Revise: the new identity only chooses the protocol and the authority and writes the response plan's record. Its plan is a flight plan made and cleared by that chain |
| `coordinate-incident-response` | Response execution evidence | Acts are flown by `start-`, `assign-` and `fly-workflow-run` (`2aee289a…`, `8e1d68e7…`, `8a6f14d6…`), `fly-flight-plan` (`358701f0…`), `fly-flight-step` (`2fa31851…`) and read by `read-flight-closure` (`08d176e4…`). A person's decision is `await-owner-decision` (`9e6417c3…`) answered by `record-owner-decision` (`47edd4a8…`) | Revise: the acts reuse these; the new identity sends the updates and writes the act and communication records |
| `verify-service-restoration` | A restoration assessment | `verify-objective-fulfillment` (one published artifact against one objective), `read-flight-closure` (one flight against its promise), `prove-experience-closure` | New. Restoration is about the service's promise observed again; it uses all three as evidence |
| `resolve-incident-learning` | An incident learning product | None | New |
| `rehearse-reliability-scenario` | Rehearsal evidence | `verify-provider-scenario` (`3e949556…`) runs one declared scenario and keeps its verdict; nothing declares a disturbance | New for the disturbance; scenarios and verdicts reuse the registry's |

The nine response-circuit capabilities in 3.5 also need the following estate-owned query capabilities. These proposed names must be resolved against the catalogue before admission; they are not published identities or new sfx-api operations. Any authorized estate, identity-data or provider reads occur inside the estate. The consumer uses its existing approval/admission and result-reading path.

| Former consumer API read | Proposed estate capability / responsibility | Request |
|---|---|---|
| `readServiceConditions` | `read-service-conditions`: answer the authorized service's current condition, signals and observation basis | U20 |
| `readIncidents` | `list-incidents`: list incidents within the caller's authorized scope | U19 |
| `readIncident` | `read-incident`: answer one incident with its records and estate-issued closed/restoration facts | U19 |
| `readRehearsals` | `list-rehearsals`: answer the authorized scenarios/rehearsals | U19 |
| `readRehearsal` | `read-rehearsal`: answer one rehearsal and its evidence | U19 |
| `readRunAdvisory` | Estate advisory facts in the person's existing run events/output; proposed `read-run-advisory` capability for a fresh later query when needed, using a separately approved run | U21 |

**Declared as estate units, 2026-11-14 (`deee5d3`, merged in `d7ccab8`).** All six are new identities: the catalogue of 840 read that day has nothing that does their job (`read-violation-ledger` reads its own ledger table; `read-principal-html-receipts`, `list-principal-runs`, `read-run-evidence` and `read-run-output` read receipts, run lists or one run by id). Each is authored offline, nothing sent: prepare `sda-authority-transformation-port.v1`, store `generic-capability-invocation.v1` calling the provider `sql-database-reader` on `sfx-identity-database` (the binding `list-agent-memories` uses), return `sda-authority-transformation-port.v1`, reading the run evidence the estate already keeps (`evidence.run`, `evidence.run_completion`): a record counts when it is a run's whole outcome naming its contract, an identity's current record is its latest retained one, and no ledger, table or procedure is added. Their input and outcome contracts are estate-owned in `contracts/external/sfx-estate/` (each outcome holds each record as its own contract plus `observed`/`since`, `closed` and `restorationVerified`, none a code), built by `scripts/gcp-integration/queries/queries.mjs`. One flight each, five steps (declare, variants, read back, conformance, first call), at its plan digest:

| Flight | Capability | Request | Plan digest | First call |
|---|---|---|---|---|
| Q1 | `read-service-conditions` | U20 | `7171b94e6e6a383a171fd2635e33294ef0926d000baf622d9ad28b57ba54b050` | READ |
| Q2 | `list-incidents` | U19 | `1b1ef170c6e83867d2d1044ef2814eda8799648d6062d965f42e7a89856aaa66` | READ |
| Q3 | `read-incident` | U19 | `2a21e10f5a89d3ce938d6a1aad5682da563b4ac0f68bc8886226a074ca63b1f7` | NOT_FOUND |
| Q4 | `list-rehearsals` | U19 | `e66a9ba8ad340ced6084bf7a7aacbf1ed3fed61c71d26f0dbcd30ea261d701ad` | READ |
| Q5 | `read-rehearsal` | U19 | `c19410de437364eac6edc9d0c1b6a28e0a0d41ee3efb164cdd56044625222ea8` | NOT_FOUND |
| Q6 | `read-run-advisory` | U21 | `403f2282685a449a0720843516926d52a207627e089665b9dca130a0b89ff2b6` | READ, none for run `82edb03d` |
| Q7 | `read-program-decision` | F02 | `08375f0099cda9e1e2bac714155b4908a87f1a3366530cdfe3dc67002ef403ef` | Family `program-decision` (added 2026-11-14 for [consumer stability](consumer-stability-audit.md) F02: the estate's decision on a program's progression and assessment; authored offline, nothing sent) |

None is flown. Each waits on two things: the owner's decision on the caller binding found while declaring them (FE3: `POST /runs` registers a run under the caller's session, but a capability's input `principalId` is whatever the caller claims; sfx-api `21e7499` refuses a claimed principal for `accept-hosted-execution-profile` only, so any signed-in caller naming another principal would read that principal's records, as `list-principal-runs`, `read-run-evidence` and `read-principal-html-receipts` already allow; only the admission can bind the input principal to the caller, a change the boundary decision reserves to the owner, and the lead's recommendation is to generalize `21e7499`'s refusal to every capability whose input names a principal), and the owner's approval at each flight's digest (`approve-flight-plan`'s `ownerStatement`). The estate still lacks the writers of the records (the circuit's nine capabilities), and a scope wider than the caller's own runs needs a delegation (RD4, U39). In the workbench, a declared query is a `policy/workbench` action whose `keeps` names its surface (`workbench/query-capture`), and nothing else.

These are supporting reads, not additional steps in the nine-capability response circuit. An existing capability that fulfills a responsibility should be reused. Until one is admitted, show retained evidence or an explicit unavailable state; do not invent a route or silently launch a query run on page view.

### 3.6 What a response protocol needs from a flight plan

The source (section 4) builds protocols on seven elements of a flight plan. Three exist in kind, and four are the program's proposals or this plan's units.

| The source's element | Declared today | Gap |
|---|---|---|
| Promised experience | A flight's promise: a statement and obligations, each with its evidence. A service's promise, in its declaration | None in kind. A response flight's promise names the service's |
| Applicable SLO | Proposed only: the four objectives, none adopted | Unit 9 and the program's owner input 2 |
| Workload and provider profile | Proposed: the operating envelope and the three limits (Demonstration 1, unit 5), the provider's registry rows (unit 4) | Units 4 and 5 |
| Scenario blueprint | The registry's declared scenarios, verified one at a time. The plan set has no "blueprint" | The incident scenarios (RS1) |
| Failure and recovery variants | Proposed: the route's outcome (`DELIVERED`, `PARTIAL`, `NO_EVIDENCE`, `NOT_DELIVERED`, a named refusal) and the declared recovery behavior. Declared (FE2): a step's `recover`. `fly-flight-step` sends the recover step with the failed attempt's evidence, answers `CONTINUE` or `STOP` and keeps every attempt, and the plan's report shows each step's recovery before approval. The shape of `recover` is not published | Unit 7, and the protocol, whose acts are steps with their `recover` |
| Authority profile | Clearance: the owner's statement with a plan's digest, one plan at a time (`approve-flight-plan`; `resolve-flight-clearance`, whose policy is not readable because `flight-clearance.v1` is an open object; `assign-` and `fly-workflow-run` check it again, and `NOT_CLEARED` stops them). No standing clearance for a class of act is declared (FE2) | The response profile is a new declaration (RS1): which low-risk acts are delegated in advance, to whom. How a delegation meets a clearance policy is U38 |
| Required evidence | Each obligation's evidence, each step's expectation, the closure per obligation | The restoration condition (RV1) |
| A person in the response (FE2) | A unit of work goes to a work group's workers, never to a person. A person enters a run only as the owner's decision point: `await-owner-decision` waits (`AWAITING_DECISION`) until `record-owner-decision` records the decision | Command, operations and communications held by people are the estate's delegations (RD4). Whether a person with `operations` who is not the owner may decide is U39 |

**Work class** (FE2). A workflow names its run's work class, and `workflow-run.v1` answers `workClass` as an open string; which work classes `review-flight-plan` accepts is not published (`record-flight-plan` takes the plan as an untyped `stepsJson`). A response flight's work class comes from its workflow, and RS1's first review shows whether it is accepted.

**Words.** A *flight recording* here is the estate's: what `fly-flight-plan` opens and closes. The realization also uses the words for a capture of the JVM's process; in this plan that is a JVM capture.

## 4. The architecture it holds to

The target model of [architecture.md](architecture.md) (section 3) applies to all of this, the estate's circuit and the tooling included: an invariant core, a variability shell, and contracts between them. Dependencies point inward. Every boundary has a JSON Schema contract, and a contract that isn't enforced doesn't count. An invariant is a constraint in a schema, so weakening one is a version and a review, never a data edit. A change in the facts is a data edit.

### 4.1 Rings

| Element | Ring | Why |
|---|---|---|
| The laws of the circuit (RI1–RI16): three things stay distinct, absence is not health, recovery is not restoration, authority is explicit, repeats do not multiply, learning keeps its failures | 0 | Every incident on every provider depends on them. Each is written as a constraint in a contract (4.2) |
| The nine capabilities' responsibilities and the circuit's order (3.3) | 0, in the estate | One responsibility, one declared result and one evidence contract each. Changing one is a governed change with a review |
| In the workbench: the incident reads; the three facts the frame draws itself (3.4); the content-free state answer; keeping a closed incident as it was read; the advisory, statement by statement; the propose post's order (same-origin → content type → body limit → signed token → input contract); which capabilities may be admitted; which role opens which surface | 0 | Security and truth behavior. None of it moves when a protocol, a view or a word changes |
| The record contracts; the protocol and response-profile contracts | 1 | Shared by the capabilities that write them, the tooling that validates them, the API that projects them and the workbench that reads them |
| The workbench's contracts: view data, kept incident, state answer, posts, policy | 1 | The server's boundaries with its views, its store and the API |
| Protocols, scenarios, response profiles, objectives, thresholds, restoration conditions, alert policies | 2 | They change as the service is understood. Each is a declaration, changed through the governed change, with no release of any component (invariant G) |
| Signals, conditions, incidents, acts, communications, findings, hypotheses, rehearsals | 2 | Facts: they record the state of the world. 0..n, with status and provenance as contracted fields (4.3) |
| How a record looks: its outcome view | 2 | Stored content, edited on the Views tab with no commit and no deploy (W10) |
| The pages' frame, styles and words; the services and the program shown | 2 | Presentation, and declared lists |
| Intervals and bounds (`src/policy/workbench.json`); the environment's facts (`infra/gcp-integration/environment.json`); the tooling's limits (`scripts/gcp-integration/limits.json`) | 2 | Policy and facts are data, each with a contract. No literal in the site's code or the tooling's (rule 4) |
| The tooling's code, and the environment's revisions | Outside the rings; the revisions are 2 | Owner-run, never in the image, and nothing under `src/` imports it. Every value it reads, writes or sends is validated by a contract first (`tool-validator`) |

**Nothing here is new in kind.** Each piece reuses a pattern the site already has:

| Pattern, as built | Reused for |
|---|---|
| Estate readings and provider inspections: an answer read with the person's own session, validated, kept with who read it, when, and its digest | A closed incident, kept as it was read (RD7) |
| A running turn: the page polls a content-free state answer, and the server-rendered card is swapped in | An active incident's page |
| Outcome views: a closed vocabulary of primitives, bound by pointers, chosen by the outcome's contract | Every incident record (RD5) |
| Declared actions: a closed map, each capability `const`, admitted only by an approval | The incident's acts (RD6) |
| The program board: declared data, states derived | The reliability program (RD2) |
| Operator tooling: contracts for every input, output and answer; facts and limits as data | The new capabilities' build, and the environment's new revision |

### 4.2 The invariants, as constraints

These come on top of the invariants the status line names. Each is stated in a schema wherever a schema can state it, at one of two boundaries:

- **Where a record is written.** The record contracts are this program's to declare (7.6), so a law of the circuit is a constraint in the record itself. It is enforced when the record is produced: by the estate's own validation where that enforces the keyword, and by each unit, which reads its record back and validates it against the contract as flown (7.6, FE7).
- **Where the workbench reads.** The workbench does not validate a record against its contract: that would make every code the estate adds a website release, against invariant G. Its read contract pins only the members the frame reads, and its view data pins what a page may show.

What no schema can express is Ring 0 structure, and is named as such. The constraints are proposals until the contracts are written.

| Id | Invariant | From | Carried by |
|---|---|---|---|
| **RI1** | **Three things stay distinct.** A signal, an incident and a request are separate objects with their own identities, linked explicitly. A signal keeps its source's identity through every correlation, and its kind is never merged with another's | The source, 1 and 4 | The signal's record: `required` its one identity (made from its source and the source's identity for it), its source, its kind and its payload's digest; `kind` an `enum` of three. A condition's signals and an incident's conditions and obligations are lists of identities (`uniqueItems`), never copies. That each identity resolves within one answer is `x-refersTo`, which the suite checks on the contracts' examples and the crawl's answers; at run time an identity that does not resolve is shown as unresolved (X8). `workbench/view` v4: three collections, each `x-uniqueBy` its identity |
| **RI2** | **The workbench has no incident authority.** It keeps no incident of its own and has no post that sets a state, a severity, an owner, a responsibility or a closure. Every change to an incident is the output of a declared capability's run | The source, 8 | `workbench/input/propose` v1: `additionalProperties: false`, `intent` `const`, the act by identifier, the action a `$ref` to the generated `workbench-action-ids`. No post has a member for a state, so none can be sent. `workbench/incident-capture` v1 requires who read it, when, and the digest: what is kept is always someone's read of the estate's record |
| **RI3** | **An emergency widens nothing.** A response act is admitted from the workbench only by an explicit post that names its exact payload, approved by the person, once (W1, W2), for a capability the policy pins. A model may propose an act; a proposal is shown as one and admits nothing. What a response profile delegated in advance is executed by the estate and shown as executed under that delegation | The source, 5; the program ("not permission for a model to change infrastructure") | `policy/workbench` `actions`: each act's capability, namespace and input contract `const`, its approval `const` `card`, its role `const` `operations`. `policy/sfx-api`: `admitRun` stays the only POST to `/runs`, its `retry` `const false`. Ring 0 structure: the incident modules are handed read functions only (X2) |
| **RI4** | **The website is never the receiver.** No route accepts a provider's notification. Alerts reach the estate's admitted receiver | H1, W3, H7 | By absence, which the contracts enforce: the edge reads only declared headers, queries and posts, and no contract exists for a notification. `policy/endpoints` gains no path, `env` no setting, the image no package |
| **RI5** | **Absence of observation is not health.** A service with no current observation is unobserved, with since when. An empty cohort is no observations. A read that failed is unavailable. None is drawn as healthy | The source, 3; the program's counting rules | The condition's record: `UNOBSERVED` is in the `enum`, and any other value requires its observation time and at least one basis, an evaluation or a signal (`if`/`then`, `anyOf`). The evaluation: counts are required; a ratio is not, and an empty cohort has none. The read (U20): `observed` is a required boolean of its own, and `false` requires `since`. `workbench/view` v4: each block's `state` `enum` carries the absences of 6.4, and content members are allowed only in the `ok` state. The frame draws unobserved itself (3.4), so no view's map can color it |
| **RI6** | **Physical recovery is not restoration.** An act's success is physical evidence. Restoration is a separate assessment, from a new observation of the promised experience, and only it shows an incident as restored | The source, 4: "one of the governing laws" | The incident's record: `CLOSED_RESTORED` requires its restoration assessment (`if`/`then`). The restoration's record: `VERIFIED` requires the observation and the condition it was held to. The response's record has no member that states restoration. The read (U19): `restorationVerified` is a required boolean of its own. `workbench/view` v4: the response and the restoration are separate required members, and the frame draws verified itself (3.4) |
| **RI7** | **Recovery erases nothing.** A missed deadline stays missed and a late delivery stays late. A closed incident keeps both, and renders as it was read | The source, 9; invariant A; X6 | An obligation's `state` `enum` keeps met, late and missed apart, and is required on a closed incident; the evaluation keeps `late` as its own count. Ring 0 structure: each read of a closed incident is written create-only under `<incident id>.<sequence>` and never updated. No check covers a create-only write today (section 10) |
| **RI8** | **Severity and ownership are answers.** Severity is what the impact assessment answered, shown with its criteria. Every active incident shows the accountable owner its record names, and one whose record names none says so. Command, operations and communications are the estate's delegations, shown as answered | The source, 5 | Where it is written, the incident's record requires its owner, and its severity with at least one criterion. The workbench's read contract leaves the owner optional and the frame's owner block has a `state`, named or none: a record that reaches the workbench without an owner is shown as that fault, not hidden as an unavailable read. `policy/access` v4's role `enum` is unchanged (RD4) |
| **RI9** | **Uncertain stays uncertain.** An act whose effect is not established is shown as uncertain, with what may repeat as declared. Nothing is retried on its own | Invariant C; X5; W4 | An act's record requires its effect and whether it is established; a done state requires that it is (`if`/`then`); `UNCERTAIN` is in the `enum`. The workbench has no retry operation (`admitRun.retry` `const false`) |
| **RI10** | **An advisory says only what is retained.** The person whose request is affected sees an advisory in their own conversation, statement by statement. A statement appears only with the retained fact it rests on. It names nobody else's request and nothing of the incident's inside | The source, 8; W6; X8 | `workbench/view` v4: a statement requires its kind and at least one evidence reference; a reference is this run, a kept digest or the service's state (an `enum`) and, with `additionalProperties: false`, has no member that could hold a run's or an incident's identity. Ring 0 structure, since no schema tells one person's run from another's: the read is the turn's own run under the person's own session, an answer about another run is never used (H4), and a kept digest is shown only when the turn itself kept it |
| **RI11** | **Private to operations.** Signals, incidents, response plans, communications to responders, learning and rehearsals need the `operations` role. A row about another person's request links only when the viewer owns it | GD6; W6; X7 | `policy/workbench` v4 `surfaces`: the role each network surface needs, each `const` and each from the access contract's list (H8). The gate reads it. Today the role is a literal in code, twice (`src/server/workbench/admin.js`); both move there in the same change, so this plan adds none. `workbench/view` v4: an obligation's link is allowed only when `owned` is `const true` |
| **RI12** | **A record's shape is data.** Every incident record is an outcome that names its contract, drawn through the view published for it or generically, with the exact data one tab away. No module names a record's contract, a capability or a state code; the frame knows only the three facts of 3.4 | W10; invariant G | V1–V4's contracts and the generated primitive dispatch. The read contracts pin no code (section 8). `content/workbench-operations` v1 refuses a string shaped like a capability id (X1's pattern) or like a contract id (V1's pattern for `contractId`) |
| **RI13** | **Repeats are counted, never multiplied.** Several notifications of one condition show as one condition, its count and its source identities. Nothing in the workbench creates an incident, a response or an advisory from a repeat | The source, 3 | The observation's input contract requires the provider's own identity for the notification, which the admission's key is made from. A signal has one identity, a condition's signals are `uniqueItems`, and a signal's `notifications` is an integer of at least 1. RI2 leaves the workbench nothing to create |
| **RI14** | **Learning keeps its failures.** A hypothesis that did not hold in rehearsal stays in the record as not held. Nothing becomes a rule by being seen twice: a correction enters only through the governed change | The source, 7; the program ("a model … does not promote that proposal into authority") | A hypothesis's `state` `enum` includes not held; promoted requires its rehearsal and its change, whose closure is `const` `PROMISE_CLOSED` (`if`/`then`) |
| **RI15** | **Measures stay apart.** Objective attainment, detection to recognition, response time, restoration time, repeated incidents and rehearsals are shown side by side, with their counts. There is no composite, and a rehearsal's incident is never counted with real ones | The source, 9; the program ("protect the measurement") | `workbench/view` v4 `measures`: `additionalProperties: false` with exactly the six members, each requiring its count and its cohort (an `enum`: service or rehearsal). Every record requires its cohort |
| **RI16** | **Bounded, and silent in logs.** What the workbench keeps of an incident is bounded by policy, and a log line names incident, signal and run identifiers and dispositions, never a signal's payload, a communication's text or an advisory | X4, X9 | `policy/workbench` v4: every interval and bound with a range; `maxItems` and `maxLength` in the kept incident. `observed/log-record` v6 refuses those fields |

### 4.3 Facts are variability

Signals, incidents, acts, findings and rehearsals record the state of the world. The five rules of architecture.md's "Facts are variability" apply to them as they do to releases and open roles:

1. **Every fact collection is 0..n.** No contract puts `minItems: 1` on signals of a service, incidents, acts, communications, findings, hypotheses or rehearsals. Each empty state is data in the copy file, and the page renders it generically. "No incidents" is a state of the world, not an error.
2. **Status and provenance are contracted fields from shared definitions,** rendered generically: an evidence reference (a source's identity, a run, a digest), who read a kept record and when (the existing `capturedBy`), the cohort (service or rehearsal), and the absence states. A fact changing state is a field in an answer, never an edit to a page.
3. **Removing content never removes capability.** With no evaluation, no protocol and no incident, which is today, every tab, route, view and contract still stands, and says "not declared". An archived view falls back to the generic one.
4. **Generated lists handle the empty set.** The generated action ids accept nothing today and gain each act as its capability is declared. The program and project ids gain the new program from its data.
5. **Non-empty is for composition only.** A condition other than unobserved must rest on at least one observation (an evaluation or a signal), a severity on at least one criterion, an advisory's statement on at least one fact: without it the object means nothing. A response plan with no permitted act is meaningful (a person is required), so it is 0..n.

A provider's name is a fact too. A signal's source is an identifier as answered, never an `enum` in the website, so Apigee or a system outside Google Cloud joins as a source of signals with no website change. The three *kinds* of signal are meaning, and stay a closed list. A state code is a fact too: the frame reads none (3.4), so the estate can add one and only the record's view needs a label for it.

### 4.4 What each change takes

The test of the boundaries: a change in the first group must never need code or a contract version. If one does, the boundary is in the wrong place.

| Change | Takes |
|---|---|
| A new incident, signal, finding or rehearsal | Nothing. It is a fact |
| A new protocol, scenario or response profile; a changed threshold, objective or restoration condition | A declaration in the estate, through the governed change. No website change, no deploy |
| How a record looks | Its outcome view, on the Views tab. No commit, no deploy |
| A new state code in a record | The estate's record contract, and a label and tone in the record's view. No website change (3.4) |
| A new provider as a source of signals | The estate's binding. No website change; one line in `src/content/workbench-services.json` only if the Providers tab should show it |
| A new service whose levels are shown | Nothing in the website: the evaluation and the condition's read name the services they cover (U20). Offering it in the composer is the existing data edit |
| A unit, a question or an owner input of the program | A data edit in `src/content/workbench-programs.json` |
| The frame's words | `src/content/workbench-operations.json` |
| An interval or a bound | `src/policy/workbench.json`, within its contract's range |
| A resource in Google Cloud | A revision under `infra/gcp-integration/`, planned and applied through the estate, at a digest the owner approved. A new kind of fact that a tool must read about it joins `environment.json`, whose contract is closed: that is a version of `gcp-integration/environment`, since it is a new member and not a new value |
| *Deliberately harder:* a new capability the workbench may admit | A `policy/workbench` schema version, and a review (RI3) |
| *Deliberately harder:* a new primitive | Code, a contract and a review (V3) |
| *Deliberately harder:* a law of the circuit | A record contract's version, and a review |

### 4.5 Statements this plan changes

| Stated today | Where | Becomes | By | Carried by |
|---|---|---|---|---|
| The workbench may admit "the OV3 entry, and declared actions as a closed map (none declared yet)"; the GCP plan's 6.8 lists five actions | architecture.md 3; the GCP plan 6.8 | The closed map also names the incident's acts (7.5), each capability `const`, each added in the policy version that ships with its declared capability | RD6 | `policy/workbench` v4 and later |
| An action's `about` is "the turn it refers to" | The GCP plan 6.4 | An action may be about an incident, by its identifier; a conversation started from an incident records it, as one started from a board records its unit | RD6 | `workbench/journey` v2 and `workbench/conversation` v4, each new member optional (X10) |
| `operations` gives "the network's Service levels tab, and the projects that declare the role" | workbench.md, "Who can use it"; GD6 | Also signals, incidents and rehearsals, and proposing an incident's acts. What an act may do is still the estate's authority | RD3, RD4 | `policy/access` v4 is unchanged; the role's `$comment` there is reworded (an annotation, so no version). workbench.md's table |
| Which role opens a workbench surface is a literal in code (`roles.includes('operations')`, twice) | `src/server/workbench/admin.js` | It is policy data: each network surface's role, `const`, from the access contract's list | RI11 | `policy/workbench` v4 `surfaces` |
| The network's tabs are overview, providers and service levels; the Service levels tab has one state | `workbench/view` v3 | Incidents and Rehearsals join; Service levels gains its evaluated and absent states | RD3 | `workbench/view` v4 |
| Service levels and provider facts are captures: a stored result, and viewing reads nothing | GD10 | The person approves a declared estate query capability. Its result becomes the surface's captured answer; polling follows that already approved run only. Refreshing business evidence requires a new approved invocation. Show the answer's observation time | RD7 | Estate capability input/outcome contracts; existing Host operations; bounded capture policy |
| Estate reads happen for the catalog, the declarations and an inspection | architecture.md 7.2, SideFX API (estate) and (declarations) | Conditions, incidents and rehearsals arrive as declared capability outcomes; advisory facts arrive through existing run evidence or an approved estate query. No Host operation is added | RD7, RD8 | `architecture/sfx-api-boundary`; estate-owned capability contracts |
| "A preview uses only the editor's own retained outcomes" | V8 | Also the records of a kept incident, for an editor who holds `operations` as well as `views`. A record the circuit produced is in no turn of the editor's, so without this its view could not be previewed. A view still stores no outcome data | RD5 | `workbench/views-page` v3; `query/workbench` v4 (`sample` may name a kept incident's record) |
| Pub/Sub is not in the MVP; asynchronous delivery waits for its trigger | The program, "Candidates and their triggers"; provider verticals, 3 | The trigger is met by one event, the alert, with two independently authorized consumers. Pub/Sub carries that event and nothing else. The vertical's own experiment is not started by this | RD11 | The plan set, edited in the commit that starts SL2 |
| "Past turns render from the store and never call the API" | workbench.md, "A turn's life", step 5 (W5) | A finished turn remains immutable (X6). Show its retained estate advisory and its age. If a fresh later answer is needed, the person approves an estate query capability; viewing does not create a run or an advisory endpoint | RD8 | Existing run/output/evidence contracts; estate query input/outcome and consumer capture contracts |
| The environment declares nine Google services | The bootstrap's configuration; revision 1c | It also declares Cloud Monitoring, Cloud Logging and Pub/Sub, and Service Health with LT1 | SL2 | A new revision under `infra/gcp-integration/`, applied by an owner-approved flight, after the owner's bootstrap run grants the infrastructure account the roles it needs |
| A finished run's evidence is read once at its end, for the review's Basis and Timing | `src/server/workbench/review.js`; the GCP plan 6.4 | Also on the person's own run page, for any of their runs, with the retained-run read added. The account is kept once only when the evidence is complete | 7.8 | `workbench/run-account` v1; `workbench/view` v4 (the runs pages); `query/workbench` v4 (`run`, the run's `tab`); `external/sfx-api/retained` v1, now read by the site (runtime-validator) |
| The OV3 entry admits `{objective}` | `src/sfx-api/runs.js`; `policy/workbench` | It also admits a kept continuation's resume input, as an act approved once | 7.8, after U23 | `policy/workbench` (the OV3 entry's input contract), a version and a review |
| The build introduced optional incident reads and fake responses before any Host publication | Existing implementation, 2026-11-13/14 | This violated the stable Host boundary. Keep the implementation record as migration debt; replace these reads with estate capabilities under RD7/RD8. Neither an optional policy entry nor a passing fake legitimizes a proposed Host path | Boundary correction, 2026-11-14; the earlier `readRunPage` precedent has the same defect | `architecture/sfx-api-boundary` intentionally rejects these entries; existing external answer schemas require migration **Removed 2026-11-14 (`421785d`, merged `22fc42b`; the page read in `cf1e452`):** the build's own rule, that each read of 7.4 joins `policy/sfx-api` as an optional operation ahead of its publication on the precedent of the review's page read (U8), was the violation, and so was that precedent. The six operations and `readRunPage` are gone from `policy/sfx-api` (v6: the fourteen established operations) and from every test policy; their contracts, client and fake endpoints are deleted; the boundary's shipped, permitted and exercised checks pass. |
| The actions engine waits for P0.2(j); `actions.js` is a stub | The GCP plan, 6.8 and A1 | Built: P0.2(j) was read on 2026-11-14 (7.5). The action ids are generated from the policy's contract, which permits each action as an optional entry with every member `const`, rather than from the shipped file, so a stored action turn stays readable when an action leaves the shipped policy (X10). The shipped policy still declares none | A1 (the GCP plan's), built with RS2 | `policy/workbench` v6 (`approve-plan` optional); `external/sfx-api/action-approve-plan` v1 |
| A view publishes only when every member of every sample is accounted for | The outcome views plan, V5 | An optional binding whose member, or what it sits in, is null or empty accounts for that member: it shows its absence. Without it no record with a null member (an active incident's `closedAt`, a record naming no owner) could have a published view | IN3 | `src/lib/outcome-view.js` (Ring 0); V5's own words are unchanged |
| The state answer carries each running turn's observation state and progress revision | workbench.md, "A turn's life" (GD9) | It also carries the advisory's revision, so the running card is swapped in when the advisory changes; still no word, label or code | RD8, RS4 | `workbench/state` v3 |

**Kept on purpose:**
- **No new role** (RD4), and nothing public: no route, page, header or cookie (H6, H11, W8, G13).
- **Admission.** Only an explicit post admits, once, and the client never retries it (W1, W2).
- **State answers carry no content** (GD9). The incident's state answer carries a revision and whether the read held, and nothing else.
- **A finished turn is never rewritten** (W5, X6). The response restores the service; it never delivers a person's review for them (RD8).
- **Kept incidents stay readable.** A kept incident stores each record as answered: an object that names its contract, bounded, and never validated against that contract's version. So a new version of a record never makes a kept incident unreadable, and `workbench/incident-capture` itself changes only additively, or with a declared migration on read (X10).
- **The estate reads no telemetry.** The observation reads the alert's notification, not the telemetry behind it, so the program's trigger "telemetry read by the estate" is not pulled.
- **No new follower.** An incident is read inside a request. The bearer is held no longer than today (X11).
- **No runtime dependency.** Validators are generated; the image still has no `node_modules`, and no Google client library enters the site or the tooling.
- **The site-wide CSP and the two response classes** (GD12).
- **The deployment.** It gains no step and no check ([deploy.md](deploy.md#what-changes-the-deployment)).

## 5. Design choices

Each follows from the source, an invariant, the architecture or the program, so none is left for the owner to decide. The design pass and the build work from them as written.

| Id | Choice | Settled by |
|---|---|---|
| RD1 | **The first incident is Demonstration 2's fourth disturbance:** the renderer on GKE is delayed or unavailable while a review's page is rendered. The analysis is complete and kept; the page is not established; the deadline is near | The source's example (4) and its first proof (9). The program already states this disturbance, its expected outcome (`NOT_DELIVERED`, with what exists and the next action; the page then rendered from the retained review) and its recovery acts |
| RD2 | **One program on the board, five proof steps.** "Reliability and incident operations" is a declared program on its own project, seen by `operations`. Its demonstrations are the source's five steps, and its units name the GCP program's units they depend on | GD7 and GD15: a plan is declared data on a project's board. A project names one program, and the GCP program's done-when is its MVP's |
| RD3 | **It lives on the OV3 network page, for `operations`.** Service levels gains each service's condition, its signals and the measures. Two tabs join: Incidents and Rehearsals. An incident is a page of its own | GD6 put the operations machinery there. The source's requested information is estate variability, not authorization to extend the Host API |
| RD4 | **No new role.** `operations` opens the surface. Who commands, operates and communicates in an incident, and who may approve an act, are the estate's delegations, shown as answered. An approval the estate refuses shows as refused | The source (5): "existing identity and delegated authority, rather than … an independent organizational hierarchy". H8 |
| RD5 | **Every incident record is drawn through an outcome view.** The page's frame is the workbench's; what a record says is drawn by its published view, or generically | W10, invariant G. A view is data, so a new record shape needs no deploy; only a new primitive is code |
| RD6 | **An act is a declared action in the actor's own conversation,** proposed from the incident's page, approved on its card, followed and kept like any turn | The GCP plan 6.8 and W1; W6 keeps the conversation the actor's. The board's unit is the precedent for recording where a conversation started |
| RD7 | **An estate capability answers the incident surface.** The person explicitly approves the query through the existing admission path. The consumer follows that run with existing reads and keeps its outcome with caller, observation time and digest. Only the estate decides closure/restoration. Polling observes the approved run; it never admits another query. Show stale or absent evidence honestly. Until U19 is declared, show retained outcomes or unavailable | W1, W2, W5, W6, X6, H7, X8. This supersedes applying GD14's “never a run in order to read” to a legitimate declared query capability; it still forbids hidden runs on viewing/polling |
| RD8 | **The estate owns the advisory; existing run evidence carries it.** Each statement cites its fact. Retain the final advisory with the turn once. After an ended run, show retained evidence; a fresh advisory requires an approved estate query if needed. No `/advisory` Host operation is added. Service restoration and delivery to the person remain distinct estate facts, and any next action remains theirs to approve | The source's evidence requirement; W1, W2, W5, W6, X6, X7; the stable Host boundary |
| RD9 | **The website receives nothing from Google.** The alert's second consumer is the estate's receiver | RI4 |
| RD10 | **Counts first, burn second.** The Service levels tab leads with counts and the bad outcomes; a burn alert is a signal, not the headline | The program: "at pilot volume a burn rate is unstable, so the report with counts stays primary and every bad outcome is read individually" |
| RD11 | **Two channels for one alert:** the responsible owner's, as unit 9 has it, and a Pub/Sub channel for the estate. The topic and the receiver's subscription belong to the environment's profile; the alert policies stay where unit 9 puts them | The source (3): Pub/Sub for automation, and redundant channels because delivery paths fail independently. The program's own trigger (4.5) |
| RD12 | **A rehearsal says it is one, everywhere.** Its disturbance is confined (FE5), its records carry their cohort, and every screen of a rehearsal's incident is labeled | The source (2): "an isolated environment". The program's bounded dimension "experiment cohort", and "protect the measurement" |
| RD13 | **The words of section 6.6** | The source's vocabulary, GD8, and the collision with Cloud Monitoring's "incident" (3.1) |

## 6. Design brief

The design pass produces HTML screens in `designs/incident-operations/`, in the same family as [designs/gcp-integration/](../designs/gcp-integration/index.html) and [designs/outcome-views/](../designs/outcome-views/index.html).

### 6.1 What to deliver

| File | What |
|---|---|
| `index.html` | The review page: the screens framed, the circuit, the rules, the design choices, the design system (6.9) |
| `workbench.html` | The clickable prototype: one hash route per screen (the keys of 6.3), `+still` to stop motion and `+embed` to hide the prototype's own controls. Sample data, no network calls, dark only |
| `css/site.css`, `css/workbench.css`, `css/workbench-machinery.css`, `css/workbench-views.css` | Snapshots of the live stylesheets, each with a first line naming the commit it was taken at. The live file is the truth |
| `css/operations.css` | The new components. Every class is new and `wb-` prefixed, so a build can lift the file as it is; `gx-` marks the prototype's controls, which a build drops. An element's base style is its final state |
| `js/operations.js` | Helpers, the sample data, the chrome, the screens, the router. The records are data, and the screens draw them through view declarations, as `designs/outcome-views/js/outcomes.js` does |
| `js/art.js` | The live sprite and emblems, and the new icons: 24 px grid, 1.7 stroke, round caps and joins, `currentColor` |

The chrome repeats the live workbench's markup (the rail, the sidebar, the top bar, the network page's tab bar, the review panel). Designs never ship: the image carries only `src/`, `public/`, `server.js` and `package.json`. The review page is published privately for the owner's review.

### 6.2 The story to tell

One incident, start to finish, with invented times, identifiers and digests, on the fictional companies the GCP integration design uses. Every screen is a moment of it:

1. A person asks for the executive financial review of a company and approves it. The analysis completes and is kept. The render step starts, and the renderer stops answering.
2. **Service evidence:** the run's page is not established and its deadline is near. **Physical evidence:** Cloud Monitoring reports the renderer's workload unavailable, three notifications of one condition. The two are correlated; neither proves the other.
3. The evaluation shows one obligation threatened. The impact names one service, the capabilities under it, one consumer. An incident is established, with its owner and its severity.
4. The protocol for a renderer unavailable while a page is rendered applies. Restarting the workload is delegated in advance. Switching the page capability to the in-kernel renderer needs an approval. Generating the review again is not permitted. Rendering again from the kept review is not an act of the response at all: it is the route's own declared recovery, inside the person's request.
5. The restart runs under its delegation. Its effect is uncertain, then established. Kubernetes reports the workload ready; recovery stays unverified.
6. The person's request is still open. Its render is repeated from the kept review, and the page is delivered and verified, after the deadline. A new observation of the promised experience meets the restoration condition; recovery is verified. The incident closes as restored, and the delivery stays late.
7. The person saw, in order: "Your review is delayed. Your request and completed analysis have been retained. We are working to restore report delivery." Then the review, delivered after its deadline.
8. The finding: the renderer becomes unavailable when concurrent requests pass its tested envelope. One hypothesis does not hold in rehearsal and stays in the record. A second holds, and its correction passes through the governed change. The next flight starts with the corrected profile.

Variants the screens also need: no protocol applies and a person is required (screen 13); the person's request ended before delivery was restored (screen 16); a provider-reported event that may affect the service (screen 3).

### 6.3 The screens

Proof steps are the source's five (section 9). "Extends" names a screen of the GCP integration design.

| # | Key | Screen | For | Step | It shows | Built (2026-11-14) | Still missing |
|---|---|---|---|---|---|---|---|
| 1 | `service-levels` | Service levels, evaluated | Operations | 1 | Each objective with its counts first, then the percentage; each service's condition; every bad outcome as a row, linked to its incident when there is one; the reconciliation; burn signals second; "Evaluate now" as an approval. Extends 15 | Yes: conditions, signals and channels, the latest kept evaluation through its view, counts first, the latest kept conditions outcome with whose and how old, not declared while none is kept | An approved `read-service-conditions` outcome (U20: declared offline, flight Q1 built, awaiting the owner's approval); an evaluation to keep and "Evaluate now" (unit 9's capability, not declared) |
| 2 | `signals` | A service's signals | Operations | 1 | Each signal with its kind, its source and the source's identity, how many notifications repeated it, and what it was taken as: kept as a trend, part of a condition, part of an incident. The channel's own state | Yes | An approved `read-service-conditions` outcome (U20: declared offline, flight Q1 built, awaiting the owner's approval) |
| 3 | `signal` | One signal | Operations | 1, 2 | Its evidence as the source gave it, its digest, the condition it was classified into, what it was correlated with and why. Service evidence and physical evidence side by side. A provider-reported event as "may affect" | Yes: the source's payload verbatim, correlations, "may affect" | An approved `read-service-conditions` outcome (U20: declared offline, flight Q1 built, awaiting the owner's approval) |
| 4 | `incidents` | Incidents | Operations | 2 | Active and closed incidents: each one's three states, its severity, its owner, the service, when it began | Yes: as kept (the latest list outcome and each incident's own), whose and how old, rehearsals apart | An approved `list-incidents` outcome (U19: declared offline, flight Q2 built, awaiting the owner's approval) |
| 5 | `incident` | An incident | Operations | 2–4 | The source's panel: the service, the three states, the title as answered, the four steps (signal correlated, impact established, response in progress, restoration pending verification), the owner, who holds command, operations and communications, the timeline | Yes: the head with the frame's three facts and the owner (or its fault), the sections, the poll | An approved `read-incident` outcome (U19: declared offline, flight Q3 built, awaiting the owner's approval) |
| 6 | `impact` | Impact | Operations | 2 | The affected capabilities as a graph, from the service down to the workload; the obligations, each threatened, missed or met; the consumers; the severity with the criteria that set it | Yes: the graph through `relations`, with its list form on a phone | An approved `read-incident` outcome (U19: declared offline, flight Q3 built, awaiting the owner's approval) |
| 7 | `response-plan` | The response plan | Operations | 3 | The protocol that applies; each permitted act, its kind and its authority (delegated in advance, or needing an approval and whose); what is not permitted; when a person is required. What a model proposed, marked as proposed | Yes: each act with its kind and authority in FE2's words; a delegated act as executed; a model's proposal marked | An approved `read-incident` outcome (U19: declared offline, flight Q3 built, awaiting the owner's approval); every act's capability (FE1: none declared) |
| 8 | `approve-act` | Approve one act | Operations | 3 | The approval card in the responder's own conversation: exactly what will run, on what, under which authority, as whom, its expected effect and what may repeat. The refused state | Yes: proposed into the responder's own conversation, the card, approval through A1 (on the crawl's declared `approve-plan`) | A declared act in production (RS1); who may decide (U39) |
| 9 | `responding` | Response under way | Operations | 3 | Each act with its recording: delegated acts as executed under their delegation, approved acts followed like any run, a person's responsibilities with who holds them. An act whose effect is not established | Yes: acts with their recordings, an uncertain effect, responsibilities | An approved `read-incident` outcome (U19: declared offline, flight Q3 built, awaiting the owner's approval) |
| 10 | `communications` | Communications | Operations | 3 | Each update, who it reached and when, each statement with its evidence. A drafted update waiting for its approval | Yes: each update with whom it reached and each statement's evidence | An approved `read-incident` outcome (U19: declared offline, flight Q3 built, awaiting the owner's approval); "Send an update" (its capability is not declared) |
| 11 | `recovery` | Recovery | Operations | 4 | The response's physical result beside the restoration assessment: pending, verified or not restored, with the observation and the condition it was held to | Yes: the physical result beside the restoration assessment | An approved `read-incident` outcome (U19: declared offline, flight Q3 built, awaiting the owner's approval) |
| 12 | `closed` | A closed incident | Operations | 4 | How it closed (restored or unresolved), what stays missed or late, its own times (detection to recognition, response, restoration), the way to its learning | Yes: its latest kept outcome, whose and how old, its times, what stays late or missed | An approved `read-incident` outcome (U19: declared offline, flight Q3 built, awaiting the owner's approval) |
| 13 | `no-protocol` | No protocol applies | Operations | 3 | A situation no protocol covers: nothing is offered to run, a person is required, ownership can be handed over | Yes: nothing offered, a person required, no owner named shown as that fault | An approved `read-incident` outcome (U19: declared offline, flight Q3 built, awaiting the owner's approval); the handover act (no capability declares one) |
| 14 | `advisory` | The advisory, while it runs | The person | 2–3 | Their own running turn with the advisory, each statement with its fact. Nothing of the incident's inside. Extends 3 | Yes: statement by statement, each with its fact; carried in the run's own events, kept once at its end | The estate emitting the advisory in a run's events or output (U21) |
| 15 | `delivered-late` | Delivered, after its deadline | The person | 4 | The review as delivered, late and saying so; the advisory's last state, kept with the turn. Extends 5 | Yes, but lateness only from the kept advisory's own statement | A declared deadline (U11; unit 9's objective is not adopted); the estate emitting the advisory in a run's events or output (U21) |
| 16 | `ended-undelivered` | Not delivered | The person | 4 | Their request ended before delivery was restored: what exists, what is missing, the retained advisory with its observation time, and the next action, which is theirs to approve. A fresh advisory query also requires approval (RD8). Extends 9 | Yes: what exists and what is missing as retained, its retained advisory with its age, a fresh advisory said not declared (never read on viewing) | The next action (A2, U11); a fresh advisory, an approved `read-run-advisory` outcome (U21: flight Q6 built, awaiting approval) |
| 17 | `learning` | Learning | Operations | 5 | Findings with their evidence; a condition seen in several incidents; a candidate correction; each hypothesis as proposed, held or not held; a correction on its way through the governed change. Extends 17 and 18 | Yes: findings, hypotheses held or not held, a correction on its way | An approved `read-incident` outcome (U19: declared offline, flight Q3 built, awaiting the owner's approval) |
| 18 | `rehearsals` | Rehearsals | Operations | 5 | The declared scenarios and the rehearsals run of each, with their verdicts | Yes: scenarios and their rehearsals with verdicts, labelled as rehearsals | An approved `list-rehearsals` outcome (U19: flight Q4 built, awaiting approval); "Rehearse a scenario" (its capability is not declared) |
| 19 | `rehearsal` | One rehearsal | Operations | 5 | The disturbance, where it was confined, the predicted circuit beside the recording, step by step | Yes: predicted beside recorded through `comparison` | An approved `read-rehearsal` outcome (U19: flight Q5 built, awaiting approval) |
| 20 | `measures` | Measures | Operations | 5 | The six measures side by side over time, with their counts; real incidents and rehearsals apart; from kept evaluations | Yes: the six side by side with counts, rehearsals apart, per kept evaluation | An evaluation to keep (unit 9); a weekly series (a kept evaluation carries none) |
| 21 | `program` | The program | Operations | all | The board with the five proof steps, their units and what each waits on | Yes: on its own project, as data | Nothing |
| 22 | `states` | Every state, named | Gallery | — | Each code of the three states with its tone, an incident begun by an invariant violation, and every absence of 6.4 | Yes: the crawl renders every state the contracts allow (section 10) | Nothing |
| 23 | `runs` | Your runs | The person | — | Their own runs from every place one starts (a conversation, a board's unit, an incident's act, the SideFX CLI), each with its three facets apart: the run, the outcome, the evidence. Filters; "Inspect a run by its id" | Yes: filters, inspect by id, kept accounts | Runs started outside the workbench before their id is known (U25) |
| 24 | `run` | A run, inspected | The person | — | What was asked; the run, the outcome and the evidence apart; where it stopped and why, as answered; what it did, counted; the order with repeats counted; what was kept (the reply, a continuation); what the evidence cannot tell; the next acts. Drawn from the owner's real run `82edb03d` | Yes, on real answers (RN1) | A control turn's reason (U24) |
| 25 | `run-turns` | Turn by turn | The person | — | Each turn's decision, whether a model was consulted, the capabilities it called, whether its payloads were kept; repeats grouped; the answers that were kept | Yes, but without per-turn model, nested and payload columns: the events name executions, not the outcome's turns | The turn named on the events (U24) |
| 26 | `run-evidence` | What the evidence holds | The person | — | The ledger: the run store, the capture, the events, the payloads, the graph, the output, the summary, the calls, the continuation, the flight recording, the trust and the workbench's own reads, each with its state | Yes: the ledger, each read with why it was unavailable | Nothing |
| 27 | `run-failed` | A failed outcome | The person | — | A run that completed with a failed outcome: the failure as answered, verbatim and bounded; its steps; its evidence. Drawn from the owner's real run `5f9df689` | Yes, on real answers (`5f9df689`) | Nothing |
| 28 | `run-incomplete` | Evidence incomplete | The person | — | A run whose end was never seen: what the run store, the capture, the events and the stream each say, since when; Check now; nothing retried | Yes: what each source says, Check now, nothing retried or kept | Nothing |
| 29 | `act-run` | An act's flight | Operations | 3 | An incident act's run, which is a flight: its promise, its clearance, its recording, its verdict and its closure per obligation | Yes: the generic run page, the flight's records through their views | An act's flight in production (RS1) |

The Built column records the existing implementation. Optional incident/advisory HTTP adapters are migration debt under the 2026-11-14 boundary correction, not proof of conformance to RD7/RD8.

**Corrected 2026-11-14 (`421785d`, merged `22fc42b`):** the adapters are removed. The Built column now records the corrected path: each surface renders the latest kept outcome of an approved estate query run (`workbench/query-capture`), saying whose it is and how old, and says not declared with its request while none is kept; the advisory is the record the person's own run carries (RD8). Still missing names the declared capability each screen waits on (3.5).

Screens 23 to 29 were added at the owner's request of 2026-11-12 (section 13); 7.8 is their build.

### 6.4 States every screen draws

Each of these is a screen state in its own right, never a blank and never a healthy-looking default (RI5, X8).

| State | Says |
|---|---|
| Not declared | The estate declares no capability or protocol for this yet. This is the truth today for all of it |
| Not published | The estate holds it, and no read gives it to this consumer yet |
| Unobserved | No current observation of the service, with since when |
| None | Observed, and there is nothing: no signals, no incidents, no rehearsals. Facts are 0..n |
| Unavailable | The read failed just now. What was last read is shown as last read, never as current |
| As read | Whose read it is and when, for anything kept |
| Uncertain | An effect that is not established |
| Refused | An approval the estate did not accept, with its code |
| Rehearsal | This incident, record or measure belongs to a rehearsal |
| Partial | Evidence that exists for part of a run only, with the part it covers (added with 7.8) |

### 6.5 Rules the design holds

- **Nothing sets anything.** No control changes a state, a severity, an owner, a responsibility or a closure. Whatever changes an incident is offered as an act, and an act leads to an approval card that names exactly what runs and as whom (RI2, RI3).
- **Three states, three places.** The condition, the incident and the recovery are never folded into one status, one color or one icon (3.4).
- **The frame owns three facts.** Whether the service is observed, whether the incident is active or closed, and whether its restoration is verified are drawn by the page, above any record's view, and look the same on every screen. No view can restyle them (3.4).
- **Tones are earned.** A workload that is ready is neutral. Only a verified restoration is positive on recovery. No absence is positive (RI5, RI6).
- **Counts before percentages.** No composite score, no estimate, no time remaining, no percentage of progress (RD10, RI15, WD3).
- **Evidence is one step away.** Every fact shows where it came from: a source's identity, a run, a digest. Every record has its Data tab (RI12).
- **A proposal looks like a proposal.** What a model drafted names its author and is never styled as a decision (RI3).
- **Other people's requests** are rows without links (RI11).
- **The words about a service, a step or a state are data.** In the prototype they come from the sample records and their views, not from the page (X1).
- **Frame and data are told apart.** On every screen it is possible to say which part is the workbench's frame, which is a record drawn through its view, and which is an absence the page states. A screen that needs a record-specific layout in the frame is a finding (RI12).
- **Empty is designed.** Every list has its empty state, as data: no signals, no incidents, no acts yet, no findings (4.3).
- **Motion means something is being followed.** Still when finished.
- **The sample is labeled** on the review page and wherever a figure could be read as real.

### 6.6 Words

| Word | Means | Never |
|---|---|---|
| **Signal** | One observation from one source | "Alert" for anything but Google's own |
| **Alert** | Cloud Monitoring's, as a signal's source | "Incident" |
| **Condition** | What the estate classified signals as | |
| **Incident** | SideFX's: one identity, one response | Google's open alert |
| **Obligation** | A promised experience owed to someone | "Ticket", "request" where the promise is meant |
| **Protocol** | The declared rules for responding | "Runbook" as a page of prose |
| **Act** | One executed step of a response | "Fix" |
| **Delegated** | Permitted in advance by a response profile | "Automatic" |
| **Recovery** | The physical result of the acts | "Restored" |
| **Restoration** | The promised experience observed again | "Recovered" |
| **Unobserved** | No current observation | "Healthy", "OK", "No issues" |
| **Rehearsal** | An admitted disturbance, confined | "Chaos test", "drill" |
| **Advisory** | What the affected person is told | "Notice", which is the word for a redirect's message; "status update" |

The GCP integration's words stand: declared service, the review, basis, kept, the renderer (GD8).

### 6.7 Navigation and the expected behavior

The design covers the whole way in and around, not only the pages:

- **Tabs:** Overview, Providers, Service levels, Incidents, Rehearsals, Views, in one bar, each shown only to a viewer whose roles include it.
- **Breadcrumb:** OV3 network, then Incidents, then the incident's title as answered.
- **From anywhere:** how a person with `operations` learns that an incident is active without opening the network page. It shows the viewer's own last read, with when: never a live probe, and never another person's read.
- **From an incident:** to the service's levels, to each signal, to the conversation an act ran in, to the review's Timing for a request the viewer owns.
- **From the person's turn:** nothing leads into the incident.
- **Command palette:** the active incident, service levels, the latest rehearsal.
- **Keyboard:** the incident's sections and every tab bar move with the arrow keys, Home and End; Esc closes a panel.
- **Phones:** the tab bar scrolls; an incident's sections stack or open as a sheet; the graph has a list form.
- **Without scripts:** every tab and section is a link, every act a form post; polling is an enhancement, and "Check now" is a link.

### 6.8 Components

Use what exists first: the network's tab bar, the cards and rows of the Providers and Service levels tabs, the running card's steps and kept rows, the approval card, the result tile, the review panel, the program board, and the thirteen outcome primitives (`headline`, `figure`, `status`, `facts`, `score`, `table`, `list`, `callout`, `document`, `evidence`, `markdown`, `section`, `nested`) with their four tones.

Three record shapes may not compose from those. For each, the design first draws the record with the existing primitives, and proposes a new primitive only where that fails, saying what it adds (V3: a new primitive is code and a contract):

| Candidate | For | Would bind |
|---|---|---|
| `timeline` | An incident's history; a response's acts | An array of entries: a time, an actor, a kind, a line, its evidence |
| `relations` | The affected capabilities, from the service to the workload | Nodes with a label and a state; edges; a list form for phones |
| `comparison` | A rehearsal's prediction beside its recording | Two arrays matched by a key; a verdict per row |

No new design token is expected. The tones are the existing four; the three kinds of signal need a mark that is not a tone.

### 6.9 What the design decides, and the review page

The design decides the layout of the incident page (sections or tabs, and their order), how the three states are shown together, how an active incident is surfaced elsewhere, which of the three candidate primitives are needed, the new icons, and every phone layout. It does not reopen sections 3 to 5; if a screen cannot be drawn within them, that is a finding for the decision log, not a quiet departure.

The review page's sections, in order: the screens (grouped: service health, the incident, the person, learning and rehearsal, the program and the states; each tagged with who it is for, its proof step and the rules it shows); the circuit; three things kept apart; the rings (one screen marked up as frame, contract and data, and the table of 4.4: what each change takes); the rules (RI1–RI16, each with its screens); a record is data (one record and its view, annotated); navigation; what it reads (each read marked live, published, not published or new); the design choices (RD1–RD13, each with what settles it); the design system; the files. It has a "Decisions for you" section only if the design finds a question nothing here settles.

### 6.10 The design is done when

- All 22 screens exist as hash routes, at desktop and phone width, and each state of 6.4 is drawn at least once.
- The story of 6.2 can be followed from screen to screen, and the same identifiers, times and digests appear wherever the same thing is shown.
- No screen has a control that sets a state, and every act ends at an approval card.
- Every record on every screen is drawn from sample data through a view declaration, with its Data tab. Each sample record is one JSON object that names its contract and satisfies the constraints of 4.2, so it can become that contract's `examples`.
- Changing a sample record's state, or a view's label, changes the screen with no change to a screen's own code: the prototype shows the boundary it asks the build to keep.
- Each rule RI1–RI16 names at least one screen that shows it.
- The review page says, per screen, what would be real today and what waits for which unit or request of sections 9 and 11.

## 7. Target design (the build)

Proposed, and corrected from the design when DS3 closes.

### 7.1 Rings

| Ring | What | Where |
|---|---|---|
| 0 | Existing approval/admission/output/evidence transport; bounded capture and rendering of estate query outcomes; the three estate-issued facts the frame draws; the incident's content-free state answer; provenance and immutable captures; the propose post's pipeline; each surface's role, read from policy | Existing `src/sfx-api/` client; consumer adapters in `src/server/workbench/`. No domain-read module or new Host operation |
| 1 | Section 8 | `contracts/` |
| 2 | The pages and their frame, the styles lifted from the design, the copy, the declared program, the records' outcome views (stored content), any new primitive's renderer | `src/views/pages/workbench-network-*.js`, `src/views/workbench/{incidents,signals,rehearsals,measures,advisory}.js`, `public/css/workbench-operations.css`, `src/content/workbench-operations.json`, `workbench-programs.json` |

**Imports (G1).** `src/app.js` stays the composition root and the only importer of `src/sfx-api/`. Presentation/observation adapters receive read functions only. Query proposals use the existing approval controller; a page view or polling callback cannot reach admission. Nothing under `src/sfx-api/` imports policy, and no incident-specific Host operation is introduced.

### 7.2 Routes

All under `/admin/workbench`, behind the admin gate, built by `src/lib/workbench-paths.js`. Nothing public changes.

| Path | Methods | Role | What |
|---|---|---|---|
| `/network/service-levels` | GET, POST | `operations` | Gains each service's condition, its signals and the measures: `?service=` one service, `?tab=` objectives, signals or measures. The `evaluate` post is the GCP plan's M2 |
| `/network/signals/{signalId}` | GET | `operations` | One signal |
| `/network/incidents` | GET | `operations` | Active incidents as read, closed ones as kept |
| `/network/incidents/{incidentId}` | GET, POST | `operations` | The incident; `?tab=` its sections. POST `propose` puts one act the response plan permits into the viewer's own conversation as a turn waiting for approval (303 to it). It admits nothing |
| `/network/incidents/{incidentId}/state` | GET | `operations` | JSON: the read's revision and whether the read held, and nothing else. No code, label or identifier of anyone's request |
| `/network/rehearsals`, `/network/rehearsals/{rehearsalId}` | GET | `operations` | The scenarios and their rehearsals; one rehearsal |
| `/c/{id}` (exists) | GET, POST | `workbench` | Estate advisory evidence on the person's own turn, observed with the open run and retained at its end. Viewing an ended turn shows retained evidence; a fresh query uses an approved estate capability (RD8). An act's turn uses the existing approval path |

The propose post goes through the editor's pipeline: same-origin, content type, body limit, a signed token bound to the viewer, its input contract, then the service. Each route's role is read from `policy/workbench` `surfaces` (RI11) by the gate in `src/server/workbench/admin.js`. Every interval and bound the routes use is read from `src/policy/workbench.json`.

### 7.3 Data

- **A conversation** (`workbench/conversation` v4) may record the `incident` it was started from. An action turn's `about` may be an incident. A turn may keep its `advisory`: the statements as last read at the run's end, written once (W5). Every member is optional and nothing is narrowed (X10).
- **Closed incidents** are stored content: collection `incidents`, contract `workbench/incident-capture`, key `<incident id>.<sequence>`, validated before every write and after every read. A capture holds the three facts of 3.4, each record as answered (an object that names its contract, bounded, never validated against that contract), whose read it was, when, and the answer's digest. Every capture is kept, create-only; the page renders the latest. **Corrected 2026-11-14 (`421785d`, merged `22fc42b`):** replaced by `workbench/query-capture` v1, collection `captures`, key `<surface>.<sequence>` or `<surface>.<subject>.<sequence>`: every approved query run's outcome (conditions, incidents, one incident, rehearsals, one rehearsal), active or closed, create-only, with whose run it was, the run, when its output was read and its digest; each page renders the latest. `workbench/incident-capture` is deleted.
- **Evaluations** are the GCP plan's (`workbench/evaluation`, M2).
- **The declared program** is one more entry in `src/content/workbench-programs.json`, with its project in `workbench-projects.json`: data edits.
- **The records' views** are stored content, managed on the Views tab by the `views` role, one per record contract.

### 7.4 What it reads

The business reads below are estate capability responsibilities, not sfx-api HTTP operations. Their query capabilities are listed beside the circuit in section 3.5 and requested of the estate in section 11. Each uses the person's existing approval/admission path and established run/output/evidence reads. A bounded, validated outcome supplies the surface; records go to the shared renderer as answered. Capability availability must be verified before use. No schema, fake, or optional client may invent the missing Host operation.

| Read | For | Until it exists |
|---|---|---|
| A service's condition and signals, with whether it is observed and which services the read covers (U20) | Screens 1 to 3 | Not published; evaluations still show from their captures |
| Incidents, and one incident with its records and the two facts the frame draws (U19) | Screens 4 to 13, 17 | The workbench shows what the viewer's own approved runs returned |
| Rehearsals and scenarios (U19) | Screens 18 and 19 | The same |
| A run's advisory (U21) | Screens 14 to 16 | No advisory is shown; nothing is composed in its place |
| The measures: no read. They come from kept evaluations, as service levels do (the GCP plan's M2) | Screen 20 | The tab says no evaluation has been made |
| The capability and scenario declarations (exist) | A protocol's words, when a protocol is declared as a capability's scenarios (FE2) | |

The run pages of 7.8 use `readRun`, `readRunOutput`, `readRunEvents` and `readRetainedRun`, all already declared in `policy/sfx-api`. The query capabilities use this same established transport; their domain outcomes do not enlarge it.

### 7.5 The incident's acts

They join `policy/workbench` `actions` under the GCP plan's rule (6.8): a closed map, each capability `const`, each added in the version that ships with its declared capability, each with its body contract mirrored from the declared input. All need `operations`. The actions engine (the GCP plan's A1) is built with this plan (section 9); each act still waits for its capability's declaration. A declared input contract is readable today: the details read names it with its `contract_version_pk` and schema digest, and `GET /circuits/{id}/scenario?detailId=contract:<pk>` answers the schema itself, whose SHA-256 equals that digest (2026-11-14; `approve-flight-plan`'s `flight-plan-approval-request.v1` is closed and requires `principalId`, `agentId`, `planDigest` and `ownerStatement`).

| Act | Capability (proposed) | Approval |
|---|---|---|
| Evaluate now | Unit 9's | Card (the GCP plan's `evaluate`) |
| Resolve the response | `resolve-incident-response` | Card |
| Approve one act of the plan | `record-owner-decision` when the act is a stage of a running response (it answers that response's `await-owner-decision`); `approve-flight-plan` at the plan's digest when the act is its own flight (FE2) | Card: the decision, or the plan's digest, with the person's statement. Both capabilities are the owner's today, so whether a person with `operations` who is not the owner may approve is U39 |
| Send an update | `coordinate-incident-response` | Card, naming the exact text |
| Verify restoration | `verify-service-restoration` | Card |
| Rehearse a scenario | `rehearse-reliability-scenario` | Card, naming the scenario, the confinement and the window |
| Promote a correction | `approve-flight-plan` (the GCP plan's `approve-plan`, A4) | Card |
| Hand the incident over | `coordinate-incident-response`, when its declaration offers the handover. Nothing declares one today (FE1, FE2) | Card, naming the person |

Establishing an incident and resolving its impact are not acts a person starts from the workbench in the first proof: the circuit runs them from the observation. They join the set only if the design shows a person needs to start one. **Delegated acts are not workbench acts:** a profile's delegated act is executed by the estate, and the incident's page shows it as executed under that delegation (RI3).

### 7.6 The estate's units

Each capability is authored, reviewed, approved by the owner at an exact digest, flown and closed through the chain of 2.3, with this repository's builder. Its contracts are kept as declared in `contracts/external/sfx-estate/`, and every input the tooling writes is validated before it is sent, as today. The tooling lives under `scripts/gcp-integration/` until a second cloud needs it. It stays outside the image and imports inward only. Its validators are generated into `scripts/gcp-integration/generated/`, and what it knows about the environment and its own waits and limits stays in `environment.json` and `limits.json`, never in its code.

Each record names its contract (so it is an outcome, V1), keeps the identities of what it rests on, and carries its cohort, service or rehearsal. A unit closes only after it has read its record back through the CLI and validated it against the contract as flown. That check is the crossing where this repository enforces the record contracts (`tool-validator`), and it covers any keyword the estate's own validation turns out not to enforce (FE7). The record contracts are written: `contracts/external/sfx-estate/` holds one per record of 3.2 (the signal, the alert's channel, the condition, the evaluation, the impact, the incident, the protocol, the response profile, the response plan, the act, the communication, the restoration assessment, the learning product, the scenario, the rehearsal and the person's advisory, `run-advisory.v1`), with shared definitions, each law of 4.2 as a constraint and the design's sample records as their `examples` (boundary `incident-records`, bundled into `scripts/gcp-integration/generated/`).

**What the estate enforces** (FE7, from the sources, 2026-11-14). The estate's validator is hand-written in the kernel sfx-api deploys. When it runs, it enforces `if`/`then`/`else`, `not`, `uniqueItems`, `const`, `enum`, `minItems`, `oneOf` and `$ref`; it accepts `format` and annotations without checking them; it refuses any other keyword, every `x-` keyword included, so the record contracts use none. Declaring a contract only checks that it is JSON, no source shows the check running on the API's run path for a declared input or outcome, and an input contract's `not` pattern went unenforced on 2026-11-12. So today only each unit's read-back check enforces the record laws. The first declared record contract shows the rest: one deliberately bad record refused (`OUTCOME_REJECTED`) on the unit's path, one each for `if`/`then`, `not` and `uniqueItems`, whether a `$ref` to the shared definitions resolves in the estate or must be inlined (the builder inlines nothing today), and which kernel build is deployed. The three scenarios of the source's section 6 are each capability's first declared scenario: an attributable incident disposition; an authorized response plan; a restoration disposition.

### 7.7 What Google Cloud provides

| Product | Its part here | When |
|---|---|---|
| Cloud Monitoring | The objectives as ratios of good to total events; the fast-burn and slow-burn alerts; the workload's availability as a separate objective that explains and never replaces them | Unit 9; SL2 for the second channel |
| Pub/Sub | The alert's delivery to the estate's receiver: one topic, one subscription | SL2 |
| GKE | The workload's state; the bounded physical acts (a restart, a rollout) | The program's units 3 to 6; RS1 |
| Cloud Logging, Cloud Trace | The diagnostic evidence an act or a finding cites, by trace and span identifier | Unit 3's telemetry; RS1, LR1 |
| Cloud Audit Logs | The cloud's own testimony of who changed what, for an act that is an administrative operation | RS1 |
| Personalized Service Health | A provider-reported event, as a third kind of signal | LT1 |
| Cloud Storage, Apigee, Spanner, BigQuery | Nothing in the first proof | LT2, LT3, each on its vertical's trigger |

### 7.8 Runs, inspected

Added at the owner's request of 2026-11-12: "We want screens to be able to inspect incomplete evidence runs as well and trouble shoot what happened. Failures must be inspectable." Two of the owner's own runs that day are the evidence for it. Both were read with the owner's session, admitting nothing:

- **`82edb03d`:** OV3, "Demonstration 1, unit 3", started from the GCP integration board. The workbench showed its outcome, "not fulfilled", and nothing of why. Its retained evidence says why, in codes and counts:
  - The run completed (exit 0, 1 m 18 s) after 32 control turns that called no capability.
  - Turns 3 to 31 read four catalogue pages, then asked the model, which answered that argument evidence was required. That cycle ran five times.
  - The segment's turn budget then ended the run with a continuation kept.
  - The trace is complete (5,567 events, none dropped), but payloads were kept for the first three turns only. So which capability and which argument the model wanted is not in the evidence.
- **`5f9df689`:** `plan-gcp-infrastructure`. The run completed, and its outcome was `PLAN_FAILED`: the dependency lock pinned a provider version the configuration no longer allowed.

Together they show that a run's state and its outcome are different facts, and that evidence can be complete as a transport and incomplete in content.

| What | How |
|---|---|
| Who | Every workbench user, for their own runs only. The SideFX API answers a run's reads only to the principal that admitted it: another principal's run answers 404, or no chunks. `operations` adds nothing here; an act's run is its actor's |
| Routes | A Runs tab on the OV3 network page, shown to every workbench user: `/admin/workbench/network/runs` (GET), the person's runs from their conversations and their kept accounts. `?run=` names one by its id, validated by `policy/sfx-api`'s `runId` pattern, and redirects to it. `/admin/workbench/network/runs/{runId}` (GET; `?tab=` summary, turns, evidence, timing, data). Role `workbench`. Nothing public changes. No published read lists a person's runs, so a run started elsewhere (the SideFX CLI, another consumer) appears once it has been inspected by its id and kept (U25) |
| Reads | `readRun`, `readRunOutput`, `readRunEvents`, `readRetainedRun`, all four already declared in `policy/sfx-api` with their bounds, with the person's own bearer. `readRetainedRun` is new to the workbench; today only the P0.2 script reads it. A read that fails, breaks its contract or passes its bound is unavailable and says which. It is never partly used (H4) |
| Kept | The account is reduced once and kept under the person and the run only when the retained run says `captureStatus: complete` and `traceComplete: true`. It holds counts, codes, times, digests and spans, never a payload. An incomplete run is never kept: Check now reads it again, and nothing is retried on its own (X5) |
| The account | Generic over the evidence (X1): events counted by kind, their contiguity and drops, the iterations and their nested invocations, where payloads were kept, and the outcome's codes. Repeats are counted (RI13), never interpreted. The workbench diagnoses nothing: words for codes come from the outcome's view (W10), and what the evidence cannot tell is said |
| Three facets | The run (the run store's state and exit code), the outcome (what the capability answered) and the evidence (capture, trace, events, payloads) stay apart, as the three states of 3.4 do. "Completed" never reads as success |
| Acts | Continue from a kept continuation: an act like any other, approved once on its card. It admits the OV3 entry with the continuation's resume input (RN3, after U23). Opening a run admits nothing (X2) |

## 8. Contracts

Every boundary this plan opens, with the contract that governs it, what the schema pins and how it is enforced, in the form of architecture.md's catalog (7.2). Versions assume this plan lands after what the GCP plan still has open; whichever lands second takes the next number. Each is registered in `contracts/manifest.json` and in its boundary of `contracts/boundaries.json`, and `compat.mjs` gates every version.

**As built (2026-11-14).** The build landed after the GCP plan, the outcome views and the Capability Composer, so the numbers below took the next ones: `policy/workbench` v6, `policy/sfx-api` v5, `page-context` v14, `workbench/view` v6 with a new `workbench/operations-view` v1 whose region parts are `workbench/operations/{health,rehearsals,incident,runs,person}` v1 over shared `workbench/operations-defs` v1, `workbench/views-page` v5, `query/workbench` v6, `content/workbench` v6, `content/workbench-operations` v1, `content/workbench-programs` v2 and `content/workbench-machinery` v2 (PG1), `workbench/conversation` v5, `workbench/state` v3 (the advisory's revision), `observed/log-record` v7, `ui/hooks` v5 and `contracts/ui/workbench-operations-hooks.json`, `external/sfx-api/admission` v2 (the continuation's input), the kept evaluation `workbench/evaluation` v1 (SL4), the posts `workbench/input/{propose,continue}` v1, and `workbench/outcome-defs` v2 (the `verbatim` and `references` formats), which moved every primitive and view contract to v2. The reads of 7.4 were written ahead of their publication, as the review's page read was for U8 (4.5): `external/sfx-api/{conditions,incidents,incident,rehearsals,rehearsal,advisory}` v1, each saying so in its `$comment`.

**Corrected 2026-11-14 (`421785d`, merged `22fc42b`):** the six external read contracts and `workbench/incident-capture` are deleted, with `src/sfx-api/operations.js` and the fake's endpoints; `policy/sfx-api` v6 holds the fourteen established operations only (the page read went in `cf1e452`). New: `workbench/query-capture` v1 (an approved estate query's outcome as kept, by surface: `service-conditions`, `incidents`, `incident`, `rehearsals`, `rehearsal`; strict on what the frame reads, each record as answered) and `workbench/carried-advisory` v1 (the advisory record a run carries, runtime-validated). Bumped: `policy/workbench` v7 (`keeps`: `evaluation`, `artifact` or a query surface; the shipped `retrieve-page`; `operations.advisoryContract` and `captureMaxBytes`; `readCacheSeconds` removed), `workbench/operations/{health,rehearsals,incident,person}` v2, `workbench/operations-view` v2, `content/workbench-operations` v2 and the cascade `workbench/view` v7, `page-context` v15, `content/workbench` v7, `workbench/compose/ask` v4, `workbench/compose-view` v5, `workbench/views-page` v6. The estate's own input and outcome contracts of the six queries are in `contracts/external/sfx-estate/` (3.5).

| Boundary | Contracts | What the schema pins | Enforced by |
|---|---|---|---|
| **Inputs** ||||
| Workbench input | `workbench/input/propose` v1 | RI2: closed, `intent` `const`, the action from the generated action ids. Read only after the same-origin check, the content-type and body limits and a signed token bound to the viewer | runtime-validator, observed |
| Query parameters | `query/workbench` v4 | The incident's `tab` values, the new redirect notices, a kept incident's record as a view's `sample` | runtime-validator, observed |
| **Policy** ||||
| Workbench policy | `policy/workbench` v4 and later | RI3: each act's capability, approval and role `const`. RI11: each network surface's role `const` (`surfaces`). RI16: the incident's poll and cache intervals and every bound, each with a range | runtime-data, manifest-source, editor-bundle |
| SideFX API foundation | `architecture/sfx-api-boundary` v1; existing `policy/sfx-api` | No new method/path/operation for this feature, including optional and fake-only entries. The estate's query capabilities use established admission/output/evidence operations | manifest-source, observed; existing policy enforcement unchanged |
| **Outputs we produce** ||||
| Rendered pages | `page-context` v11, `workbench/view` v4, `workbench/views-page` v3 | RI1, RI5, RI6, RI10, RI11, RI15, as 4.2 states them. Every optional block has its `state` (6.4), and every word about a service, a state or an act arrives as data (X1). The Views tab may preview a kept incident's record for an editor who also holds `operations` (4.5) | manifest-source, observed (full crawl) |
| Incident state | `workbench/incident-state` v1 | A revision and whether the read held; `additionalProperties: false`, so no code, label or identifier can be added | runtime-validator, observed |
| Logs | `observed/log-record` v6 | RI16 | observed |
| Classes and client hooks | `contracts/ui/workbench-hooks.json` (data), `observed/rendered-classes` | The script uses exactly the declared hooks; every class the new pages render is styled or a declared hook | manifest-source, editor-bundle, observed |
| **Storage** ||||
| Kept incidents | `workbench/incident-capture` v1 (shared `workbench/journey`) | RI2, RI7: the provenance and the three facts required; each record an object that names its contract, bounded, with no reference to that contract's schema, so a record's new version never makes a kept incident unreadable (X10). Validated before every write and after every read (`src/store/content/documents.js` gains the collection) | runtime-validator, observed **Corrected 2026-11-14 (`421785d`, merged `22fc42b`):** replaced by `workbench/query-capture` v1 (collection `captures`), the outcome of any approved query run by surface; `workbench/incident-capture` is deleted. |
| Kept run accounts (7.8) | `workbench/run-account` v1 | Kept only when the retained run's capture is complete and its trace complete (`const` true on both); counts, codes, times, digests and spans, each bounded by `policy/workbench`; no member for a payload. Create-only under `<principal>.<runId>` | runtime-validator, observed |
| Conversations | `workbench/conversation` v4, `workbench/journey` v2 | The optional members of 7.3. v4 accepts every document v1 to v3 accepted, and keeps their `examples` (X10) | runtime-validator, observed |
| Views of records | `workbench/primitives/{timeline,relations,comparison}` v1, the three the design showed are needed (DS3); `workbench/outcome-defs` v2's `verbatim` (one field as given) and `references` (a list of evidence references, in a table cell, a fact or a timeline entry); the table and list primitives' `empty` words (4.3 rule 1) | A new primitive's declaration props and display model, each with an `empty` label; the generated primitive `enum` and dispatch gain it. The views of the record contracts are the crawl's fixtures (`test/fixtures/record-views/`, a manifest directory source under `workbench/outcome-view` v2), published through the Views editor and drawn against every record sample | runtime-validator, observed, manifest-source |
| **External services** ||||
| Estate query outcomes | Estate-owned versioned capability input/outcome contracts, delivered inside existing run/output/evidence envelopes | Preserve caller scope, identities, times, digests and estate-issued facts (`observed`, `closed`, `restorationVerified`). Validate the boundary and preserve structured records for shared rendering. Website-owned fake HTTP answer contracts do not establish estate authority | existing transport validation and observed capability-outcome/capture contracts when admitted |
| Estate acts through established admission | Existing Host admission envelope plus the estate-declared capability input contract | Validate the authorized capability input before admission; no per-domain Host operation or website-invented external answer contract | runtime-validator, observed |
| **Content and design** ||||
| Site content | `content/workbench-operations` v1; `content/workbench` v4 | The frame's words and every empty state (4.3, rule 1); a string shaped like a capability id or a contract id is refused (RI12). `content/workbench` v4 because its `notices` must list exactly the codes of `query/workbench`, which gains the propose post's | runtime-data, editor-bundle |
| Declared lists | `content/workbench-programs` v1, `content/workbench-projects` v2, `content/workbench-services` v1, `content/workbench-machinery` v1 | Unchanged as contracts. The new program and its project are data; so are the board's frame words, which PG1 makes general | runtime-data, editor-bundle |
| Design tokens | `design/tokens` | Unchanged; no new token is expected (6.8) | manifest-source, editor-bundle |
| **Operator tooling** (owner-run, outside the image) ||||
| Estate build (to the estate) | `external/sfx-estate/*`: one per record (the condition, the evaluation, the impact, the incident, the response plan, the response execution, the restoration, the learning, the rehearsal), the protocol and the response profile; `gcp-integration/*` for what the builder writes | The laws of the circuit, as 4.2 states them, in the records as declared and flown. Every input is validated before it is written or sent, and every record a unit produced is read back and validated before the unit closes (7.6). Which of these keywords the estate's own validation enforces is FE7's to establish | tool-validator |
| The environment (to Google Cloud) | The revision's OpenTofu configuration; `gcp-integration/bootstrap-step-1-config` for the infrastructure account's added roles; `gcp-integration/environment` v2 only if a tool must read the topic or the receiver's identity (the contract is closed); the `gcp-integration/gcloud-*` answers the runbook reads | A revision whose backend, project or region differs from `environment.json` sends nothing, as today. An answer is validated before any member of it is read | tool-validator, manifest-source, editor-bundle |
| Records (from the estate and Google Cloud) | `gcp-integration/catalogue-baseline` (FE1); a contract for the notification example (FE4) and for the proof's record (LR3) | Identities, digests and verdicts only: no token, no payload text. Each record's pattern is a manifest directory source, registered before its first record is committed | tool-validator, manifest-source (directory sources) |
| **The contract system itself** ||||
| Manifest, registry | `manifest`, `boundaries` | The new boundaries: the operations reads, the kept incidents, the estate build's new records | suite, manifest-source, editor-bundle |

**Examples are part of the contract.** The design's sample records (6.1) are written so that they become the `examples` of the record contracts when those are authored. The crawl's fixtures and the fake API's answers come from them through `exampleOf`, never typed by hand. A view's preview does not: it uses retained outcomes only (V8, as 4.5 restates it).

**A list two contracts share is declared once.** The incident's section keys are one definition that the query contract, the view data and the copy's fieldset refer to, as form copy covers exactly each form's fields. None is hand-copied.

## 9. Stages and items

Statuses: Not started, In progress, Done, Blocked (by what is named). W is the website's work, E an estate unit of this program, G a revision of the environment. An item's status changes in the same commit as its work, with the evidence.

### 9.1 DS: the design

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| DS1 | The design, by section 6 | 6.10 holds; the review page is published privately | Nothing | Done: draft 1, 2026-11-12 (29 screens; published privately) |
| DS2 | The owner's review | A row in section 13 | DS1 | Done, 2026-11-13: the owner asked to implement the plan from the design ("spin up multiple agents and let's implement incident operations plan"), so the design stands as drawn (section 13) |
| DS3 | This plan corrected from the design: 6.3 gains what is built and what is missing per screen; section 8 names the primitives; sections 5 and 7 take what the design found; the design's sample records are set aside as the record contracts' `examples` | The plan and the design agree | DS2 | Done, 2026-11-14: 6.3 has its Built and Still missing columns; section 8 names the three primitives and the two formats; 3.5, 3.6, 7.5 and 7.6 take the first evidence; the record contracts take the design's samples as their `examples`, six of which were corrected in the design to keep the laws of 4.2 (`0b748f6`); U19 to U21 say what the frame was found to need. The design's own findings are answered in section 13's build row |

### 9.2 FE: first evidence

Reads and records. Nothing is built on a shape that one of these could change.

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| FE1 | Read the whole catalogue (a read; it admits nothing) and resolve the nine identities | Each row of 3.5 says reuse, revise or new, with the entry's digest; the read is kept as a dated record under the catalogue baseline's contract | The owner's session | Done, 2026-11-14: 3.5. The record is [records/incident-evidence-2026-11-14.json](records/incident-evidence-2026-11-14.json), under a contract of its own (`records/incident-evidence` v1), because the baseline's has no member for a resolution |
| FE2 | What a flight plan, a clearance and a flight recording can carry today: a work class that is not a capability build, a step's recovery, a standing clearance for a class of act, a step assigned to a person | 3.6 and 7.5 corrected | The owner's session | Done, 2026-11-14, in the same record: 3.6 (recovery declared, no standing clearance, a person only as the owner's decision point, the work class) and 7.5 (who approves an act); U38 and U39 |
| FE3 | Verify existing caller authorization for response/query capabilities and delivery of the person's advisory in run evidence; a fresh ended-run query requires approval | U19/U21 are estate declarations using existing Host operations; no new caller carrier or endpoint is assumed | the estate, using established identity and authorization | Not started |
| FE4 | What a Cloud Monitoring notification on Pub/Sub carries, and what identifies a repeat: recorded as a contract example | An `examples` value in the observation's input contract | SL2 | Not started |
| FE5 | How a disturbance is confined in the one development cluster: its own subject workload and requests, or a window with no pilot request | A statement in Demonstration 2's unit 1 | The program's Demonstration 2 | Not started |
| FE6 | Whether the project can read Personalized Service Health events, and what one carries | A dated record | LT1's trigger | Not started |
| FE7 | Which keywords the estate's own validation of a declared contract enforces (`if`/`then`, `not`, `uniqueItems`). architecture.md already records a `not`-pattern its admission does not enforce | A statement in 7.6: what the estate enforces, and what only the unit's own check of its record does | The owner's session; the first record contract written | Done, 2026-11-14, from the sources (7.6). What only a declared record contract can show is listed there, for the first unit that declares one (SL3 or IN1) |

### 9.3 SL: connect service-level evidence and cloud signals (proof step 1)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| SL1 (E, G) | The program's unit 9: the evaluation, the export, the objectives, the two alerts to the responsible owner. The program's, not this plan's; everything below rides on it | The program's exit evidence for measurement | The program's units 3 to 7; owner input 2 | Not started |
| SL2 (G) | A revision of the environment: Cloud Monitoring, Cloud Logging and Pub/Sub declared; the topic; the receiver's subscription and identity; a Pub/Sub channel on unit 9's alerts beside the owner's. Before it, the owner bootstrap's step 1 is revised and run again by the owner: the infrastructure account holds roles for the network, the cluster and service usage only, and this revision needs Pub/Sub and Monitoring | Applied by an owner-approved flight; a second plan shows no changes; a dated record | SL1; the owner's bootstrap run (a role grant); the owner's approval of the saved plan's digest | Not started |
| SL3 (E) | `observe-service-condition`, its record contract and the receiver: one notification gives one identified condition with its source evidence; a repeat admits nothing new; silence on the channel is recorded as unobserved | Flown and `PROMISE_CLOSED`; FE4's example validates | SL2, FE1, FE4, U22 | Not started |
| SL4 (W) | Service levels with their evaluated states, each service's condition, its signals, one signal. With it, each network surface's role moves from code into `policy/workbench` `surfaces` (RI11) | Screens 1 to 3 on real answers; `not-published` before U20; no role literal left in `src/server/workbench/` | DS3; the GCP plan's M2; U20 | In progress: the website's half is built (`962cb5d`, merged `d9fef10`; the gate reads `policy/workbench` `surfaces` since `2191fa8`, so no role literal is left in `src/server/workbench/`): screens 1 to 3 and the kept evaluation, drawn in the crawl from the condition read's contract examples, and `not-published` in production. What the done-when still needs is real answers: U20 (not published; checked in sfx-api's sources and live, 2026-11-13) and an evaluation to keep (the evaluate act's capability, unit 9, which the catalogue does not declare: FE1) **Corrected 2026-11-14 (`421785d`, merged `22fc42b`):** the condition read and its not-published state are gone: Service levels and a signal render the latest kept outcome of an approved `read-service-conditions` run (`workbench/query-capture`), whose and how old, and say not declared (U20) while none is kept; the crawl keeps captures from the capture contract's examples. `read-service-conditions` is authored as an estate unit (flight Q1, `7171b94e…`), waiting on the caller-binding decision and the owner's approval (3.5). |

### 9.4 IN: one incident from several signals (proof step 2)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| IN1 (E) | `resolve-incident-impact` and `establish-incident`, with their contracts: the renderer's condition correlated with the threatened obligation; the impact, both signals by their source identities, the ownership and the classification retained; severity from declared criteria | Flown; the record names both signals and the run | SL3; the program's unit 7 | Not started |
| IN2 (W) | The Incidents tab, the incident's page with the three facts the frame draws, its state answer, a closed incident kept as it was read | Screens 4 to 6 and 22 | DS3; U19 | In progress: built (`7c281ff`, `ecc754e`, merged `ba26381`; fixes the act end to end, links from an incident, one heading, the phone head: `df99a03`, merged `193d600`): screens 4 to 6, the frame's three facts, the state answer and polling, closed incidents kept create-only; screen 22 is the crawl rendering every state. In production the tab says not published. What remains is U19 (not published, checked 2026-11-13) **Corrected 2026-11-14 (`421785d`, merged `22fc42b`):** the incident reads are gone: the Incidents tab and an incident render the latest kept `list-incidents` and `read-incident` outcomes, whose and how old, not declared (U19) while none is kept; the state answer counts an incident's kept outcomes from the store and admits nothing. Both capabilities are authored (flights Q2 `1b1ef170…`, Q3 `2a21e10f…`), awaiting approval (3.5). |
| IN3 (W) | An outcome view for each record contract, and each primitive the design named | Each record draws through its view; a mismatch is named | IN1's contracts; DS3 | Done on the website's side, 2026-11-14 (`2c38a11`, merged `f7c0452`; the empty words of tables and lists: `4421d81`, merged `8b139ec`): the primitives `timeline`, `relations` and `comparison` (code, contract, display model and dispatch, for the owner's review: V3), the `verbatim` and `references` formats, and a view for every record contract as the crawl's fixtures (`test/fixtures/record-views/`), every record sample drawn through its view and a mismatch named. A view is published in production by the `views` role once the estate's records exist (IN1) **Corrected 2026-11-14 (`421785d`, merged `22fc42b`):** a kept record's preview sample is a record of a kept `read-incident` outcome (`<incident>.<sequence>.r<n>`). |

### 9.5 RS: one bounded recovery protocol (proof step 3)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| RS1 (E) | The first protocol and its response profile, for RD1's scenario: the permitted acts from the program's declared recovery, each with its authority; what is not permitted; when a person is required. `resolve-incident-response`; `coordinate-incident-response` resolved against the flight chain | A plan reviewed as conformant; a delegated act executed and recorded with its effect; an act needing approval waits for it | IN1; FE2; the program's units 5 and 6 | Not started |
| RS2 (W) | The propose post, an act's turn about an incident, its approval, refusal and uncertainty; the incident's response and communications sections | Screens 7 to 10 and 13 | The GCP plan's A1; RS1's input contracts | In progress: the website's half is built (`7c281ff`, `ecc754e`; A1 `a22dcf1`, merged `c1af255`; the act end to end, links from an incident, one heading, the phone head: `df99a03`, merged `193d600`): the response and communications sections, the propose post, an act's turn about the incident, its card, its approval through the actions engine, refused and uncertain acts from their records, no protocol. Exercised end to end on the crawl's declared `approve-plan`. No act is offered in production: none of the acts' capabilities is declared (FE1), and RS1's input contracts are the estate's **Corrected 2026-11-14 (`421785d`, merged `22fc42b`):** an act is offered only from an open incident's own kept `read-incident` outcome, its payload the plan's input as that outcome answered it; the crawl keeps the outcome from `workbench/query-capture`'s example. |
| RS3 (E) | Communications: updates to responders and to the affected person, each statement citing its evidence, carried as U21 says | The person's own read returns the advisory | RS1; owner input 1 (how users are notified) | Not started |
| RS4 (W) | The advisory on the person's own running turn | Screen 14 | U21; RS3 | In progress: built (`a22dcf1`, merged `c1af255`): the advisory on the person's own running turn, statement by statement, kept once at the run's end; `workbench/state` v3 carries its revision. In production nothing is shown until U21 (not published, checked 2026-11-13) **Corrected 2026-11-14 (`421785d`, merged `22fc42b`):** the advisory read is gone: the advisory is the `run-advisory.v1` record the person's own run carries in its events (observed while open) or output (at its end), found by `policy/workbench` `operations.advisoryContract`, checked by `workbench/carried-advisory`, kept once with the turn. Nothing shows until the estate emits one in a run (U21). |

### 9.6 RV: verify the experience and close (proof step 4)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| RV1 (E) | `verify-service-restoration`: a new observation of the promised experience, held to the protocol's restoration condition; closure only on it; the missed deadline still counted missed; unresolved classified as such | The incident closes as restored with its restoration evidence, and the evaluation still shows the late delivery | RS1 | Not started |
| RV2 (W) | The recovery section and the closed incident | Screens 11 and 12 | IN2 | In progress: built with IN2 (`7c281ff`, merged `ba26381`): the recovery section, the physical result beside the restoration assessment, and the closed incident kept as read. It waits on U19, as IN2 does **Corrected 2026-11-14 (`421785d`, merged `22fc42b`):** the recovery section and the closed incident render from the incident's latest kept `read-incident` outcome (flight Q3, awaiting approval). |
| RV3 (W) | The person's own request at its end: delivered after its deadline, and saying so; or ended before delivery was restored, with what exists, what is missing, the retained advisory and its age, and a fresh query or next action only on their approval | Screens 15 and 16 | U21; U11; the GCP plan's J3 and A2 | In progress: built (`a22dcf1`, merged `c1af255`; screen 16 inside the card, roles, the evaluation keeper: `227a0ee`, `8366878`, merged `81fa851`): ended undelivered with the advisory read again on viewing and what exists and what is missing as far as retained facts carry them. Not built, verified 2026-11-14: a "late" line from a declared deadline (nothing retained declares one: U11, and unit 9's objective is not adopted), so lateness shows only through the kept advisory's own statement; and the next action, since no outcome names one (A2, U11). The advisory waits on U21; the existing advisory adapter must migrate to RD8 and is not authority for a new Host endpoint **Corrected 2026-11-14 (`421785d`, merged `22fc42b`):** nothing is read on viewing: an ended turn shows its retained advisory with its age, and says a fresh one, an approved `read-run-advisory` run (flight Q6 `403f2282…`, authored, awaiting approval), is not declared. |

### 9.7 LR: rehearse, learn and propagate (proof step 5)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| LR1 (E) | `rehearse-reliability-scenario`, confined as FE5 says, and `resolve-incident-learning`: the finding, a candidate correction, its rehearsal, and the correction through the governed change by Demonstration 3's route. A revision of the evaluation's declared objectives that adds the five incident measures | A hypothesis that did not hold is in the record; one that held is promoted and `PROMISE_CLOSED`; an evaluation answers all six measures, rehearsals apart | RV1; the program's Demonstration 2 | Not started |
| LR2 (W) | The learning section, the Rehearsals tab, one rehearsal; the measures, from kept evaluations | Screens 17 to 20 | IN2; the GCP plan's M2 for the evaluations and A4 for the promotion | In progress: built (`962cb5d`, merged `d9fef10`; the learning section with IN2): the Rehearsals tab, one rehearsal drawn through the comparison primitive, the measures from kept evaluations, each evaluation drawn as it answered (no weekly series: a kept evaluation carries none). It waits on U19 for rehearsals and on an evaluation to keep (unit 9) for the measures **Corrected 2026-11-14 (`421785d`, merged `22fc42b`):** the Rehearsals tab and one rehearsal render the latest kept `list-rehearsals` and `read-rehearsal` outcomes, whose and how old, not declared (U19) while none is kept (flights Q4 `e66a9ba8…`, Q5 `c19410de…`, awaiting approval). |
| LR3 | The proof's dated record in `docs/gcp-integration/records/`: run identifiers, plan digests, closures, the six measures' first counts, and what stayed unverified | The record validates against its contract, whose pattern is a manifest directory source registered in the same commit | LR1 | Not started |

### 9.8 PG and LT: the program, and later

| ID | Item | Trigger or dependency | Status |
|---|---|---|---|
| PG1 (W) | The program and its project as declared data: the five proof steps as demonstrations, their units, what each waits on, what follows the first proof, a link to this plan at its commit. `content/workbench-programs` v1 already takes a second program, but the board does not yet treat a program as a fact: its frame words assume the first one ("After the MVP", "In the MVP", "Provider verticals", in `workbench-machinery.json`), and its After tab is always shown and has no empty state, against rule 1 of "Facts are variability". PG1 makes the words general (data) and gives the tab its empty state (one view change), so that the next program is a data edit and nothing else | This plan committed | Done, 2026-11-14 (`962cb5d`, merged `d9fef10`): the program on its own project (role `operations`), the five proof steps with their units, kinds and waits, LT1 to LT5 after the first proof, the plan at `41c5661`; the board's words general (`content/workbench-machinery` v2, `content/workbench-programs` v2) and the After tab named by the program, with its empty state |
| LT1 | Provider-reported events as a third kind of signal | The first proof closed; FE6 | |
| LT2 | Other providers through the same capabilities: Apigee, Pub/Sub as a workload, Spanner, BigQuery, Cloud Storage, systems outside Google Cloud | Each vertical's own trigger | |
| LT3 | Incident evidence too large for the estate's retention, kept in Cloud Storage by reference | The program's Cloud Storage trigger | |
| LT4 | An incident begun by an invariant violation, proven | The first proof closed | |
| LT5 | A page that streams instead of polls | The GCP plan's L1 | |

### 9.9 Order

DS1 can start now and waits on nothing. FE1, FE2 and FE7 need only a session. The proof steps run in order, and each rides on the program: SL on unit 9, IN and RS on the route and the renderer (units 3 to 7), RV and LR on Demonstration 2. A website item may be built before its estate unit once that unit's contract is written here, since these record contracts are this program's to declare; the fake API then serves examples of them, and the first real answer is the check (H4).

### 9.10 RN: runs, inspected (7.8)

Added at the owner's request of 2026-11-12. RN1 and RN2 need no estate unit and no upstream read: their four reads are published and declared today. They wait only on the design's review.

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| RN1 (W) | The Runs page and the run page, read with the person's session: the three facets, where it stopped, what it did counted, the turns, the evidence ledger, the Data tab. "Inspect a run by its id" | Screens 23 to 28 on real answers, the owner's runs `82edb03d` and `5f9df689` among them; another principal's run says not found | DS3 | Done, 2026-11-14 (`3eced33`, merged `4220fbd`; an unavailable read says why: `e5862b2`, merged `99af4df`): screens 23 to 29 and "Inspect a run by its id". Checked on real answers the same day: the runs module, wired as `src/app.js` wires it, read the owner's runs `82edb03d` and `5f9df689` from sfx-api-test with the owner's CLI session (reads only, nothing admitted), and every tab's view data met `workbench/operations/runs`: `82edb03d` completed (exit 0, 1 m 18 s), 32 turns, no capability call, 5,567 events with no gap or drop; `5f9df689` completed with `PLAN_FAILED`. Another principal's run says not found (crawl) |
| RN2 (W) | The kept account of a complete run (`workbench/run-account` v1) and its bounds in `policy/workbench` | A complete run is read once and kept; an incomplete one is never kept and reads again on Check now | RN1 | Done, 2026-11-14 (`3eced33`): a complete run is reduced once and kept create-only (both of the owner's runs were, on real answers); an incomplete one is never kept and reads again on Check now |
| RN3 (W) | Continue from a kept continuation, as an act approved once | A continuation's resume input admitted once from its card; the new run's page names the one it continues | RN1, U23, the GCP plan's A1 | Built, 2026-11-14 (`3eced33`): Continue proposes a ready turn with the original objective, admitted once by the approve post under OV3's declared input contract `objective-pursuit-request.v1` with the continuation's `conversationId` (U23 is met in OV3's declaration, read 2026-11-13); the new run's page names the run it continues. The first real admission is the check (H4), and it is the owner's to approve |

## 10. Checks

The testing policy holds: contracts are the authority, and a new check needs the owner's approval before it is written.

**The contract suite** covers the new boundaries through the existing crawls: every page context, post, redirect's query, kept incident, state answer, API answer and log line against its contract; every view in every state its contract allows (screen 22 is that gallery); every new primitive from its contract's examples. The crawls' existing assertions extend, as they do for each plan: X2 (no incident page, run page, poll, read or propose post admits a run), X7 (without `operations`, every route of 7.2 that names the role answers 403, and the program's project answers 404), X4 (every bound of `policy/workbench` v4 holds on what was kept).

**Guard extensions**, registered in [testing.md](testing.md) before they were written, approved with the plan (the owner asked on 2026-11-13 to implement it) and **written on 2026-11-14** (`b84f014`): G3 and G7 in `test/invariants/security.test.js`, G11 and G12 in `test/invariants/identity.test.js`, on the operations crawl's driver and the fake API's reads (G7 and G11 over its whole drive):

| Guard | Extension |
|---|---|
| G3 | The propose post refuses a cross-origin post, a cross-site Referer, a post with neither Origin nor Referer, a tokenless post, a forged token and a token rendered for another viewer; nothing is stored, no run is admitted, and nothing reaches the API |
| G7 | A signal's payload, a communication's text and an advisory never reach a log or a URL |
| G11 | The bearer reaches the reads of 7.4 and 7.8 only in `Authorization`, and appears in no response, state answer or log |
| G12 | With the API unreachable, slow, answering contract violations or a non-JSON 502: every registered page returns 200, a kept incident and a kept run account render from the store, and an active incident or an unkept run says its read is unavailable |

No new guard is proposed, and no test restates a rule. Each of RI1–RI16 is a constraint in a contract, which the suite enforces generically, or Ring 0 structure (4.2). One gap is stated, not assumed away: nothing checks a create-only write of the content store today. testing.md already lists that guard as proposed and not approved (the content-store counterparts of G8–G10). RI7's kept incidents are one more reason for it, and until it is approved the crawl observes the store's round trip only.

## 11. Upstream requests

Numbered after the outcome views' U16–U18. The website never works around them (H1).

| ID | Request | Of | For |
|---|---|---|---|
| U19 | Declare capabilities answering incidents (list and detail) and scenarios/rehearsals (list and detail), under caller authorization, with record digests and estate-issued closure/restoration facts. Use existing approved admission and run/output/evidence operations; proposed identities are in 3.5 | the estate | RD7; RI6, RI12; screens 4 to 13 and 17 to 19 State 2026-11-14: `list-incidents`, `read-incident`, `list-rehearsals` and `read-rehearsal` authored as estate units with their contracts and one flight each (Q2 to Q5), waiting on the caller-binding decision and the owner's approval at each digest (3.5). |
| U20 | Declare a capability answering current service conditions/signals, coverage, observation basis and unobserved-since. Return its outcome through existing approved admission and output/evidence operations | the estate | RI5; screens 1 to 3 State 2026-11-14: `read-service-conditions` authored (Q1), waiting likewise (3.5). |
| U21 | Declare advisory facts with evidence for the affected person's run, carried in its existing events/output. If a fresh later answer is needed, declare an authorized query capability invoked on approval; do not add `/advisory` | the estate | RD8; screens 14 to 16 State 2026-11-14: the website finds the advisory in the run's own events and output (RD8); `read-run-advisory` for a fresh one is authored (Q6), waiting likewise (3.5). |
| U22 | Declare the authorized receiver/capability for provider notifications, once per notification identity, using an already supported caller and admission path; pull/push is its owner's choice, with no new Host operation assumed | the estate | SL3 |
| U23 | Declare OV3 continuation input and its authorization so an approved invocation can resume the retained conversation through existing admission. The consumer's current `{objective}` input contract will need an explicit migration; the Host transport stays unchanged | the estate (OV3) | RN3; screen 24 |
| U24 | Declare and retain control-turn reasoning and flight-recording evidence within existing output/evidence carriers, or expose it through an authorized estate query capability. In run `82edb03d`, payloads stop after turn 3 and five model answers are not retained. No new Host read or response shape is prescribed | the estate | Screens 24 to 26; troubleshooting from evidence |
| U25 | Declare a capability listing the caller's authorized runs (id, capability, admitted, state), bounded and paged, including runs started elsewhere; invoke on approval through existing admission/output operations | the estate | RN1; screen 23 |

The build also established outcome requirements for U19 (accountable owner, authorized act identities, target/effect/repetition, plan digest, approval input and evidence links) and U20 (alert-channel observations). Preserve these estate facts in the capability contracts. Existing `external/sfx-api/{conditions,incidents,incident,rehearsals,rehearsal,advisory}` files describe consumer assumptions to migrate, not Host-owned authority. **Removed 2026-11-14 (`421785d`):** those files are deleted; the estate facts named above are in the six queries' outcome contracts (3.5).

| U38 | A standing clearance for a class of act: how a response profile's delegation (an act permitted in advance, to whom, within which scope) meets a clearance policy, so a delegated act runs without a clearance per plan. Today clearance is resolved for one plan at its digest, and `flight-clearance.v1` is an open object whose policy is not readable (FE2) | the estate | RS1; RI3; 3.6's authority profile |
| U39 | Who may decide in a response: `record-owner-decision` and `approve-flight-plan` are the owner's today, so whether a person with the `operations` role who is not the owner may approve an act, as a delegation the estate answers, is the estate's to declare (FE2) | the estate | RD4; 7.5's "Approve one act of the plan" |

Already asked, and needed here too: U10 (the offered services and providers), U11 (the route's outcome and next action), U17 (an outcome contract's schema by id, for the views' checks), and the GCP plan's P0.2(j) and A1 (the declared actions).

## 12. Keeping this plan current

- Update an item's status in the same commit as its work, with the evidence: a commit, a run identifier, a record.
- Record each decision in section 13 with its date and source, and change the rows it affects.
- When first evidence corrects a row of 3.5, 3.6 or 7, correct it in place, with the date.
- When the design closes (DS3), give 6.3 its "built" and "still missing" columns and keep them truthful.
- When a unit lands, re-check its contract against the website's copy, unblock the item, and note the run.
- Register every new check in [testing.md](testing.md) before it is written.
- Push to `main` only when the owner says so; every push deploys.
- **The owner's standing gates this plan meets:** the guard extensions of section 10 (approved with the plan and written on 2026-11-14); the bootstrap run that grants the infrastructure account its new roles, and each environment revision's saved-plan digest, which spends on the owner's billing account (SL2); the program's owner inputs 1 and 2, when SL1 and RS3 start; a session for FE1, FE2 and FE7. None holds up the design.

## 13. Decision log

| Date | Entry |
|---|---|
| 2026-11-12 | **Draft 1**, from the owner's direction "SideFX Cloud Reliability & Incident Operations" and the request for a durable plan that guides the design. Written against `666bfce`. The source's ideas are mapped onto the program's unit 9 and Demonstrations 2 and 3 (2.1); the nine capability identities are resolved against the catalogue baseline as a first pass (3.5); the design brief names 22 screens (6.3). RD1–RD13 are recorded as choices with what settles each; no question is left for the owner before the design starts. |
| 2026-11-12 | **Held to the target architecture model**, at the owner's request ("ensure it reinforces the target architecture model"). Section 4 is now the architecture the plan holds to: every element in its ring, the estate's circuit and the tooling included (4.1); each of RI1–RI16 written as the schema constraint that carries it, with Ring 0 structure named only where no schema can (4.2); the five rules of "Facts are variability" applied to signals, incidents and rehearsals (4.3); what each kind of change takes (4.4). Section 8 is the boundary catalog, with each contract's enforcement mode. The review found and corrected: a cache of a person's read that did not say it is per person (RD7); record examples offered as a view's preview samples, against V8, which 4.5 now restates for a kept incident's records; a provider's name that could have become an `enum` in the website (4.3); and the design brief now asks the prototype to show the boundary (6.5, 6.9, 6.10). |
| 2026-11-12 | **Draft 2: corrected after an independent audit** against the README rules, architecture.md, the as-built documents and the contracts and code they describe. The corrections, in order of weight. (1) The workbench no longer validates a record against the estate's record contract: that would have made every state code the estate adds a website release, against invariant G. Record laws are enforced where a record is written; the workbench's read pins only what the frame reads (4.2, section 8). (2) A view, which is data, could have recolored "unobserved" or "unverified". The frame now draws three facts itself, from members of the read that are not codes (3.4, RI5, RI6, RI12; U19 and U20 ask for them). (3) A finished turn is never rewritten: the response restores the service and never delivers a person's review for them; the advisory after a run ended undelivered is a read on viewing, listed as a change to W5 (RD8, 4.5, RV3). (4) Kept incidents stay readable across a record's versions, and "kept once" became "each read kept, create-only" (RD7, 4.5). (5) Listed, where they had been silent: `content/workbench` v4, `gcp-integration/environment` v2 if a tool must read the topic, the owner's bootstrap run for the infrastructure account's new roles (SL2), the role's annotation in `policy/access`. (6) Rule 3: `x-uniqueBy` takes one member, so a signal has one identity and lists are `uniqueItems`; referential integrity is `x-refersTo`, checked by the suite; what no schema can tell (whose run a run is) is named Ring 0; the role each surface needs moves from a literal in code to policy (RI11). (7) Rule 9: a quiet, healthy service was unrepresentable (a condition now rests on an evaluation or a signal); the services whose levels show come from the read, not a website list; a second program exposed the board's first-program words and its missing empty state (PG1). (8) The measures had no producer: they are a revision of the evaluation's objectives, shown from kept evaluations (3.2, LR1). (9) False as-built claims removed: the follower shows no event message, and nothing checks a create-only store write (section 10). (10) "Notice" collided with the redirect's contracted notice; the person's message is an advisory. Clean in the audit: import direction, no bearer outside a request, nothing public, no admission without an approval post, every version and path claimed as built, the enforcement modes, the testing policy. |
| 2026-11-12 | **Design, draft 1** (DS1), in `designs/incident-operations/`: the 22 screens of 6.3, every record drawn through a view declaration in `js/records.js`. Begun on draft 1 and realigned to draft 2 the same evening: rendering again from the kept review is the route's own recovery inside the person's request, not an act of the response; the person's message is an advisory (screens `advisory` and `ended-undelivered`); the frame draws the three facts itself, from members that are not codes; screen 16's next action is the person's to approve, its advisory read on return. Google Cloud things carry Google's own terms, at the owner's request ("use this terminology from GCP", `docs/incident-operations-gcp-terminology.md`): a source's payload is shown verbatim (the Monitoring notification's `incident.incident_id`, `started_at`), Pub/Sub's topic, subscription and `messageId` apart from the alert, the SLO, SLI, compliance period and burn rate, GKE's Deployment, Pod, replicas and readiness, Cloud Audit Logs' and Cloud Logging's own fields, Service Health's relevance, and Google SRE's Incident Commander, Operations Lead and Communications Lead for the estate's responsibilities. The owner added: "We want screens to be able to inspect incomplete evidence runs as well and trouble shoot what happened. Failures must be inspectable." Screens 23 to 29 and section 7.8 answer it, drawn from two of the owner's own runs read with the owner's session: `82edb03d` (OV3 completed, objective not fulfilled: 32 control turns, no capability called, the turn budget reached, a continuation kept; payloads kept for turns 1 to 3 only) and `5f9df689` (completed, `PLAN_FAILED`). Added with it: the state Partial (6.4), RN1 to RN3 (9.10), U23 to U25 (11), and rows in 4.5 and 8. **For DS3, from drawing the screens:** `timeline` and `relations` are needed and `comparison` was used as specified; the view grammar lacks a verbatim text format for a field (a whole object can be shown verbatim) and a table cell holding a list of evidence references. The person's advisory needs its own contract (`run-advisory.v1`, carried by U21), because the communication record names the incident (RI10). The alert's two channels (RD11) need a record, and U20 should carry their state (the subscription's backlog and oldest unacknowledged message age). A record's view under its own page's head repeats the head, so the frame should name the blocks it draws. The handover act (screen 13), verify restoration, rehearse a scenario and send an update need their capabilities named in 7.5. The incident pill must show the last state read at each moment, never a fixed one. On a phone, the incident's head is about 850 px before its tabs: fold the severity and who holds it. |
| 2026-11-13 and 14 | **The build**, at the owner's request: "spin up multiple agents and let's implement incident operations plan", which is also the design's review (DS2). Before anything was built, what the plan names as blocking was checked that day with the owner's session, reading only: the catalogue (840 entries) declares none of the nine capabilities; sfx-api publishes none of U19, U20, U21 and U25 (its sources, and `GET /runs` answers 404); U23 is met in OV3's declaration (`objective-pursuit-request.v1` takes `conversationId`, and run `82edb03d` kept `continuation.resumeInput.conversationId`); and the GCP plan's P0.2(j) can be read, which cleared its actions engine (A1). So: (1) the website's half of every proof step was built ahead of U19 to U21, on the precedent of the review's page read (U8): the reads are optional in the policy's contract and absent from the shipped policy, so production states each absence, and the crawls serve the read contracts' examples (4.5); (2) the first evidence is one dated record (FE1, FE2, FE7, P0.2(j)), and 3.5, 3.6, 7.5 and 7.6 take it, with U38 and U39 asked of the estate; (3) the record contracts are written with the design's samples as their `examples`, six of which were corrected in the design to keep the laws of 4.2; (4) A1 was built with RS2, and each declared action's role is enforced (RI3); (5) the runs pages were checked on the owner's real runs (RN1). Built by a foundation agent, an evidence agent and five region tracks (runs; health with rehearsals and the program; the incident; views and primitives; the person's side with A1) in worktrees, merged on one integration branch, then one fix pass; 415 checks pass and every contract change is a new version. The design's findings, answered: `timeline` and `relations` are built and `comparison` as specified, all three waiting for the owner's review (V3); the `verbatim` and `references` formats exist; `run-advisory.v1` and the alert's channel are estate records that U21 and U20 carry; the frame names what it draws and each page has one heading; the handover, verify, rehearse and send acts are named in 7.5 (none is declared); the pill shows the viewer's own last read; on a phone the head folds. Found while building, and done: tables and lists had no empty words (4.3), now they have; a view could not account for a null member, now an optional binding does (4.5, V5); an unavailable run read now says whether it failed, broke its contract or passed its bound (7.8); a stub of the evaluate action was removed rather than declared, since its capability does not exist (X8), and its result's keeping is built generically (`keeps`). Not built, each verified: a "late" line from a declared deadline and the next action after an undelivered end (U11, A2); per-turn attribution on screen 25 (U24). The view grammar cannot yet show a block only when its member exists, nor omit a member of every row; the record views draw those with absence labels, and both are findings for the outcome views, not items of this plan. No guard was added; section 10's extensions of G3, G7, G11 and G12 were written with the plan, approved with it, on 2026-11-14 (`b84f014`), on the operations crawl's driver. |
| 2026-11-14 | **The boundary correction, built.** The owner: "those sfx-api changes (U19–U21) were bogus and violated the architecture. We need to get back on track." Removed (`421785d`, the page read in `cf1e452`, merged `22fc42b`): the six optional operations of `policy/sfx-api` and `readRunPage` (v6: the fourteen established operations, none optional), their path parameters, `src/sfx-api/operations.js`, the six `external/sfx-api` read contracts, `workbench/incident-capture` and the fake's endpoints; no test policy adds an operation. Each surface now: Service levels and a signal, Incidents and an incident, Rehearsals and a rehearsal render the latest kept outcome of an approved estate query run (`workbench/query-capture` v1, collection `captures`), whose and how old, reading the store only; with none kept they say not declared with their request (U19, U20) and offer nothing; a declared query is a `policy/workbench` v7 action whose `keeps` names its surface; the incident's state answer counts kept outcomes. The person's advisory is the `run-advisory.v1` record their own run carries in its events and output (`operations.advisoryContract`, `workbench/carried-advisory`), kept once with the turn; an ended turn shows it with its age, and a fresh one (`read-run-advisory`, U21) is not declared. The Page tab retrieves through the declared `read-retained-artifact` (U8). The six queries are declared as estate units (`deee5d3`, 3.5: Q1 to Q6 built with their digests), not flown: they wait on the caller binding found while declaring them (an input `principalId` is whatever the caller claims; only the admission can bind it, which is the owner's to decide) and on the owner's approval at each digest. The crawls keep captures from the capture contract's examples and carry the advisory in the run's own events; the G3, G7, G11 and G12 extensions are rewritten, their statements unchanged. The boundary's shipped, permitted and exercised checks pass; `observed/consumer-outcome-continuity` and `observed/consumer-program-authority` stay red as the owner's migration baseline (F02, F03: retained outcomes are still reduced, and progression is still the website's) |
