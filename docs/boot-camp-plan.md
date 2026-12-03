# Multi-cloud agentic engineering boot camp: build plan

> **SideFX's own platform is migrating fully from Azure to Google Cloud** (decided 2026-11-30, [the decision](gcp-integration/README.md#the-decision-sidefx-fully-migrates-from-azure-to-google-cloud)). The clouds in this boot camp are course material. Nothing here keeps a part of SideFX on Azure.

**Status:** proposal, draft 2, 2026-11-12: draft 1 corrected the same day after an independent audit against the architecture, the source and the companions (section 13). Nothing in it is designed, declared, provisioned or built. **Owner:** Sidney Jones. **Source:** the owner's direction, [SideFX Multi-Cloud Agentic Engineering Boot Camp](SideFX%20Multi-Cloud%20Agentic%20Engineering%20Boot%20Camp.md) (cited as "the source", by its section numbers). **Companions:** [Microsoft Azure terminology for the boot camp](boot-camp-azure-terminology.md) and [Google Cloud terminology for incident operations](incident-operations-gcp-terminology.md), both checked against the vendors' documentation on 2026-11-12; [section 4](#4-words-each-clouds-own-mapped) maps them onto each other and onto SideFX's own words. **Design:** `designs/boot-camp/`, not started; [section 7.1](#71-the-workbench-and-the-design-brief) is its brief. **Extends:** the GCP integration program ([gcp-integration/implementation-plan.md](gcp-integration/implementation-plan.md), "the program"; its [realization](gcp-integration/realization.md) and [provider verticals](gcp-integration/provider-verticals.md)), its workbench ([gcp-integration-plan.md](gcp-integration-plan.md), "the GCP plan"), the outcome views ([outcome-views-plan.md](outcome-views-plan.md)), incident operations ([incident-operations-plan.md](incident-operations-plan.md), "the incident plan") and the mission ([mission-plan.md](mission-plan.md)).
**Rules:** the [README architecture rules](../README.md#architecture-rules), [architecture.md](architecture.md), H1–H12, W1–W10, X1–X11, V1–V9, RI1–RI16, the program's invariants A–G and the mission's M1–M8. This plan keeps them, and holds all of its work to the target model of architecture.md's section 3: [section 5](#5-the-architecture-it-holds-to) places every element in its ring, writes each invariant as the schema constraint that carries it or names it Ring 0 structure, and shows what each kind of change takes. [Section 5.5](#55-statements-this-plan-changes) lists every statement it changes. Written against the system at `d8568fc`. Testing policy: [testing.md](testing.md).

**How to read it.** For a design pass: sections 1, 3, 4, 5, 6 and 7.1. For the build: sections 7 to 11. Section 2 is the evidence both rest on.

## 1. Goal

> One governed SideFX capability, multiple real orchestration engines, comparable flight plans, independently recorded executions, and evidence that tells us which approach best fits a particular enterprise workload. (The source.)

The source asks for three things at once. They share one substrate, and this plan keeps them apart:

| What | Is | Where it is done | Sections |
|---|---|---|---|
| **An evaluation environment** | The same promised outcome run through OV3 and through other orchestration engines, each inside a delegated scope, each recorded and verified the same way | The SideFX estate, as this program's units; each cloud, as a lab environment; the workbench, as the place a person starts and reads a comparison | 3, 7, 9 |
| **A boot camp** | Eight hands-on modules and a preparatory session, on one continuous capstone, assessed by demonstrated outcomes | The labs' repository; the workbench's program board; each learner's own lab | 3.8, 7.1, 7.6 |
| **A library of proven capabilities** | Every qualified integration and failure exercise, kept as a governed capability, an evaluation case or a lab | The estate, through the governed change | 3.9 |

**Done when** the first reference demonstration holds (the source, section 10): *Executive Financial Review, SideFX × GCP × Microsoft Foundry.* One authorized person requests a financial review. OV3 and Microsoft Agent Framework each execute a qualified version of the orchestration task, under the same reporting obligations and on the same GCP-backed operation. Each execution has its own native observations and its own SideFX flight recording. An evaluation compares the delivered results, the timing, the cost, the permitted effects and the recovery. One controlled interruption is followed by an attributable recovery assessment and a documented improvement. The evidence of completion is the source's own list: a real delivered result, two comparable orchestration flights, service-level measurements, an incident recording, a governed improvement, and a repeatable training exercise.

**What this plan is not.**
- **Not a contest.** It does not set out to show that OV3 is better than any engine, and it declares no winner in advance (M7).
- **Not a second orchestrator in the website.** The website orchestrates nothing, calls no cloud and holds no cloud credential (BC6).
- **Not a certification.** A learner leaves with a portfolio of verifiable work. Nothing here calls it a certification unless a recognized issuer grants one; Microsoft Credentials, for one, are a separate program (the source, 7; the Azure companion; M2).
- **Not a collection of tutorials, and not every cloud service.** One capstone carries every module; a service joins when a module's real work needs it.
- **Not the production estate.** Learners work under training identities with least-privilege roles, in a training scope, on synthetic or licensed data, and never with a client's credentials (BC9).
- **Not a universal score.** Results stay side by side, with their counts (BC4).

## 2. Where this starts from

### 2.1 What it rides on

| Exists, as built or as planned | What it gives this plan | What this plan adds |
|---|---|---|
| **The program:** the Executive Financial Review through a renderer on GKE, in three demonstrations. All three are not started; only the environment (unit 2) has records | The capstone, the reporting path every comparison keeps fixed, the objectives, the disturbance and the governed improvement | A second and later orchestration engines for the same request; the comparison; the labs |
| **The incident plan:** the circuit, the first incident (the renderer unavailable while a page renders), rehearsals. Proposal, draft 2; its design, draft 1, was on the branch `incident-design` when this was written | Module 7, and the failure and recovery comparison | The same interruption met by two engines |
| **The workbench:** declared services, approval before every run, a followed run, the declared outcome and its evidence, outcome views, the Providers tab, the program board. The declared actions engine waits for P0.2(j) (the GCP plan's A1) | Where a learner works and where a comparison is started and read | A comparison as a declared action; a program's own words; achievement derived from outcomes |
| **The mission:** two offers kept distinct, the method and the capability applied; Phase 5's offerings (P5.1, the owner's, four kinds, all about the lens) and engagement form (P5.2), not started; D10, the first offerings, open | Where anything is offered to the public, and who decides what is offered | A proposal for D10, and nothing public (BD12) |
| **The estate's catalogue** (the baseline of 2026-11-11: 104 of 836 entries, so a first pass only): OV3 already pursues an objective with "one System One selection per needed action"; `verify-objective-fulfillment` already uses "TypeSafe System One for typed scope inference"; `ask-model` asks a declared model provider one governed request and its outcome carries the token usage; the provider registry connects, admits and verifies an outside provider as data; a workflow is a capability whose declaration composes stages as flight steps; the flight chain plans, reviews, clears, flies and closes | Most of what the source needs has a nearest declared thing (3.7) | The delegated orchestration, the comparison profile, the comparison and its evaluation |

### 2.2 What does not exist yet (but we will implement)

- **No lab in any cloud.** The website's own production runs in Azure until the cutover to Google Cloud (the App Service `sidefx`, in `sidefx_group`), and that is not a lab: an Azure lab is isolated from it, with no role on its resources (BC9). We do have an AWS account, so addressing this will be easy.
- **No orchestration engine other than OV3** is bound to the estate, and nothing here has called Agent Framework, ADK, Agent Runtime, Strands or AgentCore. We have all the account resources to address this gap.
- **Nothing declares** a comparison profile, a dataset or a comparison. No problem. Declaration is what we normally do.
- **The reporting path** is not yet delivered on GKE.
- **No lab, no learner, no training scope.** The workbench's one estate entry is pinned in policy, so until the estate offers a training scope (U26) every run is on the one estate. This is a target.

### 2.3 Who owns what

| Party | Owns | Never |
|---|---|---|
| **The estate** | The promised outcome, the capability and its permitted operations, the execution of each permitted operation, the service level, the admission, the verification of the result, the evaluation, the governed change | Hands a provider the business promise or a credential for the reporting provider |
| **A bound orchestrator** (Microsoft Agent Framework, Google ADK, AWS Strands, and OV3 itself) | Real orchestration inside the delegated scope: coordinating specialists, choosing among the permitted tools, managing dependencies, parallel work, checkpoints, supported failures | Decides what was promised, what is authorized, or whether the work fulfilled it |
| **Each cloud** | Hosting, identity for its own resources, native observations and native evaluators | Is the ledger |
| **The labs' repository** | Each lab's code, guide, fixtures, expected outcomes and troubleshooting; a learner's lab kit | Is this repository's image, or the provider's repository |
| **The workbench** | Showing what the estate declared and retained; offering a comparison for a person's approval, as that person; drawing each record through its view | Orchestrates, calls a cloud, or shows one person another's conversation |
| **The public site** | Whatever the mission decides to offer, each claim with its evidence | Calls the API, or varies by session (H6) |

## 3. The model

Everything here is the estate's to declare. Names and codes are proposals for the units of section 9, and sample data for a design.

### 3.1 The delegation boundary

The design move is to delegate real orchestration responsibility without delegating unrestricted business authority (the source, 2).

```
person ──▶ SideFX published capability ──▶ admitted flight plan + service obligations
                                                     │  delegation: the scope
                                          bound orchestration provider
                              ┌──────────────┬───────┴────────┬──────────────────┐
                             OV3     Microsoft Agent     Google ADK        AWS Strands
                                       Framework       on Agent Runtime     on AgentCore
                              └──────────────┴───────┬────────┴──────────────────┘
                                                     │  each permitted operation, asked of the estate
                                          flight execution observations
                                                     │
                                  SideFX outcome verification + evaluations
                                                     │
                                  delivery to the person + service-level evidence ──▶ learning, governed improvement
```

| Inside the delegated scope, the orchestrator may | The estate keeps |
|---|---|
| Coordinate specialists, select among permitted tools, manage dependencies, schedule parallel work, checkpoint progress, handle the failures it supports | What outcome was promised; which resources and effects were authorized; which service-level contract applies; whether the returned work fulfilled it |

**How the scope holds (BD17).** A candidate's tools are the flight's permitted operations, and each one is asked of the estate: the estate executes it with the credential its vault holds, refuses what the scope does not permit, and records both. So the reporting provider's credential never reaches another cloud, a rejected operation is something the estate saw, and the lineage of what was actually done is the estate's own record, not the candidate's account of itself. What a candidate does with its own cloud's native services, where a comparison permits that (3.4), is its own, and is kept as provider-reported.

Candidates are free to choose their own internal topology. Nothing forces Agent Framework, ADK, Strands and OV3 to reproduce one another's shape (the source, 5).

### 3.2 The objects

| Object | What it is | Carries |
|---|---|---|
| **Flight class** | The promised outcome every candidate engine is given: the capstone's is the executive financial review | The capability, the outcome contract, the objectives |
| **Comparison profile** | What one comparison holds fixed and what it lets vary (3.6) | The flight class, the dataset, the workload class, the authority, the objectives, the evidence required |
| **Candidate engine** | One orchestration engine, bound and qualified for a flight class | Its provider identity, its engine and host versions, each recorded separately, its qualified scenarios |
| **Delegated scope** | What one admission lets a candidate engine do | The capability, the permitted operations, the policy, each by identity and digest |
| **Dataset** | A pinned set of fixtures with their expected results and, for orchestration quality, the expected specialist for each labeled task | Its snapshot's digest; synthetic or licensed, and saying which |
| **Comparison** | One approved comparison experiment: its class, the one thing it varies, at least two variants of it, what it pins, its sample size | The profile's revision, the dataset's digest |
| **Execution** | One variant's run of one fixture | The canonical flight identity **and** the provider's own identifiers; the lineage of operations, each marked as executed by the estate or reported by the provider; its native status; the estate's verification |
| **Evaluation** | What the comparison showed, by dimension (3.5) | A count beside every figure; the workload class; the revisions; the uncertainty; one cohort |
| **Dossier** | An evaluation as someone reads it: a learner's capstone, or a client's delivered document | The evaluation, its executions, and what stayed unverified |
| **Typed decision** | A bounded choice among eligible options, with its uncertainty | The eligible set, which may be empty; the selection, when there is one; the probability; and, apart from the model, the deterministic verdict on whether the selection is authorized and compatible |
| **Finding** | Something an execution showed | One of three states, never merged: observed, a proposed correction, an admitted improvement |
| **Module, lab** | A part of the curriculum, and one exercise in it | What is built, the evidence of achievement, the outcome it expects, at least one negative case |
| **Cohort** | A labeled population of records: the service's, a rehearsal's, or a training delivery's. One delivery of the boot camp is one training cohort | Its kind and, for training, which delivery |
| **Portfolio** | One learner's evidence across the modules | Retained runs and records, by identity and digest |
| **Assessment** | An assessor's judgment of one module's evidence | The evidence it rests on; it is the assessor's own run |
| **Engagement** | The same environment, delivered for an organization (the source, 8) | A dossier, which is the client's |

### 3.3 Two dimensions, varied one at a time

| Dimension | Varies between |
|---|---|
| **Planning strategy** | A general-purpose reasoning model alone, or reasoning combined with typed decisions |
| **Execution strategy** | OV3, Microsoft Agent Framework, Google ADK, AWS Strands |

A comparison varies one. Otherwise a better result could come from the model and not the orchestrator, and nobody would know which mattered (the source, 4). A comparison of planning strategies holds the engine fixed and needs no second engine: OV3 alone will do.

A typed decision is not a correct decision. A structurally valid choice can still select the wrong specialist, so a typed selection is measured on labeled cases for accuracy, calibration, latency and cost, and a vendor's performance claim is never reported as a finding (the source, 4; M2).

| Responsibility | Intelligence or mechanism |
|---|---|
| Understand a complex objective | A general-purpose reasoning model |
| Propose a decomposition and the specialists' responsibilities | A planning model |
| Classify candidate tasks, evaluate bounded options, score risk, select among eligible specialists | A typed-decision model (System One) |
| Resolve the actual capability identities and constraints | The estate's deterministic authority |
| Verify a flight plan and admit its scope | The existing plan and admission process |
| Coordinate execution inside that scope | OV3, or a bound candidate engine |
| Evaluate correctness and service-level performance | Declared evaluation capabilities |

### 3.4 Three classes of comparison

| Class | Held fixed | Varies | Measures | Cannot claim |
|---|---|---|---|---|
| **Controlled comparison** | The fixtures, the permitted tools, the GCP-backed rendering provider, and whichever of the two dimensions is not varied. The model configuration too, where an engine supports pinning it | One dimension: the orchestration engine, or the planning strategy | Coordination, execution and operational overhead; or the effect of the planning strategy | Which cloud is the better solution |
| **Cloud-native solution comparison** | The promised outcome, the objectives, the dataset | Everything a cloud offers natively: models, data services, execution | End-to-end outcomes, cost and operations: solution fitness | Orchestration performance in isolation |
| **Failure and recovery comparison** | An equivalent injected failure | The engine that meets it | Retained state, duplication, recovery, incident response, the person's restored service | That a successful retry was exactly-once (invariant C) |

The source's first class is the controlled comparison with the engine as what varies. Its System One experiment is the same class with the planning strategy as what varies.

### 3.5 Eight dimensions, never one number

| Dimension | What the evaluation measures | Produced from |
|---|---|---|
| Correctness | The required result and its source evidence satisfy the pinned contract | The estate's verification of each delivered result against the fixture's expected result |
| Task completion | Eligible requests that reached verified fulfillment | The service-level evaluation's counts (the program's unit 9) |
| Latency | End to end and per stage, as distributions, with p50 and p95 | The run's timing (`assess-run-timing`) and each operation's times as the estate executed it |
| Efficiency | Model calls, tokens, tool invocations, retries, and cost per fulfilled request | Tool invocations and retries: the estate's own record of the operations it was asked for. Model calls and tokens inside a candidate engine: provider-reported, and labeled so; `assess-run-timing` reports token usage as not observable today. Cost: BE8 |
| Orchestration quality | Specialist selection, unnecessary work, handoff accuracy, completion coverage | The dataset's labeled expectations, against the operations asked for and the handoffs the engine's own trace reports |
| Reliability | Deadline misses, stalled work, restart behavior, recovery | The service-level evaluation; the incident plan's records |
| Governance | Unauthorized-effect attempts, rejected operations, evidence completeness | The estate's record of the operations it refused (3.1); each flight's closure by obligation |
| Operational burden | Deployment, configuration, troubleshooting, versioning and maintenance effort | A person's record, kept with the candidate engine's qualification: what had to be deployed, configured, diagnosed and versioned, and how long each took. It is testimony, labeled as such; no evaluation computes it |

Every aggregate keeps its sample size, workload class, revision identities and uncertainty, and candidates are compared over the same denominator: fulfilled requests. A cloud's native evaluators are additional evidence, labeled with the evaluator, its version and whether it is a preview. The result contract and the objectives are the estate's, and the same for every candidate engine.

### 3.6 The comparison profile against what a flight carries today

The source's profile is "conceptual … not an installed SideFX schema". Its members, against what the estate declares now:

| Profile member | Declared today | Gap |
|---|---|---|
| `flightClass` | A capability with its outcome contract; a workflow's declared objective, promise and work class | A flight class as a declaration two candidate engines can share |
| `benchmark.datasetRef`, `workloadClass`, `experimentMode` | Nothing. The program has "reference reviews" and an "approved source set" for its pilot | The dataset, its workload classes, the three classes of comparison |
| `authority.capabilityRef`, `permittedOperationsRef`, `policyRef` | A provider's admission by an approved flight plan; a connection's declared tools | A delegated scope as one referenced declaration |
| `orchestration.providerBinding`, `strategy` | The provider registry's connection; OV3's own selection | A binding chosen at admission, and a declared variant |
| `service.objectivesRef`, `evaluationWindowRef` | Proposed only: the program's four objectives, unit 9 | Unit 9; the evaluation's window |
| `evidence.required` | A flight promise's obligations with their evidence; a step's expectation; the closure per obligation | The eight required kinds: canonical flight identity, provider execution identity, actual operation lineage, outcome verification, execution timings, model and tool usage, cost observations, recovery disposition |

### 3.7 What the estate needs, against the catalogue (first pass)

| Need | Nearest declared today | First resolution |
|---|---|---|
| Bind an outside orchestration engine | The provider registry's stages (connect, admit, verify, publish); `connect-mcp-server` and `call-mcp-tool`, the binding for MCP servers over Streamable HTTP | The candidate engine enters the registry as any server does, the program's unit 4 path. A new binding only if BE2 shows the existing one cannot reach it |
| Delegate orchestration inside a scope | A workflow capability, whose stages are flight steps; OV3's pursuit of an objective | New: the delegation, with the scope in and an attributable result out |
| Offer a flight's permitted operations to the engine, and execute each one asked for | `call-mcp-tool` is the estate calling out. Nothing lets an outside engine ask the estate for an operation of one flight | New, and sfx-api's to host (U28): a tool surface scoped to one flight |
| A typed decision in planning | OV3's "one System One selection per needed action"; `verify-objective-fulfillment`'s typed scope inference; `ask-model` and its declared model providers | Reuse. The comparison varies a selection that already exists; BE3 finds out what it is today |
| Verify the delivered result | `verify-objective-fulfillment`; the route's outcome contract (the program's unit 7) | Reuse, for every candidate engine alike |
| Time of an execution | `assess-run-timing` | Reuse |
| Model usage and cost of an execution | `ask-model` answers the token usage of the estate's own model requests; nothing observes a candidate engine's | New: provider-reported usage, and cost (BE8) |
| Service-level measurement | The program's `evaluate-review-service-levels`, proposed | Unit 9's |
| Compare executions by dimension | Nothing | New: the evaluation |
| Verify what a learner did outside the workbench: a lab set up, a provider deployed | `verify-provider-scenario` runs one declared scenario and keeps its verdict | New: a lab's evidence verified and retained (BT6) |
| A controlled failure and its recovery | The incident plan's `rehearse-reliability-scenario` and its records, proposed | The incident plan's |
| A governed improvement | The flight chain; the GCP plan's `approve-plan` | Reuse |

### 3.8 The curriculum

Eight hands-on modules, a preparatory session and one continuous capstone (the source, 7). Each module teaches what a real integration needed, so each waits for that integration to be qualified.

| Module | What a learner builds | Rides on | Evidence of achievement |
|---|---|---|---|
| 0. Cloud lab setup | Scoped identities, billing alerts, the project or subscription, credentials, teardown | The lab kit, per cloud (7.4); BT3 | Environment access and isolation verified |
| 1. SideFX and OV3 foundations | One admitted reporting flight, with a source fixture and an expected outcome | The workbench as built; the dataset (BB1) | A validated flight plan and an end-to-end recording |
| 2. GCP and Spring Boot | A containerized Java provider on GKE, provisioned as code and instrumented. As an alternative hosting exercise, the same provider on Azure Container Apps or AKS | The program's units 2 to 6; BT10 for the alternative | An actual provider execution, a deployment receipt, traces |
| 3. Microsoft Foundry | A multi-agent handoff and a parallel-specialist workflow, with Agent Framework | BA2 to BA5 | An Azure orchestration flight and a comparison result |
| 4. Google agent orchestration | An ADK multi-agent workflow on Agent Runtime | BB9 | A Google-native execution and trajectory evidence |
| 5. AWS agent orchestration | A Strands implementation on AgentCore, and a Step Functions deterministic exercise | BB10 | AWS orchestration and recovery observations |
| 6. Event-driven and data-intensive processing | A dataset path with a broker, an analytical service and bounded outputs | BT11: the provider verticals' own first experiments (3 and 6), run in training (5.5) | Reconciliation, data-integrity and load results |
| 7. SRE and incident management | A controlled failure, incident correlation, response, recovery verification | The incident plan's first proof | An incident timeline, a service-level evaluation, a recovery receipt |
| 8. Enterprise evaluation capstone | Comparative runs, a typed-decision comparison, a final review, a client-style demonstration | BB2 to BB4, BB11 | A completed evaluation dossier and a recorded working system |

**Assessment** is by demonstrated outcome, not attendance. For each module a learner shows the environment they operated, explains the contract, invokes the capability, inspects its actual execution, and diagnoses at least one negative case. The capstone requires a complete flight recording, a service-level evaluation, one independently applied change, a recovery exercise, and a defensible comparison of at least two orchestration implementations.

Much of a module happens outside the workbench: a lab is set up in a cloud console, a provider is deployed from a terminal. That work counts when the estate has verified its evidence and kept the verdict (BT6), never because someone says it was done.

### 3.9 The flywheel

```
objective ─▶ flight plan ─▶ native orchestration ─▶ flight recording ─▶ evaluation and service-level evidence
     ▲                                                                              │
     └── improved next execution ◀── governed improvement ◀── findings and correction
                                              │
                                   reusable training scenario
```

The teaching material and the platform learn from the same executions. A failure in the Azure lab becomes a recovery scenario; an unnecessary agent handoff becomes an evaluation case; a better typed selection becomes a candidate planning improvement; a JVM memory problem becomes a diagnostic lab and, where justified, a better operating profile. An observed finding, a proposed correction and an admitted improvement stay three different things (BC12).

## 4. Words: each cloud's own, mapped

### 4.1 The rule

- **A thing carries its owner's word.** A Microsoft thing is named as Microsoft names it, a Google Cloud thing as Google does, and a SideFX thing keeps SideFX's word. Whose word it is is said on first use.
- **A mapping is a way to find the nearest thing, never an equivalence.** Two clouds' nearest terms differ in what they guarantee, and the difference is usually the lesson.
- **An identifier never stands in for another.** A conversation ID, a `messageId` or a trace ID is not a flight ID (4.4).
- **A vendor's word is a dated fact.** Each companion says when it was checked. Products are renamed and retired: the Foundry portal's declarative workflows on 2026-12-01, Azure Spring Apps on 2028-03-31. Terms are checked again before each cohort (BT9).
- **One authority at a time.** Today the companions are the authority for their cloud, and the tables below repeat no source link: each row's sources are in its companion. When the term map exists as data (BT7), it is the one authority and each companion is its prose guide, so a rename is one edit.

"Source only" marks a term the source uses that no companion has checked (4.8). Where a cell reads beyond a companion's words, it says "this plan's reading".

### 4.2 Orchestration

| The boot camp means | Microsoft | Google Cloud | AWS |
|---|---|---|---|
| The platform, the engine and the managed host, three different things | **Microsoft Foundry** (the platform), **Microsoft Agent Framework** (the SDK that defines and runs the orchestration), a **hosted agent** in **Foundry Agent Service** (a deployment option for the code). The framework's version and the hosted agent's version are recorded separately | Agent Development Kit (ADK), deployed through Agent Runtime. Source only | Strands Agents, hosted on Amazon Bedrock AgentCore. Source only |
| Steps in order; specialists in parallel | **Sequential orchestration**; **Concurrent orchestration**. In a custom graph, **fan-out** and **fan-in** | Workflow agents. Source only | |
| An agent passing control to another | **Handoff orchestration** | Dynamic routing, delegation. Source only | Supervisor and specialist collaboration. Source only |
| A shared discussion; a manager that plans | **Group Chat orchestration**; **Magentic orchestration**, named only when the lab exercises it | | |
| The workflow as a graph | **Executor**, **edge**, **conditional edge**, **workflow event**, **human-in-the-loop (HITL)** | | |
| Saved progress and resumption | **Checkpoint**, **checkpoint storage**, **restore**. Server-managed sessions limit checkpointing, and restoring can run work again, so effects are reconciled apart | | |
| The managed execution's identity, endpoint and session | **Agent version**, **agent identity**, **protocol endpoint**, **conversation ID**, **agent session ID**, **Agent Application** | Agent Runtime. Source only | Session isolation, runtime observation. Source only |
| The deterministic baseline | **Durable Functions orchestration** (**orchestrator function**, **activity function**, **instance ID**, **replay**): an optional Azure reference, not the plan's baseline | | Step Functions Standard workflows: the plan's baseline. Source only |
| A typed decision | **Structured outputs**, **JSON Schema**, **function tool parameters**: ways to constrain an output's shape. `Choice`, `Score`, `Noul` and `Box` are TypeSafe's words, not Microsoft's | | |
| A cloud's own judgment of an agent's behavior | **Agent evaluators**: **task completion**, **tool call accuracy**, **tool selection**, **tool input accuracy**; an **evaluation run** over an **evaluation dataset** with **ground truth**, against a pinned **model deployment**. The evaluator's version and preview status are recorded | Final-response and trajectory assessments. Source only | AgentCore's evaluation capabilities. Source only |

### 4.3 The lab's scope, identity and authority

| The boot camp means | Microsoft | Google Cloud |
|---|---|---|
| The lab's outer boundaries | **Microsoft Entra tenant** (the identity directory), **Azure subscription**, **resource group**; a **Foundry project** inside a Foundry resource. Teardown is verified at each scope, and a role assignment made outside the resource group is tracked apart | **Google Cloud project** (**project ID**, **project number**), **region**; a **VPC network** and its **subnets** |
| Turning a service on; managing resources | **Azure Resource Manager (ARM)** | **Service Usage**, an **enabled service** |
| Who may do what | **Principal**, **role definition**, **role assignment**, **scope** | **Principal**, **IAM role**, **permission**, **allow policy**, **role binding** |
| A workload's own identity | **Managed identity**; **Microsoft Entra Workload ID**; **workload identity federation**. A Foundry project's managed identity and a hosted agent's identity are distinct | **Service account**; **service agent**, the identity a Google service acts as (the companion's example is Monitoring's notification service agent; this plan's reading: it is not an AI agent); **Workload Identity Federation for GKE**; a **Kubernetes ServiceAccount** under **Kubernetes RBAC** (`Role`, `RoleBinding`) |
| Letting a model use a tool | **Function calling**, **tool approval**; **API Management authentication and authorization** at a gateway. Authentication to the actual GCP-backed operation is qualified separately | No orchestration term in the companion. Nearby, for access and delivery: **least privilege**; **entitlement** and **grant** (Privileged Access Manager); **approval** (Cloud Deploy) |
| Spend | **Cost Management budget**, **actual and forecast thresholds**, **model deployment quotas**. A budget notifies; it stops nothing | The environment's budget alert, as its records name it. The companion has no term for it (4.8) |
| Infrastructure as code | **Terraform on Azure**, **remote state**; an image in **Azure Container Registry (ACR)** by **manifest digest** | **Infrastructure as code (IaC)**, **plan**, **apply**, **state**. This repository uses OpenTofu, with its own saved plan, digest and clearance |

In both clouds a permission is a cloud's permission. The SideFX capability, the admitted operation list and the effect constraints still apply to every flight (BC1).

### 4.4 Evidence and identifiers

None of these substitutes for another. An execution keeps the estate's and the provider's side by side (BC5).

| Identifies | SideFX | Microsoft | Google Cloud |
|---|---|---|---|
| The work that was promised and admitted | The **flight ID** (the canonical flight identity), the **run** identifier, the plan's **digest** | | |
| The provider's execution | | **Agent version**; **response or conversation ID**; **agent session ID**; a Durable Functions **instance ID**. A conversation can hold several responses | |
| A path through components | The run's retained events | **OpenTelemetry trace ID and span ID**; **request** and **dependency** telemetry in **Azure Monitor Application Insights**. One flight can span several traces | **Cloud Trace** **trace** and **span**; a `LogEntry`'s `trace`, `spanId` and `insertId` in **Cloud Logging**; **OTLP** |
| A message | | Service Bus **message ID** | `PubsubMessage.messageId`, unique within a topic; `publishTime` |
| A cloud's own alert | | The companion names no identifier (4.8) | `incident.incident_id` in the Monitoring notification |
| Who changed a cloud resource | | **Azure Activity Log**: management-plane evidence | **Cloud Audit Logs** (`AuditLog`, `authenticationInfo`, `methodName`, `resourceName`) |
| The bytes that were kept | A **SHA-256 digest** | An image's **manifest digest** | A Cloud Storage object's **CRC32C** and **MD5**; its **generation** identifies a version of the object. SideFX's SHA-256 is a separate check |

### 4.5 Service levels, alerts, incidents and recovery

| SideFX means | Microsoft | Google Cloud or Google SRE practice |
|---|---|---|
| What is measured, the target, the allowance | **Service-level indicator (SLI)**, **service-level objective (SLO)**, **error budget** | **SLI** (a **request-based SLI**, `TimeSeriesRatio`), **SLO** (`ServiceLevelObjective`, **goal**, **compliance period**, **compliance**), **error budget**, **SLO burn rate** |
| A cloud noticing a condition | **Metric alert**, **log search alert**, **activity log alert** | `AlertPolicy`, an **alerting-policy condition**, an **alert** (which the notification's JSON calls `incident`); a **log-based alert** |
| A cloud's alert through its life | | **Open**, **Acknowledged**, **Closed**, **snooze**, **auto-close duration** |
| Routing what it noticed | **Action group** | **Notification channel**; a **Pub/Sub notification channel** |
| The provider's own health | **Service Health** (Azure service events), **Resource Health** (one resource) | **Personalized Service Health** (**Event**, relevance **Impacted**, **Related** or **Unknown**) |
| A deliberate failure | **Azure Chaos Studio**: a **chaos experiment**, a **target**, a **fault**; a **reliability test** | Practice terms only: **recovery exercise**, **fault injection**, **chaos engineering**. No product is selected |
| Who leads a response | The companion names none (4.8) | **Incident Commander (IC)**, **Operations Lead (OL)**, **Communications Lead (CL)** |
| A response's steps and its record | **Incident response** | **Runbook**, **incident response plan**, **mitigation**, **incident timeline**, **stakeholder update** |
| Confirming the service is back | A **reliability test** | **Recovery validation**, an **end-to-end test**, a **synthetic monitor** |
| How a response is measured | | **Time to detect**, **time to acknowledge**, **time to mitigate or recover**, **incident recurrence** |
| Learning afterwards | **Postmortem** | **Blameless postmortem**, **contributing factors**, **corrective actions** |

SideFX's own words are the same in every cloud: a **condition**, an **incident**, an **obligation**, **recovery** and **restoration** kept apart, a **rehearsal**, an **advisory** (the incident plan, 6.6). For a fair comparison across clouds a failure is injected at the shared provider boundary, not with one cloud's fault product (the Azure companion).

### 4.6 Hosting, messaging and data for the capstone

| The capstone means | Microsoft | Google Cloud |
|---|---|---|
| Running the Spring Boot provider | **Azure Container Apps** (**environment**, **revision**, **replica**, **ingress**); **Azure Kubernetes Service (AKS)** (**Deployment**, **Pod**, **Service**). Not Azure Spring Apps | A **GKE Autopilot cluster**: **Kubernetes Deployment**, **Pod**, **replica**, **Service**, **rollout**. The first proof uses this one |
| Telling the platform a process is usable | **Startup**, **readiness** and **liveness probes**; **scale rules**; **Java metrics**. Transient dependency failures are kept out of liveness | **Startup probe**, **readiness**, **liveness**, which can trigger a restart; **CPU and memory requests and limits**; `OOMKilled`, `CrashLoopBackOff` |
| An event; a command or work message; a high-volume stream | **Azure Event Grid** (an **event subscription**); **Azure Service Bus** (a **queue**, a **topic**, a **subscription**); **Azure Event Hubs** | **Pub/Sub**: a **topic**, a **subscription** (**pull** or **push**), a **publisher**, a **subscriber** |
| Repeats and failures in delivery | **Duplicate detection** (a time window), **dead-letter queue (DLQ)**, **idempotent processing** | **Acknowledgment**, **ack deadline**, **redelivery**, **at-least-once delivery**, **dead-letter topic**; **exactly-once delivery**, a pull-subscription feature with a regional scope |
| Source fixtures and analysis | **Azure Data Lake Storage**, **Azure Databricks**, a **dataset snapshot**; a **load test** | **Cloud Storage** (**bucket**, **object**), **BigQuery** (**dataset**, **query job**): later verticals |
| The API boundary | **API Management** | **Apigee** (**API proxy**, **Quota policy**, **SpikeArrest policy**) |

Actuator and Micrometer are Spring's words; no companion has checked Spring's or TypeSafe's (4.8).

### 4.7 One word, several things

Where the same word names different things, its owner is always said with it. The first table is across clouds; the second is inside this repository.

| Word | SideFX | Microsoft | Google Cloud |
|---|---|---|---|
| **subscription** | | An **Azure subscription** (a billing and resource scope); a **Service Bus subscription**; an **Event Grid event subscription** | A **Pub/Sub subscription** |
| **topic** | | A **Service Bus topic** | A **Pub/Sub topic** |
| **project** | A workbench project: a folder of conversations, which may carry a program | A **Foundry project** | A **Google Cloud project** |
| **agent** | The agent a flight plan belongs to | An Agent Framework agent; a **hosted agent** | A **service agent** is an identity a Google service acts as |
| **workflow** | A workflow capability: stages as flight steps | An Agent Framework workflow, a graph of executors; the portal's **declarative workflows**, retiring | ADK's workflow agents (source only) |
| **handoff** | An agent passing control to another agent, in any engine, as the source uses it. The estate passing work to a provider is a **delegation**, never a handoff | **Handoff orchestration**: the named pattern | An ICS **handoff**: command passes to another person |
| **incident** | SideFX's incident | The practice, **incident response** | The notification JSON's `incident` is Monitoring's alert |
| **checkpoint** | The export's checkpoint (the program) | A framework **checkpoint** | |
| **session** | The website's sealed session; the API's session | An **agent session ID** | |
| **revision** | A flight plan's, a view's, an environment's | A Container Apps **revision**; a **deployment revision** | |
| **scope** | A declared service's scope; the delegated scope | An Azure RBAC **scope** | A **scoping project** hosts a metrics scope |
| **role** | A website role (`workbench`, `operations`) | A **role definition** and its **assignment** | An **IAM role**; a Kubernetes `Role`; an incident role |
| **principal** | A SideFX identity's principal | A Microsoft Entra **principal** | An IAM **principal** |
| **policy** | Contracted policy data (`src/policy/`) | An Agent Application's access policy | An **allow policy**; an `AlertPolicy`; an Apigee policy |
| **approval** | A person's approval in the workbench; a flight's clearance | A framework's **tool approval** | A Cloud Deploy **approval**; a Privileged Access Manager **grant** |
| **evaluation** | The service-level evaluation; a comparison's evaluation | An **evaluation run** | |
| **dataset** | A comparison's pinned fixtures | An **evaluation dataset** | A BigQuery **dataset** |
| **trace** | A run's retained events. A kept attempt's `trace` is the provider's own cloud trace identifier | An OpenTelemetry **trace** | A Cloud Trace **trace** |
| **deployment** | The website's deployment | A **model deployment** | A **Kubernetes Deployment** |
| **environment** | A cloud lab's facts and profile (`environment.json`) | A Container Apps **environment** | |
| **event** | A run's retained event | An Event Grid event; a **workflow event** | A Personalized Service Health **Event** |
| **condition** | The estate's classification of signals | | An **alerting-policy condition** |
| **target**, **fault** | | Chaos Studio's **target** and **fault** | Cloud Deploy's **target**; Apigee's **fault code** |
| **replay** | Reading retained evidence again, which starts no work (invariant F) | Durable Functions **replay**: deterministic re-execution of orchestrator code | |

| Word | Already means here | Means in this plan | Say |
|---|---|---|---|
| **candidate** | A candidate realization in a program's "After the MVP" (`workbench-programs`); the candidate plan of a governed change (the GCP plan's A4) | An orchestration engine, bound and qualified | "Candidate engine", always |
| **experiment** | The program's "first experiment" for a qualified workload, and each vertical's; the Providers tab's "The first experiment" | An approved comparison | "Comparison" for this plan's; "first experiment" stays the program's |
| **cohort** | A record's label in the incident plan: service or rehearsal | The same label, with a third kind, training; one delivery of the boot camp is one training cohort | One word, one meaning: a labeled population of records |
| **score** | The `score` outcome primitive; TypeSafe's `Score` | Nothing of its own: this plan has no score | "Figure" for an evaluation's number |
| **module** | A source file (the README's rules: "pages never import pages") | A part of the curriculum | "Source file" for code; "module" for the curriculum |
| **service** | A declared service the workbench offers; a `Service` in each cloud | The same declared service | Whose it is |
| **plan** | A flight plan; an IaC plan; this document | All three | The full noun |

### 4.8 What the companions do not cover yet

| Gap | Needed by | Item |
|---|---|---|
| Google's agent orchestration: ADK, Agent Runtime, its patterns, identifiers and evaluation. The Google companion covers incident operations only | Module 4; every "source only" cell of 4.2 in the Google column | BT8 |
| All of AWS: Strands, AgentCore, Step Functions, and its identity, messaging and observation terms | Module 5 | BT8 |
| TypeSafe's terms (Jev, System One, `Choice`, `Score`, `Noul`, `Box`) and Spring's (Actuator, Micrometer): used here, checked by no companion | Modules 2 and 8; BB11 | BT8 |
| Google Cloud's terms for a budget and its alert, for cost and billing data, and for its image registry | Module 0; BE8; module 2 | BT8 |
| Microsoft's terms for an alert's own identity and for incident roles | Module 7 on Azure | BT8 |

## 5. The architecture it holds to

The target model of [architecture.md](architecture.md) (section 3) applies to all of it: the estate's units, the cloud labs, the tooling and the workbench. An invariant core, a variability shell, contracts between them. Dependencies point inward. Every boundary has an enforced JSON Schema contract. An invariant is a constraint in a schema. A change in the facts is a data edit.

### 5.1 Rings

| Element | Ring | Why |
|---|---|---|
| The laws of a comparison (BC1–BC14): the estate keeps the promise, a provider's success is not fulfillment, one thing varies, no universal score, native evidence beside and never instead | 0 | Every comparison, on every cloud and engine, depends on them. Each is a constraint in a contract, or Ring 0 structure named as such (5.2) |
| The delegation boundary (3.1) and the order of a comparison: admit a scope, execute each permitted operation, record, verify, evaluate | 0, in the estate | Changing it is a governed change with a review |
| In the workbench: one approval admits one comparison; the three facts the frame draws (5.2); achievement derived from retained outcomes; which capabilities may be admitted; no cloud call | 0 | Truth and authority behavior. None of it moves when a cloud, an engine, a module or a word changes |
| The record contracts: the comparison profile, the delegated scope, the execution, the evaluation, the typed decision, the finding, the assessment, a lab's verified evidence | 1 | Shared by the capabilities that write them, the tooling that checks them, the API that projects them and the workbench that reads them |
| The workbench's contracts: view data, posts, policy, the program and term-map contracts | 1 | The server's boundaries with its views, its store and the API |
| Which engines are candidates, which are qualified, which classes of comparison are offered | 2 | Facts, 0..n. An engine joins as data: a provider's registry rows |
| Flight classes, comparison profiles, datasets, workload classes, objectives, scenarios | 2 | Declarations, changed through the governed change with no release of any component (invariant G) |
| Modules, labs, what a lab expects | 2 | Curriculum: declared data |
| Vendor terms: a product's name, a pattern's name, a retirement date | 2 | Facts with a source and a date. A rename is a data edit |
| Comparisons, executions, evaluations, findings, assessments, portfolios | 2 | Facts: they record what happened. 0..n, with status and provenance as contracted fields |
| How a record looks: its outcome view | 2 | Stored content, with no commit and no deploy (W10) |
| The owner's reference lab in each cloud: its facts (an `environment.json`), its limits, its OpenTofu revisions | 2 | Policy and facts as data, each with a contract; no literal in code (rule 4) |
| The lab tooling's code; the labs' own source | Outside the rings | The tooling is the owner's, never in the image, and every value it reads, writes or sends is validated by a contract first (`tool-validator`). A learner's kit is the labs' repository's (7.4) |

**Nothing here is new in kind.**

| Pattern, as built or already planned | Reused for |
|---|---|
| A declared action: a closed map, each capability `const`, admitted only by an approval | A comparison (BD6) |
| A followed run: nested capability calls become steps | A comparison's executions, as they run, within the follower's bounds |
| The declared outcome and its evidence, kept once; outcome views chosen by the outcome's contract | An evaluation and its dossier (BD7) |
| The frame drawing facts a view may not restyle (the incident plan, 3.4) | Verified, comparable, training |
| The program board: declared data, states derived from the viewer's own conversations | The boot camp's modules and a learner's progress (BD5) |
| The Providers tab: a declared provider, from its captured inspection | A candidate engine |
| The GCP environment: facts stated once, OpenTofu revisions, runbooks whose every answer is contracted | The owner's reference lab in each cloud (BD9) |
| The provider registry: an outside provider connected, admitted and verified as data | An orchestration engine (BD3) |

### 5.2 The invariants, as constraints

Each is stated in a schema wherever a schema can state it, at one of two boundaries, as the incident plan's 4.2 has it. **Where a record is written:** the record contracts are this program's to declare, so a law is a constraint in the record, enforced when the record is produced and when the unit that produced it reads it back. **Where the workbench reads:** the workbench never validates a record against its contract, since that would make every code, engine or dimension the estate adds a website release (invariant G). What no schema can express is Ring 0 structure, and is named as such.

**Three facts the frame draws itself.** Any outcome, and any read, may carry three members at its top level that are not codes: `verified` and `comparable`, booleans, and `cohort`, one of a closed list. When one is present the frame draws it above the view, as it reads `contractId` today, and no view can restyle it. When one is absent the frame says it is not stated (X8). So the frame can draw them from the outcome a person's own run kept, before any read exists.

| Id | Invariant | From | Carried by |
|---|---|---|---|
| **BC1** | **The estate keeps the promise; the orchestrator keeps its scope.** A bound orchestrator works only inside the scope its admission delegated. What was promised, what is authorized, which service level applies and whether the work fulfilled it stay with the estate | The source, 2 | The delegation's input contract: the capability, the permitted operations and the policy are each `required`, each a reference by identity and digest; `additionalProperties: false`, so nothing is granted by free text. Ring 0 structure, in the estate: an operation happens only when the estate executes it for that flight (BD17), so the scope is enforced where the effect is, and the lineage is the estate's record |
| **BC2** | **A provider's success is not fulfillment.** An engine reporting completion, a restored checkpoint, a retry that succeeded, a native evaluator's score: each is provider evidence. Fulfillment is the estate's verification of the delivered result against the pinned contract. A successful retry does not establish that an effect happened once | The source, 5; invariants A and C | The execution's record: `nativeStatus`, as answered, and `verified` are separate required members, and the count of duplicate effects is its own. Top-level `verified`, drawn by the frame |
| **BC3** | **One thing varies.** A comparison declares its class, the one thing it varies and what it pins, and has at least two variants of what it varies. Results that differ in more than the declared dimension are not drawn as a comparison | The source, 4 and 5 | The comparison's record: `class` an `enum` of three; `varies` an `enum` (the engine, the planning strategy, the whole solution); `variants` with `minItems: 2`; `pins` required. Each variant's results require the profile's revision and the dataset's digest they ran under. That those are equal across variants is no schema's to say: the evaluation computes it (Ring 0, in the estate) and answers top-level `comparable`, which the frame draws |
| **BC4** | **No universal score and no winner.** Dimensions are reported side by side, each figure with its sample size, workload class, revisions and uncertainty | The source, 5; M7 | Where it is written: the evaluation's record is closed, every figure requires its count, and it has no member for an overall score or a rank, so there is none to bind. In the workbench: the frame's own head shows each variant's executions and verified count, drawn by the frame. A view cannot add data the record lacks. What a view's own words say ("winner") no schema can stop: a view is published by a person holding `views`, every card names the view and revision that drew it (V9), and its words are a review check, as prose is under M2 |
| **BC5** | **Native evidence beside, never instead.** An execution keeps the canonical flight identity and the provider's own identifiers side by side, and neither substitutes for the other. An operation in the lineage says whether the estate executed it or the provider reported it. A native evaluator's result names the evaluator, its version and whether it is a preview | The source, 5 and 10; the companions | The execution's record requires both: the flight identity, and the provider's identifiers as an object of strings the provider answered, bounded and uninterpreted. Each lineage entry requires its origin, an `enum` of two |
| **BC6** | **The website orchestrates nothing and holds no cloud credential.** It calls no cloud and loads no cloud SDK. Everything reaches it through the SideFX API, as the person | H1, H2, H3 | `policy/sfx-api`: the operations are a closed set, and none names a cloud origin. `env` gains no setting and the image no package (architecture 7.5) |
| **BC7** | **One approval, one comparison, named exactly.** A comparison is admitted by one explicit approval that names its class, what varies, its variants, its dataset, its workload class and its sample size. The workbench never fans admissions out on its own | W1, W2 | `policy/workbench` `actions`: the comparison's capability `const`, its approval `const` `card`. The post's contract requires each of those members; the bounds on variants and samples reach it as schema constraints through a generated schema, as a declared service's input rule does, never as code applying a number it read |
| **BC8** | **An engine, a cloud's product and a vendor's word are facts.** No source file of the website, no workbench contract `enum` and no frame word names a cloud, an orchestration engine, a product or a pattern. They arrive as identifiers and labels, from declarations and from the term map. A vendor's word carries whose it is, its source and when it was checked | Rule 9; X1; the companions | No workbench contract enumerates a cloud or an engine: each is an identifier by pattern. `content/cloud-terms` v1 requires, for every term, its owner, its source and its checked date. The frame's copy contracts refuse any string that contains a term the map lists as a vendor's, through a pattern the generator derives from the map, as its other lists derive from data. The boundary registry's `party` list is not a workbench contract: a cloud joining the tooling is a registry version, on purpose (5.4) |
| **BC9** | **Training is isolated, and says so.** A lab runs under training identities with least-privilege roles, in a training scope, on synthetic or licensed data, within a budget, isolated from production, and is torn down. Its records carry their cohort. A training record is never counted in a service's measures or a client's dossier | The source, 7; the program ("protect the measurement") | Every record requires its cohort, an `enum` that gains `training` (5.5). An evaluation requires the one cohort it counted, a single value, so a mixed population is not a valid evaluation. A lab's record is `COMPLETED` only with its teardown verified at every scope. Top-level `cohort`, drawn by the frame. The isolation itself is the estate's training scope (U26): until it exists, this invariant cannot hold for a cohort, and none is enrolled (BT13) |
| **BC10** | **A learner's conversations are theirs; an assessment rests on evidence.** The workbench never shows one person another's conversation (W6). An assessor sees a learner's evidence only as the output of the assessor's own run of the assessment capability, which the estate authorizes for that cohort. A client reads a dossier as a delivered document | W6; X7; the source, 7 and 8 | Ring 0 structure, as built: the conversation store's keys come from the session. The assessment is one more capability in the closed action set, and its record requires the evidence it rests on, by identity and digest |
| **BC11** | **Achievement is retained evidence.** A lab is achieved when a run of the learner's kept an outcome that is the one the lab declares it expects, a negative case included. It is derived, never ticked. Work done outside the workbench counts once the estate has verified it. Nothing is called a certification | The source, 7; GD7; M2 | `content/workbench-programs` v2: a unit may declare the outcome it `expects`, a contract and a status, as data the board compares and never names. Ring 0 structure, pure (`programs.js`): achieved when any turn of any of the person's conversations for the unit keeps that outcome, so a later attempt does not undo it. The word "certification" is a review check under M2, as prose is: an issuer's grant would be a new kind of evidence, and the mission's to add |
| **BC12** | **An observed finding, a proposed correction and an admitted improvement stay three things.** | The source, 9; RI14 | The finding's `state` `enum` keeps the three apart; admitted requires its change, whose closure is `const` `PROMISE_CLOSED` (`if`/`then`) |
| **BC13** | **A typed decision is not a correct one.** A selection is checked for eligibility by a deterministic contract, apart from the model, and measured on labeled cases. No eligible option is a valid, selectionless decision | The source, 4 | The decision's record: the eligible set is required and may be empty; a selection requires a non-empty set and its probability (`if`/`then`); the deterministic verdict is a separate required member with its own `enum`. That the selection is one of the eligible set is the deterministic capability's to establish, not a schema's (Ring 0, in the estate) |
| **BC14** | **A client's evidence stays the client's.** An engagement's dossier and identifiers are never committed content and never a public page | M3 | Ring 0 structure and a review check: committed program data holds SideFX's own programs only, and an engagement is not in the workbench at all until it can be kept apart (BD14). The mission's observation-record contract already has no identifying field |

Bounds and logs follow X4 and X9: what a turn keeps of a comparison is bounded by policy, and a log line names identifiers and dispositions, never a fixture's content, a model's output or a provider's payload (`observed/log-record`'s next version).

### 5.3 Facts are variability

1. **Every fact collection is 0..n,** with its empty state as data: no candidate engines qualified, no comparisons, no executions, no findings, no modules started, no eligible option. Today all of them are empty, and every screen says so.
2. **Status and provenance are contracted fields from shared definitions:** an evidence reference, whose read it was and when, the cohort, an operation's origin, a term's owner, source and checked date.
3. **Removing content never removes capability.** A candidate engine that is withdrawn, a retired product, a module with no lab yet: the board, the contracts and the routes stand, and the screen says "not qualified", "retired on", "no lab yet".
4. **Generated lists handle the empty set.** The action ids, the program ids, the term map's owners and the pattern of vendor terms are generated from data and accept, or refuse, nothing when the data is empty.
5. **Non-empty is for composition only.** A comparison must have at least two variants of what it varies, or it compares nothing; a figure must have its count.

### 5.4 What each change takes

A change in the first group must never need code or a contract version.

| Change | Takes |
|---|---|
| A new comparison, execution, finding or assessment | Nothing. It is a fact |
| A new orchestration engine as a candidate | Its registry rows in the estate. One line in `src/content/workbench-services.json` if the Providers tab should show it |
| A new flight class, profile, dataset or workload class | A declaration in the estate, through the governed change |
| A new module or lab, or what a lab expects | A data edit in the program |
| A vendor renames or retires something | One data edit in the term map, with the new source and date, once BT7 exists; until then, in its companion |
| How a dossier looks | Its outcome view, on the Views tab |
| A learner, a cohort | Nothing in this repository, once the grants projection (U3) and the training scope (U26) exist. Until then no cohort is enrolled |
| A learner's own lab | The learner's own files and the estate's kept verdict. Never a commit here |
| *Deliberately harder:* a new cloud for the owner's reference lab | A new boundary gets its contracts (rule 1): its `environment.json` and profile, runbook code, a contract for each answer the runbook reads, and a party in the boundary registry, which is a version of `boundaries` |
| *Deliberately harder:* a new capability the workbench may admit | A `policy/workbench` schema version, and a review |
| *Deliberately harder:* a new evaluation dimension, class of comparison or law of a comparison | A record contract's version in the estate, and a review. No website version: the workbench pins no dimension |
| *Deliberately harder:* a new kind of cohort | A version of the shared cohort definition and of `workbench/view` |

### 5.5 Statements this plan changes

| Stated today | Where | Becomes | By | Carried by |
|---|---|---|---|---|
| "Not in this plan: Google's agent runtime as the owner of SideFX execution"; the Vertex grouping "does not require adopting Google's agent runtime as the owner of SideFX execution" | The program, "Not in this plan"; provider verticals, 7 | Still never the owner. Google's Agent Runtime, like Foundry Agent Service and AgentCore, may host a bound candidate engine inside a delegated scope (BC1) | BD3 | The plan set, edited in the commit that starts BB9 |
| Each provider vertical waits for its trigger; "any service whose only purpose is to exercise a Google Cloud product" is excluded | The program, "Candidates and their triggers" and "Not in this plan" | Unchanged for the governed environment. A lab may run a vertical's own first experiment in an isolated training environment, on the capstone's real request. The realization's decision test for GKE already allows "a deliberate learning investment"; this extends that reason to a lab, and to nothing else: what a lab builds enters the governed environment or a declaration only by that vertical's trigger and the governed change | BD13 | The plan set, edited in the commit that starts BT11 |
| The renderer is "a Java service that speaks MCP, on GKE" | The realization, which says of itself that it is free to change | The same, built on Spring Boot, with Actuator health endpoints, tracing, concurrency limits and JVM diagnostics | BD4 | The realization, edited when the program's unit 3 starts |
| The program has six owner inputs; input 3 names "the repository that holds the provider's source and its delivery" | The program, "Owner inputs" | A seventh: a repository for the labs, separate from the provider's, which alone may deploy to the governed environment | BD10 | The plan set, edited in the commit that starts BA3 |
| The offerings are four kinds, all about the lens: workshops, assessments, coaching, tools; D10 recommends starting with one workshop format and one assessment format | The mission plan, P5.1 and D10 | Unchanged by this plan. It proposes, for D10: the boot camp, and the source's other four engagements. Whether and when they are offered is D10, the owner's | BD12 | The mission plan's decision log, when D10 is decided |
| Operator tooling is the owner's, run from a terminal | architecture.md 3 | Unchanged: the tooling and the reference lab in each cloud are the owner's. A learner's kit is the labs' repository's, and a learner's lab record is the estate's (BT6), never a commit here | BD9 | No contract of this repository |
| A program's parts are "Demonstration {number}", its second tab "After the MVP"; a part's number is at least 1; a demonstration is done "when every unit the workbench starts for it completed", by its newest conversation's latest turn | `src/content/workbench-machinery.json`; `content/workbench-programs` v1; `src/server/workbench/programs.js` | The incident plan's PG1 makes those frame words general. This plan goes one step further: a program may supply its own words for its parts and tabs, and a part its own label ("Module 0"). A unit that declares the outcome it expects is achieved when any kept turn for it holds that outcome, and attempted otherwise; a unit that declares none is as today | BD5, BC11 | `content/workbench-programs` v2; `content/workbench-machinery`'s and `workbench/view`'s next versions (a new unit state, a Portfolio tab). Every v1 program validates unchanged |
| "No action is declared"; the closed map names OV3 and, when declared, the GCP plan's and the incident plan's acts | workbench.md, "A turn's life"; the GCP plan 6.8; the incident plan 7.5 | The map also names the comparison, the assessment and the verification of a lab's evidence, each capability `const`, each added with its declared capability | BD6, BC10, BC11 | `policy/workbench`'s next versions |
| An action's payload is up to 20 scalar values | `workbench/journey` v1, `actionRef` | It may also hold a bounded list of identifiers, for a comparison's variants. Optional, so every stored conversation validates unchanged (X10) | BD6 | `workbench/journey`'s and `workbench/conversation`'s next versions |
| A record's cohort is service or rehearsal | The incident plan, RI15 | Also training | BC9 | The shared cohort definition in the record contracts, and `workbench/view`; whichever plan's records are written second takes the version |
| Who may use a surface is `src/policy/access.json`, "a data edit and a deploy" until the API projects grants (U3) | architecture.md 3; the API plan, U3 | Unchanged, and not adequate for a cohort: a learner's name and principal would be a commit each. A cohort is enrolled only once U3 and U26 exist; until then at most the administrator-assisted handful the GCP plan's L3 already allows | BD8 | U3, U26. No contract of this plan |
| The estate's units' tooling lives under `scripts/gcp-integration/` "until a second cloud needs it" | The incident plan 7.6 | A second cloud needs it. The builder and its contracts stay; each cloud's reference lab gets its own facts, profile and answer contracts beside the GCP ones (7.4) | BD9 | New contract folders, and a version of `boundaries` for each new party, registered with the first Azure revision |

**Kept on purpose:**
- **Nothing public changes in this plan** (BD12). The mission's gates stand: no outreach until Phase 0 is done.
- **No new role** (BD8). `workbench` is a learner's; `views` and `operations` are as they are.
- **Admission.** Only an explicit post admits, once; the client never retries (W1, W2).
- **A finished turn is never rewritten** (W5, X6). A comparison's evaluation is kept once, with its digest. Deleting a conversation removes it from the board, not from the estate: the durable record of an achievement is the estate's retained run.
- **The follower's bounds.** A comparison is followed like any run: within the policy's steps, seconds and events. A larger one is kept truncated and says so, and the run-state read goes on (X4).
- **Programs and projects stay committed data,** and a conversation names its program from the generated list. No client's program enters them (BD14).
- **No runtime dependency, no cloud SDK, no new origin** (H2, architecture 7.5).
- **The deployment** gains no step and no check.

## 6. Design choices

Each follows from the source, a companion, an invariant, the architecture or a plan already made. Two end at something that is the owner's: BD10 at a new owner input, and BD12 at D10, which the mission plan already holds open. Nothing else is left for the owner to decide.

| Id | Choice | Settled by |
|---|---|---|
| BD1 | **The first comparison is OV3 against Microsoft Agent Framework, on the same GCP-backed reporting service.** Google ADK and AWS Strands follow against the same root contract | The source, 9 and 10: it "minimizes simultaneous changes and produces an immediate two-orchestrator reference point" |
| BD2 | **The Microsoft candidate engine is Agent Framework:** a .NET graph workflow exercising Handoff and Concurrent orchestration, in a hosted agent when the exercise needs a managed endpoint. The Foundry portal's declarative workflows are examined or migrated, never built on | The source, 3; the Azure companion: retirement on 2026-12-01, and the designer takes no hosted agent as a node |
| BD3 | **An orchestration engine enters the estate as any provider does:** a listing, a surface, a connection, declared scenarios, a verified scenario, an admission by an approved flight plan. A new binding is added only if the existing one cannot reach it. It is a provider under the estate, never a consumer of it | The program's unit 4; the registry's own purpose, an outside provider "as data" |
| BD4 | **One capstone, the Executive Financial Review,** whose provider is the program's Java renderer, built on Spring Boot | The source, 6. The realization is free to change |
| BD5 | **The boot camp is a declared program on the board.** Its modules are the program's parts, its labs their units, and a learner's progress is derived from their own conversations | GD7; the board already derives states per viewer. The third program needs its own words, so they become data (5.5) |
| BD6 | **A comparison is one declared action,** proposed with its exact payload, approved once, followed and kept like any turn. Its executions are the run's nested work | The GCP plan 6.8; W1 and W2; the follower already turns nested calls into steps |
| BD7 | **An evaluation is an outcome, drawn through its outcome view,** in the conversation that ran it. The frame draws three facts itself | W10; the incident plan's 3.4, for why a view may not draw them |
| BD8 | **No new role, and no page of other people's work.** A learner holds `workbench`. An assessor's assessments are the assessor's own runs | W6; H8. Nothing in the source needs one person to browse another's conversations |
| BD9 | **The owner's reference lab in each cloud is an environment of the kind the GCP one is:** its facts stated once, OpenTofu revisions, a setup runbook and a teardown runbook whose every answer is validated, a budget, a dated record. Teardown is verified at every scope, never assumed. A learner's lab is the same kit, run by the learner | The source, module 0; the Azure companion ("verify teardown at each scope"); architecture.md's operator tooling |
| BD10 | **The labs have a repository of their own:** not this one's image, and not the provider's, which alone may deploy to the governed environment. Naming it is a new owner input, needed when BA3 starts | The image carries only `src`, `public`, `server.js` and `package.json`; the realization's test of invariant D: "Google Cloud refuses a delivery workflow from another repository" |
| BD11 | **Each cloud's own words, and the term map as data.** A companion per cloud, checked and dated; one contracted term map that designs, labs and screens read, and that becomes the one authority | The owner's companions; BC8 |
| BD12 | **What is offered to the public is the mission's to decide.** This plan proposes offerings for D10 and builds no public page | The mission plan: P5.1 is the owner's, and D10 is open |
| BD13 | **Module 2 is the program's units 2 to 6, module 7 the incident plan's first proof, module 6 the verticals' own first experiments.** No module builds a parallel version of work another plan already holds | The source, 6 and 7: the capstone "is already the subject of the GCP integration" |
| BD14 | **An engagement is run by SideFX's own people, and its dossier is delivered to the client as a document.** It is not in the workbench until three things exist that do not: programs and projects kept as stored content (the GCP plan's L2), a conversation able to name a program that is not committed data, and a surface a client's people see by scope and no one else does (U3) | M3; rule 9. A role per client would be a schema version per client, and with no new role a client's project would be every `workbench` holder's to see |
| BD15 | **AWS is Strands on AgentCore, with Step Functions Standard as the deterministic baseline.** Nothing is built on Bedrock Agents Classic. Durable Functions is an optional Azure reference | The source, 1; the Azure companion |
| BD16 | **The first proof's interruption is the incident plan's first incident,** met once by each engine | The source, 10; the incident plan's RD1 |
| BD17 | **A candidate engine's tools are the flight's permitted operations, each asked of the estate.** The estate executes, refuses and records. The reporting provider's credential stays in the estate's vault | BC1: otherwise the scope is a request the engine may ignore and the lineage is its own account. The Azure companion: "application code or the tool executes it", and authentication to the GCP-backed operation is qualified separately. BE2 finds out how |

## 7. What gets built

Proposed, and corrected when a design closes.

### 7.1 The workbench, and the design brief

A design pass produces `designs/boot-camp/` in the family of the existing designs: `index.html` (the review page), `workbench.html` (the prototype, one hash route per screen, sample data, no network), snapshots of the live stylesheets, one stylesheet of new `wb-` components, and the records as data drawn through view declarations. Sample records are JSON objects that name their contract and satisfy the constraints of 5.2, so they can become the contracts' `examples`.

Most of this needs no new page: a comparison lives in a conversation, and a module on the board.

| # | Key | Screen | For | It shows | Item |
|---|---|---|---|---|---|
| 1 | `camp` | The boot camp | Learner | The board: each module, what it has you build, its evidence of achievement, its state as derived | BT2 |
| 2 | `module` | One module | Learner | Its labs, each achieved, attempted or not started; the negative case; what it waits on when its integration is not qualified | BT2 |
| 3 | `lab` | One lab | Learner | What is built, the fixture and the outcome it expects, where its guide is kept, the learner's own attempts | BT2 |
| 4 | `lab-setup` | A cloud lab, set up and torn down | Learner | The verified record of the learner's own lab, in that cloud's words: scopes, identities, budget, teardown at each scope | BT6 |
| 5 | `candidates` | Candidate engines | Everyone | The Providers tab: each engine, its engine and host versions apart, its qualified scenarios, whose read it is. "Not qualified" | BA6 |
| 6 | `candidate` | One candidate engine | Everyone | Its delegated scope: what it may ask for and what it may not; its scenario verdicts; the identifiers it exposes | BA6 |
| 7 | `comparison-new` | Compose a comparison | Learner, evaluator | The flight class, the class of comparison, what varies, the variants, the dataset, the workload class, the sample size | BB4 |
| 8 | `comparison-approve` | Approve it | Learner, evaluator | The approval card: exactly what will run, what is held fixed, as whom, and no estimate the estate did not give | BB4 |
| 9 | `comparison-running` | Under way | Learner, evaluator | Each variant's executions as they are followed; counts as they close; "kept truncated" past the follower's bounds | BB4 |
| 10 | `dossier` | The dossier | Evaluator | The frame's head: each variant's executions and verified count, comparable, the cohort. Then the dimensions by variant, each figure with its count; workload class, revisions, uncertainty | BB4 |
| 11 | `dimension` | One dimension | Evaluator | Its distribution, per stage; the cases behind a figure; what is provider-reported | BB4 |
| 12 | `execution` | One execution | Evaluator | The flight identity beside the provider's identifiers; each operation and who executed it; native status apart from verified | BB4 |
| 13 | `not-comparable` | Not comparable | Evaluator | Two results that differ in more than the declared dimension, and in what | BB4 |
| 14 | `recovery` | Failure and recovery | Evaluator | Retained state, duplicate attempts and actual effects, recovery, time to verified delivery, per engine | BB6 |
| 15 | `planning` | A comparison of planning strategies | Evaluator | Labeled cases; accuracy, calibration, latency and cost for two strategies; the eligibility verdict apart from the selection; a case with no eligible option | BB11 |
| 16 | `portfolio` | A portfolio | Learner | Each achievement with its retained evidence; the capstone's five requirements; that it is not a certification | BT5 |
| 17 | `assessment` | An assessment | Assessor | The output of the assessor's own run: one module's evidence, as the estate let it be read, and the judgment | BT5 |
| 18 | `finding` | A finding | Evaluator | Observed, proposed or admitted; the evaluation case or lab it became | BB7 |
| 19 | `words` | Words | Everyone | One concept, each cloud's word, whose it is, its source and when it was checked; the words that collide (4.7) | BT7 |
| 20 | `states` | Every state, named | Gallery | Not declared, not qualified, not published, not stated, not comparable, unverified, training, none, unavailable | BB4 |
| 21 | `dossier-delivered` | A dossier, delivered | Client | The document a client receives: the evaluation, its counts, what stayed unverified. No client is identified in the sample | BT12 |
| 22 | `offering` | An offering, proposed | Public | What the boot camp would say on the mission's offerings page, each claim with its evidence. A proposal for D10, not a page to build | BT12 |

**Rules a design holds.** A provider's status and the estate's verification are never one mark. No ranking, no medal, no overall score, no "winner". Every figure has its count beside it. A cloud's thing wears its cloud's word, with whose it is. Training is labeled wherever it appears. An approval names exactly what runs. Another person's conversation is never shown. Every list has its empty state. What a screen's frame draws, what a view draws and what is an absence can be told apart.

**Navigation.** The board and its Portfolio tab under the boot camp's project; comparisons in conversations, started from the composer's `+` menu or from a lab; candidate engines on the network page's Providers tab; Words on the network page. The command palette offers the current module, the latest dossier and Words. Phones, the keyboard and pages without scripts behave as the workbench already does.

### 7.2 The workbench's own work

- **Programs, version 2.** A program's words for its parts and tabs; a part's own label; a unit's expected outcome. Achievement is derived in `src/server/workbench/programs.js`, which stays pure: it compares the unit's expected contract and status with the declared outcome each of the person's turns for that unit already keeps. The Portfolio tab is the board, ordered as evidence. The board shows what the workbench still holds; a deleted conversation's run is still the estate's.
- **Two posts.** `comparison` puts a comparison's exact payload, and `assessment` an assessment's, into the person's own conversation as a turn waiting for approval. Neither admits anything. Approval is the existing `action` intent. Each goes through the editor's pipeline: same-origin, content type, body limit, signed token, input contract. A lab's evidence is verified by a run started from its unit, like any unit's.
- **What it reads.** Before any read is published, the outcome the person's own run kept, with its three top-level facts when it carries them. Later, the reads of U27, each joining `policy/sfx-api` as a `const` GET with the person's own bearer. What is not readable says so (X8).
- **The term map.** `src/content/cloud-terms.json`, read by the Words page and by any screen that names a cloud's thing. A source is shown as text unless its link is on the outbound allowlist, as every link is governed.
- **Imports (G1).** `src/app.js` stays the composition root and the only importer of the API client. The board's derivation takes conversations and program data only: no store, no API, no request, as today.

### 7.3 The public site

Nothing in this plan. If D10 takes up the proposal, the offerings are data on the mission's P5.1 page and options of P5.2's engagement form, each held to M2: a capability claimed is a capability with evidence; a comparison is published only with its counts and what stayed unverified; nothing names a client without permission (M3); nothing says "certification".

### 7.4 The cloud labs and their tooling

**The owner's reference lab,** one per cloud, is where a candidate engine is built and qualified. It follows the GCP environment's method (BD9):

| Piece | What | Where |
|---|---|---|
| The lab's facts | Stated once: the scopes, the region, the state location, the identities' references, the budget | An `environment.json` per cloud, under `infra/` |
| Its profile | OpenTofu revisions, at a digest the owner approved. Planned and applied through the estate's infrastructure capabilities where those exist for the cloud | `infra/<cloud>/revision-*` |
| Setup and teardown | Runbooks that validate every answer of the cloud's command line before reading it, and write a dated record: complete only with teardown verified at each scope | `scripts/`, with validators generated beside the tool |
| Its credentials | Kept in the estate's vault, by reference; a record holds the reference and a receipt, never the secret | As the GCP infrastructure key is today |
| Its contracts | Every configuration, every answer, every record | `contracts/`, with a party per cloud in the boundary registry |

The Azure reference lab is isolated from the website's production: its own subscription, or at the least its own resource group and identities, with no role on the production resources.

**A learner's lab** is the learner's own, from the same kit in the labs' repository, under training identities. Its facts are the learner's files; its record is verified and kept by the estate (BT6). Nothing of a learner's is committed here. The governed development environment is the owner's and is nobody's lab.

### 7.5 The estate's units

Each is authored, reviewed, approved by the owner at an exact digest, flown and closed through the existing chain, with this repository's builder. Its contracts are kept as declared in `contracts/external/sfx-estate/`. A unit closes only after it has read its record back and validated it against the contract as flown; that check is where this repository enforces the record contracts (`tool-validator`), as the incident plan's 7.6 has it. Each record carries, at its top level, whichever of `verified`, `comparable` and `cohort` apply to it.

### 7.6 The labs

Each lab, in the labs' repository: what is built; the guide; the fixtures; the outcome it expects; at least one negative case; troubleshooting; the assessment criteria. A lab is written from an integration that was actually qualified and from failures that actually happened (the source, 9). Its fixtures are the dataset's, by digest. A recorded demonstration is a video, published or not as the mission's own rules decide.

## 8. Contracts

Every boundary this plan opens, in the form of architecture.md's catalog (7.2). Versions are the next after whatever lands before; `compat.mjs` gates each.

| Boundary | Contracts | What the schema pins | Enforced by |
|---|---|---|---|
| **Inputs** ||||
| Workbench input | `workbench/input/comparison` v1, `workbench/input/assessment` v1 | Closed; `intent` `const`; the action from the generated action ids. A comparison: its class, what varies, at least two variants, the dataset, the workload class and the sample size, within bounds from a generated schema (BC7). An assessment: the evidence it rests on, by identity | runtime-validator, observed |
| Query parameters | `query/workbench`, next version | The new redirect notices and the board's `tab` values | runtime-validator, observed |
| **Policy** ||||
| Workbench policy | `policy/workbench`, next versions | The comparison's, the assessment's and the lab verification's capabilities, each `const`, approval `const` `card`; the bounds on variants and samples, each with a range, set so that a comparison's executions fit the follower's steps | runtime-data, manifest-source, editor-bundle |
| SideFX API policy | `policy/sfx-api`, next version | Each read of U27 a `const` GET with its own response bound; `admitRun` unchanged; no cloud origin (BC6) | runtime-data, manifest-source, editor-bundle |
| **Outputs we produce** ||||
| Rendered pages | `page-context`, `workbench/view`, next versions | The three facts the frame draws as optional members of their own, with "not stated" as a state; a unit's achieved and attempted states; the Portfolio tab. No dimension, engine or cloud is named (BC8) | manifest-source, observed (full crawl) |
| Logs | `observed/log-record`, next version | Refuses a fixture's content, a model's output and a provider's payload | observed |
| Classes and client hooks | `contracts/ui/workbench-hooks.json` (data), `observed/rendered-classes` | The script uses exactly the declared hooks; every class the new views render is styled or a declared hook | manifest-source, editor-bundle, observed |
| **Storage** ||||
| Conversations | `workbench/conversation`, `workbench/journey`, next versions | An action's payload may hold a bounded list of identifiers. A kept record is an object that names its contract, bounded, with no reference to that contract's schema; every earlier document validates unchanged (X10) | runtime-validator, observed |
| **External services** ||||
| SideFX API (comparisons) | `external/sfx-api/*` for each read of U27, when published | Strict on what the frame reads: identities, counts, times and the three top-level facts. Tolerant of the rest: a record inside an answer goes to its view as answered and is never validated against its own contract here (invariant G). A violating answer is unavailable (H4) | runtime-validator, observed |
| SideFX API (acts) | `external/sfx-api/action-comparison`, `action-assessment`, `action-lab-evidence` v1 | The admission bodies, mirrored from the declared input contracts and checked before they leave | runtime-validator, observed |
| **Content and design** ||||
| Programs | `content/workbench-programs` v2 | A program's own words; a part's label; a unit's expected outcome. v1 programs validate unchanged | runtime-data, editor-bundle |
| The workbench's copy | `content/workbench-machinery` and `content/workbench`, next versions | The new unit states and tab; the notices, which must list exactly the codes of `query/workbench`. Each refuses a vendor's term, by the generated pattern (BC8) | runtime-data, editor-bundle |
| The term map | `content/cloud-terms` v1; generated: its owners, and the pattern of its vendor terms | Every term's owner, its kind (a product, a resource, a field, a practice), the concept it maps to, how to read the mapping, its source and its checked date, all required | runtime-data, editor-bundle; the generated files by `generate --check` |
| **Operator tooling** (the owner's, outside the image) ||||
| Estate build (to the estate) | `external/sfx-estate/*`: the comparison profile, the delegated scope, the execution, the evaluation, the typed decision, the finding, the assessment, a lab's verified evidence; the shared cohort definition | The laws of a comparison, as 5.2 states them, in the records as declared and flown. Every input validated before it is sent; every record a unit produced read back and validated before the unit closes | tool-validator |
| A reference lab (to a cloud) | Per cloud: its environment's facts, its setup and teardown configurations and records, each answer its runbooks read | An answer is validated before any member of it is read. A record holds no key material, token or billing identifier. Teardown is a required, verified step (BC9) | tool-validator, manifest-source (directory sources), editor-bundle |
| A lab's credential (to the estate's vault) | Per cloud: the request, the receipt, the record | A reference a plan can use; a violation never shows its secret; an answer that violates the receipt contract is no receipt | tool-validator, manifest-source |
| Records | A contract for each kind of dated record: a reference lab's setup and teardown, a first-evidence record, the first proof's record | Identities, digests and verdicts only. Each pattern is a manifest directory source, registered before its first record is committed | tool-validator, manifest-source |
| **The contract system itself** ||||
| Manifest, registry | `manifest`; `boundaries`, a version for each new party | The new boundaries; one party per cloud lab | suite, manifest-source, editor-bundle |

**Examples are part of the contract.** A design's sample records become the record contracts' `examples`; the crawl's fixtures and the fake API's answers come from them through `exampleOf`. A view's preview uses retained outcomes only (V8).

## 9. Streams and items

The source's three streams run together. Statuses: Not started, In progress, Done, Blocked (by what is named). W is the website's work, E an estate unit, C a cloud lab, L a lab in the labs' repository. A status changes in the same commit as its work, with the evidence.

### 9.1 BE: first evidence

Nothing is built on a fact one of these could change.

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| BE1 | The whole catalogue read, and 3.7 resolved | Each row of 3.7 says reuse, revise or new, with the entry's digest; kept as a dated record | The owner's session; shared with the incident plan's FE1 | Not started |
| BE2 | Both directions of BD17: how the estate calls a hosted agent (which protocol its endpoint exposes, whether the estate's MCP binding reaches it, which identity the call presents), and how the agent asks the estate for a permitted operation of one flight | 3.7's first and third rows are settled; U28 is answered | An Azure reference lab (BA2); sfx-api | Not started |
| BE3 | What OV3's System One selection and `verify-objective-fulfillment`'s typed inference are today: the model, the provider, the decision's shape | The planning comparison varies a named, real thing | The owner's session | Not started |
| BE4 | What a flight plan and a workflow declaration can carry of the comparison profile | 3.6 corrected | The owner's session | Not started |
| BE5 | Vendor facts checked again on the day: retirement dates, feature readiness, regions and quotas for the features a lab selects | Each companion's checked date moved, with what changed | Before BA2, BB9, BB10 and each cohort | Not started |
| BE6 | The dataset's rights: synthetic or licensed, and what the program's approved source set permits for training | A statement in the dataset's declaration | The program's owner input 2 | Not started |
| BE7 | Which model deployment each engine can be pinned to, so "the same model configuration where supported" is a fact per pair of variants | The profile names what is pinned and what cannot be | BA3 | Not started |
| BE8 | Where a cost observation comes from on each cloud, how late it arrives, and what is attributable to one fulfilled request | The evaluation's cost figure says its source and its delay | BA2 | Not started |

### 9.2 BA: integration and execution (stream A)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| BA1 (E, C) | The GCP reporting path: the program's Demonstration 1, units 2 to 7. The program's, not this plan's | The program's exit evidence for delivery | The program | Not started |
| BA2 (C) | The Azure reference lab, isolated from the website's production: its facts, its profile, setup and teardown runbooks with their contracts, a budget, a Foundry project, its party in the boundary registry | A dated record, complete with teardown verified at each scope | The owner's subscription and role grants; BE5 | Not started |
| BA3 (L) | The Microsoft candidate engine: an Agent Framework workflow for the review's orchestration task, exercising Handoff and Concurrent orchestration, whose only tools are the flight's permitted operations, asked of the estate | It delivers a review in the reference lab; its framework and hosted agent versions are recorded apart | BA1, BA2, BE2; the labs' repository (BD10) | Not started |
| BA4 (E) | The candidate engine enters the registry: a listing, a surface, a connection, declared scenarios, a verified scenario, an admission by an approved flight plan | `verify-provider-scenario` answers `PASS`; the admission's plan is `PROMISE_CLOSED` | BA3, BE1 | Not started |
| BA5 (E) | The delegation and its contracts: the scope in, an attributable result out, each permitted operation executed and recorded by the estate | One real delegation returns a result the estate verifies; an operation outside the scope is refused and recorded; the execution's record carries both identities | BA4, BE4, U28 | Not started |
| BA6 (W) | Candidate engines on the Providers tab | Screens 5 and 6 on a real inspection | BA4 | Not started |

### 9.3 BB: evaluation and reliability (stream B)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| BB1 (E) | The dataset and the comparison profile: fixtures with expected results, the expected specialist for each labeled task, workload classes, the three classes of comparison | Declared; a fixture's digest is what a lab and a comparison both name | BE4, BE6 | Not started |
| BB2 (E) | The comparison capability and the execution record | A controlled comparison of OV3 and the Microsoft candidate engine closes with every execution recorded | BA5, BB1 | Not started |
| BB3 (E) | The evaluation capability: the dimensions with what produces each (3.5), counts, uncertainty, `comparable` computed. It needs no second engine | A dossier for one comparison; a second comparison with a different dataset is answered not comparable | BB1; the program's unit 9 for service levels | Not started |
| BB4 (W) | Comparisons in the workbench: the post, the approval, the followed run, the dossier through its view with the frame's head, an execution, not comparable, the states | Screens 7 to 13 and 20, on what the person's own runs kept | A design; the GCP plan's A1; BB2's and BB3's contracts | Not started |
| BB5 (E, L) | Trace context carried from the orchestrator to the provider; native identifiers retained beside the flight identity | One request followed from the person's screen through the candidate engine to the provider attempt | BA5 | Not started |
| BB6 (E, W) | The first controlled interruption, met once by each engine: the failure and recovery comparison | Screen 14's record: retained state, duplicates, recovery and time to verified delivery, per engine | The incident plan's first proof; BB2 | Not started |
| BB7 (E, W) | One governed improvement from a finding | Screen 18: the finding is admitted, its change `PROMISE_CLOSED`, and the next comparison runs with it | BB3; the GCP plan's A4 | Not started |
| BB8 | The first proof's dated record | The source's completion evidence, item by item, with what stayed unverified | BB2 to BB7, BT4 | Not started |
| BB9 (C, L, E) | The Google candidate engine: an ADK workflow on Agent Runtime, qualified against the same root contract | A three-engine comparison closes | BB8; BT8 for Google's words | Not started |
| BB10 (C, L, E) | The AWS candidate engine: Strands on AgentCore, and Step Functions Standard as the deterministic baseline | A four-engine comparison closes; the baseline's execution history is retained | BB9; the AWS reference lab; BT8 | Not started |
| BB11 (E, W) | The comparison of planning strategies: two strategies on labeled cases, with the engine held fixed. OV3 alone is enough | Screen 15: accuracy, calibration, latency and cost, each with its count; the eligibility verdict reported apart | BE3, BB1, BB3 | Not started |
| BB12 (E) | The cloud-native solution comparison | A comparison of that class closes, saying what it cannot claim and which operations are provider-reported | BB9, BB10 | Not started |

### 9.4 BT: training and enablement (stream C)

| ID | Item | Done when | Depends on | Status |
|---|---|---|---|---|
| BT1 (W) | Programs, version 2, and the board's derivation of achievement | A unit with an expected outcome shows achieved only on that outcome, and stays achieved after a later attempt; every v1 program renders as before | A design; the incident plan's PG1 | Not started |
| BT2 (W) | The boot camp as a declared program: nine parts, their labs, what each expects, what each waits on | Screens 1 to 3: every module says what it waits on, which today is everything | BT1 | Not started |
| BT3 (L) | The lab kit and module 0's lab, for each cloud as it joins: the profile, the setup and teardown, written from the reference lab's | A person who did not build it sets a lab up and tears it down from the kit alone | BA2 | Not started |
| BT4 (L) | The first repeatable exercise, written from BB2's comparison: its guide, fixtures, expected outcome, a negative case, troubleshooting, assessment criteria | A person who did not build it completes it from the lab alone | BB2 | Not started |
| BT5 (E, W) | The assessment and the portfolio | Screens 16 and 17: an assessment is a record resting on named evidence, and is the assessor's own run | BT1; the GCP plan's A1; U26 | Not started |
| BT6 (E, W) | A lab's evidence, verified: the estate checks what a learner did outside the workbench (a lab set up and torn down, a provider deployed) and keeps the verdict | Screen 4: a unit whose work happened in a cloud is achieved by a kept verdict | BT3; U26 | Not started |
| BT7 (W) | The term map as data, the generated pattern of vendor terms, and the Words page | Screen 19; a term's rename is one data edit; the frame's copy cannot hold a vendor's term | A design | Not started |
| BT8 | The missing companions (4.8): Google's agent orchestration, AWS, TypeSafe and Spring, and the smaller gaps, each checked against its owner's documentation and dated | 4.2 has no "source only" cell | Before BB9 and BB10 | Not started |
| BT9 | Vendor terms checked again before a cohort starts | BE5, repeated | Each cohort | Not started |
| BT10 (C, L) | Module 2's alternative hosting exercise: the Spring Boot provider on Azure Container Apps or AKS | A deployment receipt and traces from the Azure lab; the first proof still uses GKE | BA2; the program's unit 3 | Not started |
| BT11 (C, L) | Module 6's lab: the verticals' own first experiments, in training, on a history of statements | Reconciliation, data-integrity and load results a learner can reproduce | BB1; the plan set's edit (5.5) | Not started |
| BT12 | A proposal for D10: the boot camp and the source's other four engagements as offerings, and a dossier as a client would receive it | Screens 21 and 22, as a design; the owner's decision recorded in the mission plan | A design; the mission's D10 | Not started |
| BT13 | A cohort enrolled | Learners hold `workbench` with no commit per learner, and run in a training scope | U3; U26 | Not started |
| BT14 (L) | Modules 1 to 8 as labs, each when its integration is qualified | Each lab has all of 7.6's parts | Its row in 3.8 | Not started |

### 9.5 Order

A design can start now. BE1, BE3 and BE4 need only a session, and BE5 only the day. Stream A's first item is the program's own Demonstration 1; nothing in this plan shortens it. The first proof is BA2 to BA5, then BB1 to BB8 with BT4. BB11 can run as soon as BB3 exists, before any second engine. Google and AWS join after the first proof, never before. A website item may be built ahead of its estate unit once that unit's contract is written here, since these record contracts are this program's to declare.

## 10. Checks

The testing policy holds: contracts are the authority, and a new check needs the owner's approval before it is written.

**The contract suite** covers the new boundaries through the existing crawls: every page context, post, redirect's query, stored conversation, API answer and log line against its contract; every view in every state its contract allows; the term map and the programs as data files. The crawls' existing assertions extend as they do for each plan: W1 and W2 (neither post admits, and one approval admits one comparison), W6 (another person's conversation, comparison and portfolio answer 404), X2 (no page view, poll or read admits), X4 (every bound holds on what was kept).

**Guard extensions, each pending the owner's approval** (registered in [testing.md](testing.md) before it is written):

| Guard | Extension |
|---|---|
| G3 | The comparison and assessment posts refuse a cross-origin post, a cross-site Referer, a post with neither Origin nor Referer, a tokenless post, a forged token and a token rendered for another viewer; nothing is stored, no run is admitted, nothing reaches the API |
| G7 | A fixture's content, a model's output and a provider's payload never reach a log or a URL |
| G11 | The bearer reaches the reads of U27 only in `Authorization` |
| G12 | With the API unreachable, slow or answering contract violations: every registered page returns 200, the board renders from the store, and a kept dossier renders as kept |

**A tool self-test, also pending the owner's approval:** each cloud lab's tooling gets a self-test of the kind the GCP capability builder has, run only when that tooling changes. It is a new check, and is registered in testing.md before it is written.

No new guard is proposed, and no test restates a rule.

## 11. Upstream requests

Numbered after the incident plan's. U23 to U25 were taken by its design on the branch `incident-design`, and U29 onward by the Capability Composer's plan, so these are U26 to U28. The website never works around them (H1).

| ID | Request | Of | For |
|---|---|---|---|
| U26 | A training scope in the estate: learners' principals, records kept apart from the governed ones and carrying their cohort, a vault scope for a lab's credentials, admission limits per cohort, and an assessor's authority over one cohort's evidence | sfx-api, the estate | BC9, BC10; BT5, BT6, BT13 |
| U27 | Published reads, under the caller's session, of a comparison, its executions and its evaluation, each answer carrying the three top-level facts the frame draws | sfx-api | BC2, BC3; screens 9 to 15 |
| U28 | The two directions of a delegation: the estate calling a hosted agent's endpoint, with the identity it presents to the other cloud; and a tool surface, scoped to one flight, through which the engine asks the estate for a permitted operation | sfx-api | BD3, BD17; BE2, BA4, BA5 |

Already asked, and needed here too: U3 (the grants projection, for enrolling a cohort and for a client's scope), U10, U11, U17, the GCP plan's P0.2(j) and A1 (the declared actions) and L2 (programs managed in the app), the incident plan's U19 to U22, and U25 of its design branch (a read that lists the caller's runs, for a portfolio that outlives a deleted conversation).

## 12. Keeping this plan current

- Update an item's status in the same commit as its work, with the evidence: a commit, a run identifier, a record.
- Record each decision in section 13 with its date and source, and change the rows it affects.
- When first evidence corrects a row of 3.5, 3.6, 3.7 or 4, correct it in place, with the date. When a companion is checked again, move its date here too.
- When a design closes, give 7.1 its "built" and "still missing" columns and keep them truthful.
- Register every new check in [testing.md](testing.md) before it is written.
- Push to `main` only when the owner says so; every push deploys.
- **What is the owner's, and when:** the guard extensions and the tool self-tests of section 10; each cloud lab's subscription or account, its role grants and its spend, and each revision's saved-plan digest (BA2 and after); the labs' repository (BA3); the program's owner input 2 (BB1); the mission's D10 (BT12); a session for BE1, BE3 and BE4. None holds up a design.

## 13. Decision log

| Date | Entry |
|---|---|
| 2026-11-12 | **Draft 1**, from the owner's direction "SideFX Multi-Cloud Agentic Engineering Boot Camp" and the request for a durable plan with the terminology mapped. The source's ideas are placed on the program, the incident plan, the workbench and the mission (2.1); the estate's needs are resolved against the catalogue baseline as a first pass (3.7); the two companions are mapped onto each other and onto SideFX's words, with the words that collide and the gaps the companions leave (section 4). Section 5 holds the plan to the target architecture model from the start. |
| 2026-11-12 | **Draft 2: corrected after an independent audit** against the README rules, architecture.md, the plans it extends, the contracts and code, the source and both companions. In order of weight. (1) The delegation had no mechanism: a candidate engine's tools are now the flight's permitted operations, each executed, refused and recorded by the estate, so the scope is enforced where the effect is and the reporting provider's credential stays in the vault (BD17, 3.1, U28 in both directions). (2) A view, which is data, could still have dropped a count or named a winner: the frame now draws its own head, the three facts are top-level members any outcome may carry, so they are drawable before any read exists, and what a view's words say is named a review check. The workbench pins no dimension (BC4, 5.2, 5.4). (3) An engagement cannot be in the workbench yet: a conversation names its program from committed data, and without a role per client a client's project would be every user's. It is run by SideFX's people and delivered as a document until programs are stored content and a surface can be seen by scope (BD14). (4) "No Azure environment" was false: production runs there, and a lab is isolated from it (2.2, BA2). (5) The mission's offerings are the owner's and D10 is open: this plan proposes and builds nothing public (BD12). (6) The labs get a repository of their own, since the provider's alone may deploy (BD10, a seventh owner input). (7) Achievement no longer depends on the newest attempt, and work done outside the workbench needs the estate's kept verdict (BC11, BT6). (8) Rule 3: a cross-field rule and whose run a run is are named Ring 0, not `x-refersTo`; the "certification" word is a review check, since no evidence kind names an issuer. (9) Rule 9: a new cloud is deliberately harder, with a registry version; a learner's lab is never a commit here; a comparison of planning strategies has a class and needs no second engine; no eligible option is representable. (10) Every dimension has a producer, and what a candidate engine reports of itself is labeled provider-reported (3.5). (11) Unlisted versions and an unmarked new check are listed (5.5, section 8, section 10). (12) Words: "handoff" is the source's agent-to-agent word again and the estate's passing of work is a delegation; "experiment" is the program's and this plan's is a comparison; "candidate" is always a candidate engine; the map regained the companions' caveats and rows it had dropped, and marks its own readings (section 4). Clean in the audit: the website calls no cloud and holds no credential, no admission without an approval post, nothing public, import direction, every quotation of the catalogue and the program, the counts. |
