# Retirement and private wealth integration workshop implementation strategy

**Version:** 1. **Date:** 2026-11-16. **Owner:** Sidney Jones. **Status:** researched implementation proposal; course delivery and qualification are future work.

Build a practical engineering workshop around one fictional financial-services organization. Learners turn business workflows into integration requirements, mappings, technical designs and executable integration tests, then hand those artifacts to another engineering team. Start with synthetic data and inexpensive simulations. Introduce real cloud infrastructure and vendor environments only when a learning objective requires them.

Deliver one complete class and one small integration at a time. Use OV3 and the estate to author, execute, assess and progressively reuse the resulting capabilities under the existing flight foundation. The website presents lessons, authorized actions and verified evidence through generic primitives. Course identities, financial rules, vendor behavior and assessment logic remain estate declarations and provider behavior.

This strategy defines the first curriculum, its implementation order, acceptance evidence and cost model. It does not authorize purchases, provision resources, publish an offering or certify a production financial integration.

## 1. Learning outcomes and initial scope

The intended audience is engineers and technical analysts with basic SQL, HTTP and JSON experience. Supply a short primer for learners who need it. Plan the complete core as nine classes of approximately two to three facilitated hours each, with independent exercises; validate that pacing in the pilot. Class length and cohort size are planning assumptions, not product limits.

By the end, a learner should be able to:

1. Discover the existing workflow, systems of record, owners, dependencies and exceptions before selecting technology.
2. Write measurable functional and nonfunctional integration requirements.
3. Produce field mappings that handle identity, money, time, missing values, effective dates and reconciliation.
4. Choose between synchronous APIs, asynchronous processing, SFTP batches and third-party financial services, explaining the tradeoffs.
5. Deliver an implementable technical design with interface contracts, authorization, failure behavior and operations ownership.
6. Prepare and execute system integration testing, organize business acceptance testing, and retain traceable evidence.
7. Hand the design and test package to an engineer who can implement or operate it without guessing unstated rules.

The first release needs a teachable discovery class, reusable artifact templates and a narrow simulated retirement contribution flow. A full learning-management system, three cloud deployments, all vendor connectors, production money movement and a certification program are outside that release.

Measure usefulness through work: independent completion, mapping defects found, unexplained reconciliation differences, handoff questions, instructor interventions, learner effort and measured delivery cost. Attendance and a successful HTTP response are not evidence of engineering competence.

## 2. Research findings and vendor access strategy

The following official sources were checked on 2026-11-16. They establish integration patterns; they do not establish that this organization owns a tenant, connector license or training entitlement. Confirm the specific product, edition, version and authorized environment before a vendor-connected class.

| System | Relevant finding | Initial workshop treatment |
|---|---|---|
| CRM | Salesforce Bulk API 2.0 supports asynchronous ingestion and querying, including CSV-based jobs; Developer Edition is one supported edition. [Salesforce documentation](https://developer.salesforce.com/docs/platform/api-asynch/guide/bulk-api-2-0.html) | Use a neutral CRM simulator for households, contacts, advisors and service cases. A Salesforce exercise can later demonstrate actual job processing in an authorized development org. CRM does not own custody positions. |
| Oracle | Fusion Cloud Financials supports file-based imports from external systems and exposes REST resources. FBDI is a specific import process, not a synonym for an SFTP delivery. [FBDI guide](https://docs.oracle.com/en/cloud/saas/financials/26b/oefbf/financials-file-based-data-imports.html), [API guide](https://docs.oracle.com/en/cloud/saas/financials/26b/api.html) | Choose Fusion Financials as the teaching assumption; an E-Business Suite environment would need a different pack. Simulate journal import and its job/error outcomes first. File arrival, import acceptance and ledger posting are separate facts. |
| Workday | Public integration documentation distinguishes SOAP web services, REST and Reports as a Service, with EIB, connectors and Studio supporting different needs. [Workday integration guide](https://doc.workday.com/workday-education/en-us/course-manuals/security-for-administrators/integrations.html?toc=12) | Teach an HR/payroll export and effective-dated worker mapping. Preserve an XML/SOAP example; do not teach every Workday integration as REST. Actual tenant configuration is an advanced lab. |
| Iconixx | Its compensation product describes automatic CRM/HRIS transfers and connections involving Oracle and Workday. Public product material does not specify the interface contract for this class. [Iconixx Sales Compensation](https://iconixx.com/solutions/sales-compensation-management/) | Simulate advisor compensation events, adjustments, approvals and payout export. Obtain the authorized interface specification before claiming an Iconixx-compatible connector. |
| BlackLine | It offers an Open API platform; its developer terms require a hosted-service subscription. Its own training compares API and SFTP approaches. [Developer portal](https://developer.blackline.com/), [access terms](https://www.blackline.com/legal/api-terms-of-service/), [training outline](https://www.blackline.com/assets/blacklineu/abstract-spap-bscs.pdf) | Simulate reconciliation inputs, matching results and unresolved exceptions. Do not make a paid BlackLine tenant a prerequisite for the core course. |
| Retirement platform | The user has not named a recordkeeper or retirement product. Its eligibility, contribution and acknowledgment contracts therefore remain scenario choices. | Use a clearly fictional recordkeeper with a small published training contract. Keep employer plan contributions separate from private-wealth account activity. |
| Private wealth platform and Charles Schwab | Schwab Advisor Services documents custody-related APIs and daily data files. Availability varies by provider and workflow. [Schwab integration overview](https://advisorservices.schwab.com/managing-your-business/tech-integration/api-integration) | Use simulated account, position, transaction and cash feeds. Later verify the specific Advisor Services relationship and supported features. A retail trading API or an aggregator connection is not evidence of institutional custody integration. |
| Banking and aggregation | Plaid provides a free synthetic Sandbox, but it does not reproduce the full complexity of production institutions; some data and event behavior differs. [Plaid Sandbox](https://plaid.com/docs/sandbox/) | Offer Sandbox as an optional authentic API exercise. Keep aggregation/consent, payment initiation, settlement and reconciliation as distinct capabilities. Simulate money movement throughout the core course. |
| MuleSoft | API-led connectivity can use System, Process and Experience APIs without requiring every layer for every integration. Its SFTP connector supports polling and post-processing choices. [API patterns](https://blogs.mulesoft.com/api-integration/patterns/patterns-to-debunk-api-led-connectivity-myths/), [SFTP documentation](https://docs.mulesoft.com/sftp-connector/latest/sftp-on-new-file) | Teach the architecture and a mapping first; add an actual Mule/DataWeave implementation when a suitable environment is available. A generic HTTP simulator demonstrates the pattern, not MuleSoft execution or proficiency. |

Every lab declares its fidelity: **educational simulation**, **vendor sandbox**, or **authorized integration environment**. Record what is implemented and what is omitted. A real SFTP protocol exchange with synthetic records can coexist with a simulated retirement processor; label those boundaries separately.

## 3. One fictional firm with distinct business workflows

Use a fictional organization, Harbor Retirement and Wealth, to give learners a continuous story. The organization name, population and business rules are curriculum data. All people, accounts, employers and balances are synthetic. Avoid production extracts, real customer identifiers and vendor payloads whose redistribution is restricted.

Teach three connected workflows without pretending they share one financial lifecycle:

| Workflow | Proposed path | Business question and reconciliation |
|---|---|---|
| Employer retirement contributions | HR/payroll export → integration → retirement recordkeeper; remittance confirmation → accounting → reconciliation | Were the intended participants credited once, and do accepted contributions, cash remittance and accounting entries agree? |
| Private wealth servicing | CRM household/advisor relationships → account onboarding/status; custodian position/transaction feeds → wealth reporting; bank aggregation → permitted cash view | Are identities linked correctly, are balances current for the stated as-of time, and can every exception be traced to its source? |
| Compensation and financial close | Eligible business events → Iconixx-like calculation/adjustment → approved payable or payroll export → Oracle-like ledger → BlackLine-like reconciliation | Can a payout, reversal and accounting balance be explained from the original business event and the applicable rule revision? |

Assign authority at field level. In the scenario, HR owns worker identity and employment dates; the recordkeeper owns participant posting status; the custodian owns positions and custody transactions; the bank owns cash settlement evidence; CRM owns servicing relationships; the ledger owns booked entries. Learners must identify conflicts instead of resolving them by whichever source arrived last.

Keep participant, employee, household, account and advisor identifiers distinct. Use an explicit crosswalk with provenance. A person's retirement participation does not imply a private-wealth account, and a CRM household is not a legal account owner.

Financial eligibility, contribution limits, fees and compensation rules are explicitly fictional, effective-dated teaching policies. A future jurisdiction-specific module requires subject-matter review and dated authoritative sources. The workshop teaches engineering controls, not financial advice or a claim of regulatory compliance.

## 4. Curriculum and learner deliverables

Each class begins with an imperfect business brief and ends with a reviewable artifact or executed result. Give learners raw samples, stakeholder statements and conflicting assumptions so they have to discover the integration, rather than copy a finished solution.

| Class | Hands-on work | Deliverable and acceptance |
|---|---|---|
| Preparation | Read a small API, CSV and XML example; run a supplied local setup/reset; learn the domain glossary. | A repeatable environment and a short explanation of transport receipt versus business completion. No cloud account required. |
| 1. Workflow discovery | Interview fictional payroll, operations, advisory and finance stakeholders; map normal and exception paths. | As-is swimlane, system inventory, owner matrix and questions log. Every interface has a producer, consumer, trigger and business owner. |
| 2. Requirements and integration choices | Turn the brief into measurable requirements; compare MuleSoft APIs, SFTP and a third-party banking option. | Integration requirements document and architecture decision record. Latency, volume, cutoff, security, recovery, cost and support obligations are explicit. |
| 3. Mapping and contracts | Profile inconsistent records; map identities, decimals, dates and codes; define acknowledgments and error records. | Mapping workbook and versioned interface contracts, with valid/invalid examples and requirement links. No silent defaulting of unknown identities or money. |
| 4. APIs and MuleSoft patterns | Implement a small account/status or contribution API flow; map a payload; examine authentication, pagination and duplicate submissions. | Runnable API exercise and sequence design. When available, implement the same mapping in Mule/DataWeave and retain its real execution evidence. |
| 5. SFTP and batch processing | Transfer a file using keys; handle partial upload, naming, manifest totals, duplicate delivery and acknowledgments. | Batch design and executed transfer evidence. File delivery never marks records posted. A second delivery creates no duplicate financial effect. |
| 6. Retirement integration | Carry a payroll contribution batch through recordkeeper simulation, acknowledgment and accounting/reconciliation. | End-to-end trace and exception report. Accepted, rejected and duplicate records are accounted for, and cash differences remain visible. |
| 7. Private wealth and banking | Connect CRM relationships to simulated custody positions, cash and transactions; optionally exercise Plaid Sandbox. | Wealth integration design with as-of timestamps, consent assumptions, reconciliation and stale/missing feed handling. Aggregation is not represented as settlement. |
| 8. Compensation and close | Process a synthetic compensation event, correction and payout export; import ledger data and reconcile. | Iconixx/Oracle/BlackLine scenario package with audit lineage. Adjustments preserve the original event and do not silently rewrite approved results. |
| 9. Integration testing and handoff | Execute system integration tests, triage defects, organize business acceptance and present an engineering handoff. | Traceability matrix, test results, defect register, acceptance record and runbook. Another engineer follows the design without instructor interpretation. |

Cloud deployment and a second-cloud comparison are electives after the local exercise works. They hold the scenario and expected results fixed while changing identity, hosting, storage and observability. They do not introduce new business rules merely to demonstrate a service.

For the first pilot, fully author Classes 1–3 and a narrow version of the Class 6 contribution exercise. Publish the remaining class outlines with truthful availability. Build each full class from the prior class's artifacts and actual learner feedback.

### The engineering handoff package

Use the same small set of artifacts throughout the curriculum:

| Artifact | Required contents |
|---|---|
| Workflow and system inventory | Current/target process, actors, handoffs, exceptions, systems of record, interface owners, source evidence and unresolved questions. |
| Integration requirements | Requirement identity, business purpose, trigger, direction, frequency, volume, latency, cutoffs/timezone, classification, authorization, retention, availability, reconciliation and measurable acceptance. |
| Mapping workbook | Source/target fields and types, authority, key/crosswalk, transformation, null/default policy, units/currency, scale/rounding, effective dates, code lists, validation/error treatment and examples. |
| Technical design | Context and sequence diagrams, interface/version, payloads, transformations, authorization, idempotency, transaction boundaries, async states, failure routing, observability, deployment and rollback/correction responsibilities. |
| Test package | Requirements-to-cases matrix, environment and dataset revision, setup, inputs, steps, expected business outputs, evidence locations, actual results, defects, retest and exit criteria. |
| Operations and handoff | Runbook, owner contacts by role, monitoring, reconciliation process, support boundaries, release/cutover checks and known limitations. |

Illustrative mapping rows for the retirement scenario follow. These are training fields, not representations of a vendor's proprietary schema.

| Source field | Target field | Rule to specify and prove |
|---|---|---|
| `worker_ref` | `participant_ref` | Look up the versioned employer/participant crosswalk; preserve leading zeroes; reject an unresolved identity. |
| `deduction_amount` | `amount` and `currency` | Parse an exact decimal in the declared currency; apply the declared scale and rounding; prohibit floating-point drift in financial totals. |
| `pay_period_end` | `effective_date` | Preserve business date separately from ingestion timestamp; declare timezone only where a timestamp is meant. |
| `deduction_code` | `contribution_type` | Use an effective-dated code map; reject unknown codes instead of assigning a convenient category. |
| `source_event_id` | `external_reference` | Scope uniqueness to source and employer; distinguish a duplicate from an authorized correction. |
| `batch_control_total` | reconciliation input | Compare against parsed records and separately against accepted posting amounts; retain each difference and its reason. |

An example trace is `RET-REQ-04` (no duplicate posting) → a source-event mapping → the idempotency design → the duplicate-delivery case → observed posting count and amount → assessor decision. Every material requirement needs this chain; the names themselves carry no execution authority.

## 5. Choosing the integration approach

Require a decision record for each interface. Score alternatives against that interface's real obligations, rather than selecting a single integration technology for the whole firm.

| Approach | Good initial fit | Questions the learner must resolve |
|---|---|---|
| Synchronous API, with MuleSoft where justified | Interactive status, account lookup, validation and bounded commands needing an immediate answer. | Timeout ambiguity, authentication scope, rate limits, idempotency, payload/version compatibility and who owns orchestration. Do extra API layers provide actual reuse? |
| Asynchronous API, event or job | Long imports, notifications and work that completes after initial acceptance. | Correlation, completion evidence, duplicates, ordering, status ownership, event verification and reconciliation after missed notifications. A webhook is not a guarantee of final settlement. |
| SFTP batch | Scheduled partner exchanges, payroll/custody files and interfaces constrained by the receiving system. | File dialect, encoding, compression/encryption requirements, host keys, completed-upload marker, counts/totals, acknowledgment, partial rejection, cutoff and correction procedure. |
| Third-party banking/financial service | Supported aggregation, consent and institution connectivity where the provider covers the required product. | Institution/product coverage, data freshness, consent/revocation, outage behavior, permitted use, pricing, operational accountability and limits of sandbox fidelity. |

For the first retirement slice, choose SFTP for the scheduled payroll batch and an API for inspecting its processing result. Later deliver the same logical dataset through an API and compare the evidence. SFTP is a secure transport when correctly configured; its main educational distinction is file lifecycle and batch semantics, not an assertion that APIs are inherently safer.

Fault handling in the integration being taught is distinct from flight control. A lesson may demonstrate duplicate delivery or a declared correction procedure. It may not add a retry, fallback or recovery framework to the flight foundation. A flight step that fails its acceptance stops with its actual state; subsequent work follows the existing authorized revision/transition rules.

## 6. Simulation architecture and the first executable slice

Implement only the observable behavior needed by the lesson. Start with a deterministic fixture generator, a real local SFTP endpoint, a small HTTP service and a batch processor outside the website runtime. A local container or VM can run OpenSSH's SFTP subsystem through `sshd`. [OpenSSH documentation](https://man.openbsd.org/sftp-server)

The first slice is:

1. Read a seeded synthetic payroll batch and its declared manifest.
2. Transfer it into a staging location; a completed-upload convention makes it eligible for processing.
3. Validate and map each record against the pinned training contracts and reference data.
4. Produce accepted/rejected/duplicate outcomes and a simulated posting result.
5. Compare posting totals with a synthetic remittance and ledger extract.
6. Retain the actual results and expose a generic evidence view and assessment.

Use a fixed logical clock and seed for repeatable cases. Inject faults through scenario data. Avoid a comprehensive imitation of Workday, Oracle or a custodian: one endpoint or file exchange with documented semantics is enough for a class. Keep domain transformations in declared estate/provider implementations, not the consumer or a universal transformation interpreter added to it.

Supply a learner guide, facilitator guide, reset procedure, expected-result dataset and known limitations. Learners can modify an integration artifact in their lab; the website is not a browser terminal or an unrestricted code-execution service. Validate submitted artifacts and run them only in an appropriately isolated lab execution scope.

The retirement/private-wealth portal used as the business subject can be a small lab artifact or prototype. It is distinct from the SideFX learning website. Its simulated banking behavior must not become bespoke financial logic in the consumer.

### Acceptance cases for the slice

The following are proposed case data for the lab's governed contracts and shared observations, not new handwritten repository assertions:

| Case | Required observation |
|---|---|
| Valid batch | Every input record has a disposition; expected participants and amounts are posted; reconciliation matches the fixture. |
| Same batch delivered again | The duplicate is identified and retained; no second financial posting occurs. |
| Partial upload or incorrect checksum | Processing does not treat incomplete bytes as a valid batch; the cause is visible. |
| Unknown participant or contribution code | The record is rejected or quarantined under the declared policy; no invented mapping. |
| Mixed valid and invalid records | The declared atomic/partial-acceptance policy is honored and totals reconcile to each disposition. |
| Decimal, negative amount or reversal | Exact amounts follow the scenario's declared policy; a correction references the original event. |
| Late or out-of-order record | Business date and processing time remain distinct; the expected exception is recorded. |
| Timeout after an accepted request | Observations distinguish uncertainty from rejection; the declared status/reconciliation procedure resolves the case without double posting. |
| Missing or mismatched remittance | Contribution acceptance does not imply cash settlement; the difference remains unresolved. |
| Unauthorized learner or wrong scope | The second learner cannot read or act on the first learner's private evidence or execution scope. |
| Changed mapping after an assessment | The earlier assessment remains attributable to its original revision and is not applied to the changed work. |

Use input counts, disposition counts, monetary totals and event lineage as separate observations. Do not mark a financially balanced but incorrectly allocated batch correct. Require an independent expected-result fixture; do not calculate the expected result with the same transformation being assessed.

## 7. Fit to the website and estate

The governing rules are [architecture](architecture.md), the [consumer stability contract](consumer-stability-contract.md), the [fixed Host API boundary](sfx-api-foundation-boundary.md), the [authoring-flight foundation](authoring-flight-foundation.md), the [authoring lifecycle](capability-authoring-lifecycle.md) and [testing policy](testing.md).

| Existing foundation | Reuse | Remaining workshop work |
|---|---|---|
| Workbench conversations, approval and run following | A learner requests an authorized exercise and inspects its real execution. | Qualify training authorization, learner isolation and the declaration-driven interaction path. |
| Retained outcomes, query captures and outcome views | Present structured artifacts, tables, comparisons, documents and evidence through existing primitives. | Admit the course's outcome contracts/views and prove complete delivery and readable unavailable states. |
| Program decision rendering | Display estate-issued assessment/progression bound to a run, output digest and claim. | Estate assessment and progression declarations; a completed run must not become a consumer-computed pass. |
| Generic authoring, composition and flight release | Create and check candidates, compose retained plans and reuse admitted capabilities. | Prove the complete autonomous authoring and subsequent reuse cycles for a class. Existing editors alone do not establish that proof. |
| CMS articles and revisions | Publish instructional prose through existing content contracts. | Course/enrollment/execution authority remains estate-owned; publishing an article does not create a learning runtime. |

Implementation anchors include `src/server/workbench/programs.js`, `captures.js`, `outcomes.js` and `views.js`; `contracts/workbench/program-decision.schema.json`, `decision-binding.schema.json`, `query-capture.schema.json`, `outcome-view.schema.json` and `retained-outcome.schema.json`; and `src/lib/flight-release.js` with `scripts/flight/compose.mjs`.

The [existing boot-camp plan](boot-camp-plan.md) contributes its continuous capstone, lab package and evidence-based portfolio ideas. Its 2026-11-12 implementation prescriptions must be reconciled with the later governing decisions:

- Progression and assessment are estate decisions, not calculations added to the website.
- New reads use admitted estate capabilities through existing admission/output/evidence operations. Do not implement the older proposal's new Host GET endpoints.
- New courses must arrive as admitted runtime declarations. Adding this curriculum to bundled `src/content/workbench-programs.json` and generating another identity enum would reproduce the release-coupling gap in the [stability audit](consumer-stability-audit.md).
- Flight working files belong under [flight-work](../flight-work/README.md); execution evidence belongs in `sfx-identity-database` and is referenced by run/artifact identity and digest.

The generic consumer may need a missing reusable interaction primitive. Establish that gap with a concrete class, define the shared contract and implement the smallest correction with unrelated cases. Do not build a course-specific controller, scoring engine, simulator, cloud adapter, scheduler or parallel learning platform inside the website.

When screen design begins, produce `designs/retirement-wealth-workshop/index.html` and a clickable prototype before the implementation plan for those screens. The design must cover visible Sign in, navigation/breadcrumbs, command palette, keyboard and phone layouts, persistent assistant access, private learner work, instructor review, retained evidence and empty/unavailable states. Platform actions, including starting/resetting a lab, submitting work and reviewing evidence, must be reachable through the generic UI; terminal exercises can still be part of the engineering coursework. A prototype proves neither admission nor runtime behavior. This strategy is not that screen-design deliverable.

## 8. Class packages and flight-based authoring

Author each class as a versioned package. Proposed package members are learning outcomes, prerequisites, scenario revision, sources/access dates, fidelity, dataset and artifact digests, requirements, mappings, interfaces, lab instructions, expected cases, rubric, authorized actions and evidence requirements. Prefer references to existing admitted artifacts over copied implementations.

Before package or content data is stored, published or exchanged, its boundary needs an enforced, versioned JSON Schema registered in `contracts/manifest.json` and `contracts/boundaries.json`. Reuse existing contracts where they fit; extend only the observed gap. The same applies to assignments, learner submissions, assessment decisions, fixtures, policies and external answers. Original CSV/XML/OpenAPI artifacts retain their dialect/version and native checks where applicable; their normalized JSON records and provenance still cross contracted boundaries. Do not claim that a loose Markdown description enforces a financial rule.

Invariant constraints belong in schemas. Course-specific values, mappings, rubric thresholds and simulated financial rules are declared data. Consumer policy values belong in the existing contracted `src/policy/*.json` mechanism. Neither lesson identity nor a provider name may select bespoke consumer behavior.

Use this authoring sequence for every slice:

1. **Declare intent and scope.** State the learner outcome, authorized effects, sources, required artifacts and acceptance. Include a discovery step that checks the current full catalogue and session before asserting a capability is missing.
2. **Compose and retain.** Use the pinned flight foundation to compose the plan; retain its exact revision and authorization before execution, including the discovery step. All local work, reviews and verification belong to declared work. Disclose unavoidable pre-plan bootstrap as a retained deviation, never as retrospectively planned execution. An unsupported action is an explicit foundation gap; it cannot silently acquire flight conformance.
3. **Reuse first.** Bind existing admitted capabilities for fixture preparation, transformation, execution, comparison and artifact delivery where available. The needed functions are responsibilities to discover or author, not a claim that capabilities with these names are already published.
4. **Author the smallest missing piece.** OV3 performs normal authoring and orchestration. Inference may draft prose or propose mappings within declared steps; deterministic checks and executed observations establish correctness. Frontier assistance is reserved for an actual foundation defect.
5. **Check, execute and assess.** Validate candidate artifacts and run the declared proof cases. Have the subject-matter reviewer verify domain meaning and an independent learner verify usability. Retain actual failures and deviations.
6. **Admit and publish the candidate.** Admit only a qualified candidate through the existing governed authoring process. Publish the lesson and its supported outcome views, then rediscover and use the admitted revision. Candidate admission is distinct from promotion of the completed flight's composition.
7. **Land, promote and reuse.** Retain actual outcomes, evidence and deviations in the identity database. Qualifying landed work can then undergo governed promotion into a reusable workflow or composed capability. The next class consumes the admitted revision; it does not inherit a previous candidate's fulfilled obligations merely by copying its profile.

### Required two-cycle proof

Cycle A authors and qualifies the retirement batch lesson/capability, admits it, publishes it, rediscovers it and uses it. Cycle B addresses a new objective, such as a revised employer mapping or private-wealth reconciliation exercise, and successfully reuses that admitted revision through the autonomous estate path.

Hold the consumer source/build/bundle and Host operation surface unchanged across both cycles. Retain the exact revisions, authorizations, requests, outputs and evidence bindings. Neither cycle depends on an external coding agent for routine completion. If a missing generic primitive requires a foundation release, make that correction before restarting the measured proof.

The [conformance plan](authoring-conformance-plan.md#81-lifecycle-closure) owns the open lifecycle connections. A successful manually assisted lesson can establish its own teaching or component result while the autonomous reuse qualification remains open. Do not label that outcome a completed capability flywheel.

## 9. Assessment and integration testing

Assess the engineering artifacts and observed behavior separately. Proposed initial rubric weights are workflow/requirements 20%, mapping/contracts 25%, technical design 25%, executed testing 20% and handoff/operations 10%. An initial pass threshold of 80% is a pilot hypothesis to validate and encode as admitted assessment data, not a literal to place in UI code.

Require all critical controls regardless of the total score: no duplicate financial effect, no silent loss, no cross-learner access, correct money/identity handling, and traceability to the tested revision. An assessor's judgment on design quality is attributed judgment; a deterministic reconciliation result is an executed observation. Preserve that distinction.

The integration test document must distinguish:

- **Contract and component validation:** shapes, required fields, code maps and isolated transformation examples.
- **System integration testing:** real lab boundaries, authentication, file/API lifecycle, correlation, failure outcomes, posting and reconciliation.
- **Business acceptance:** a domain reviewer verifies that the workflow fulfills the stated business requirement, including operational exceptions.
- **Operational readiness:** reset/correction, access boundaries, monitoring, evidence retention and cleanup.

Every case records requirement, dataset revision, preconditions, procedure, expected result, actual result, artifact/run reference, defect and retest. A submitted design, executed test and accepted outcome are separate states. Assessment changes retain the previous decision and its scope.

Extend existing contract-derived JSON cases and generic observations for product behavior. Preserve intentionally red migration checks. Do not add per-vendor assertions that restate schema rules or invent another test runner. A genuinely new repository check follows the existing testing-policy approval and registration process.

## 10. Cloud progression and economics

The local edition requires no cloud consumption. Its total cost still includes authoring, review, support and learner equipment. Reuse an existing authorized training environment for the first cloud class; keep it isolated from website production and from real financial systems.

| Stage | Suggested deployment | What it teaches |
|---|---|---|
| Local | Small HTTP service, terminating batch process, OpenSSH SFTP and synthetic files. | Mapping, protocols, faults, reconciliation and repeatability. |
| First cloud | One API/service, one batch job and object storage; existing estate identity/evidence mechanisms remain authoritative. | Workload identity, deployment, resource limits, logs, storage access and teardown. |
| Vendor sandbox | A supported sandbox such as Plaid, or an authorized CRM development org. | Actual authentication, request/response behavior and sandbox limitations. |
| Comparative elective | Port one qualified scenario to a second cloud. | Differences in identity, packaging, observations and measured cost with business acceptance held fixed. |
| Licensed vendor lab | A specifically authorized MuleSoft, Workday, Oracle, BlackLine or custody environment. | Actual vendor configuration and operational constraints absent from simulation. |

For GCP, Cloud Run services fit HTTPS workloads and jobs fit terminating batch work; a normal Cloud Run HTTPS service is not an inbound SFTP server. For Azure, Container Apps Consumption can scale to zero and jobs stop consuming resources when complete. AWS Lambda fits small event/API functions rather than an arbitrary persistent container or SFTP server. Use separate object storage and price its operations and retention. [Cloud Run contract](https://docs.cloud.google.com/run/docs/container-contract), [Azure billing](https://learn.microsoft.com/en-us/azure/container-apps/billing), [Lambda pricing](https://aws.amazon.com/lambda/pricing/)

Choose the first cloud on existing authorization, operator familiarity and the learning objective, not the number of services it can demonstrate. Do not introduce Kubernetes, a multi-cloud abstraction or a managed database merely for the first batch exercise.

### A transparent cost model

Estimate cohort cost as compute + requests + storage/retention + network + logs + builds/registry + fixed services + vendor licenses + model usage + authoring/support labor. Keep infrastructure and labor separate so inexpensive execution does not hide expensive content production.

As an illustration, 20 learners each running 10 one-minute jobs at 1 vCPU and 0.5 GiB consume 12,000 vCPU-seconds and 6,000 GiB-seconds. At the checked Cloud Run Jobs Iowa rates of $0.000018/vCPU-second and $0.000002/GiB-second, gross compute is **$0.228**, before free allowances. This assumes the entire billed instance lifetime is one minute and excludes every other cost category above; it is not a cohort quote. Measure real startup and runtime before budgeting a class. [Cloud Run pricing](https://cloud.google.com/run/pricing)

Fixed services can dominate. AWS's US East SFTP pricing example is $0.30 per endpoint-hour: **$216 for 30 days**, before data/storage and related charges. Stopping the endpoint does not end that charge; deletion does. A genuinely four-hour endpoint lifetime would instead contribute $1.20. Use local SFTP for normal teaching and a bounded managed-endpoint demonstration only when it is the learning objective. [Transfer Family pricing](https://aws.amazon.com/aws-transfer-family/pricing/), [billing FAQ](https://aws.amazon.com/aws-transfer-family/faqs/)

Set a proposed **$50 infrastructure allowance for the first cloud pilot**, excluding paid vendor licenses and labor. Before admission, replace that planning allowance with a region-specific estimate covering every resource and the planned duration; if it does not fit, shrink the exercise or revise the authorized budget. This is a planning target, not a guaranteed billing ceiling or spending authorization.

Use maximum instances/concurrency, bounded execution, small datasets, limited log retention, resource expiry and verified teardown. Keep credentials in existing estate/provider custody; learners receive scoped training access. Avoid live model calls in the deterministic scoring path; cache qualified teaching artifacts and measure authoring-model usage separately.

Azure budgets notify rather than stop consumption. GCP now also documents service-scoped spend-cap budgets for eligible services, but enforcement can be delayed, in-flight requests finish and persistent fixed charges continue. Neither replaces resource limits and cleanup. [Azure budgets](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets), [GCP spend caps](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps)

## 11. Delivery sequence and release gates

Each row is a separately scoped flight or small set of flights. Estimates should be made after discovery of its actual contracts and dependencies; the existing open foundation work makes a reliable whole-platform date premature.

| Slice | Work to land | Completion evidence |
|---|---|---|
| A. First teachable class | Class 1 guide, stakeholder brief, synthetic samples, glossary, artifact templates and instructor rubric; outlines for the rest. | A reviewer can teach the class from the package. An engineer who did not author it produces an assessable workflow and requirements inventory. |
| B. First executable integration | Classes 2–3 materials plus the narrow retirement contribution simulator, real local SFTP, expected datasets and exception cases. | Independent setup/reset; reproducible accepted/rejected/duplicate results; accurate allocation and reconciliation; retained evidence for a successful and failed case. |
| C. Generic learning delivery | HTML design review/prototype, then supported runtime course declarations, assignments, evidence submission and estate decisions through the workbench. | Two learners remain isolated; navigation and accessibility work; unsupported/unavailable states are truthful; lessons and decisions preserve revision/evidence bindings. |
| D. Autonomous class reuse | Qualify the primary authoring lifecycle with the two cycles in section 8. Repair only observed shared foundation gaps. | Admitted revision reused by a later objective, complete authoritative outcomes, no routine frontier dependency, unchanged consumer artifact and Host surface across proof. |
| E. Remaining core classes | Add APIs/MuleSoft, full batch work, wealth/banking, compensation/close and testing/handoff as individual class packages. | Each class has an independently completed exercise and traceable assessment; new supported class data requires no consumer redeploy. |
| F. One cloud pilot | Run one qualified exercise in an authorized training environment and remove its temporary resources. | Matching business results, actual deployment/access/log evidence, itemized consumption, cleanup verification and a revised measured cost estimate. |
| G. Advanced electives | Vendor-connected environments or a second cloud only where demanded by the course. | Confirmed entitlement and supported interfaces; precise fidelity statement; evidence for the additional learning outcome. |

A and B can proceed while generic delivery is being designed and qualified; their artifacts are still valuable teaching material. They do not establish that C or D is complete. Website-owned generic work proceeds wherever its contracts are settled, with truthful missing/unavailable states; lack of a vendor tenant is not a reason to postpone the simulated course.

Begin the next implementation flight with Slice A. Its concrete outputs are the fictional-firm brief, workflow/system inventory template, integration requirements template, mapping template, technical-design template, test-plan/traceability template, synthetic sample pack and facilitator guide. Then execute an independent dry run and use the findings to scope Slice B. Do not author all nine classes before testing the first one.

## 12. Ownership and maintenance

| Responsibility | Accountable role |
|---|---|
| Learning outcomes, scenario scope and pilot priorities | Curriculum owner |
| Financial workflow accuracy and business acceptance | Retirement/wealth operations subject-matter reviewer |
| Interface contracts, mappings and implementation handoff | Integration lead |
| Estate declarations, authorization, qualification and reuse | Estate/OV3 integration owner |
| Shared consumer interactions and accessibility | Website foundation maintainer |
| Independent exercise completion, defects and learner support | Instructor and pilot reviewers |

These are responsibilities, not new identity roles or permission grants. A small initial team may combine them while keeping independent acceptance review.

Before each cohort, recheck vendor documentation/access, source versions, container/runtime dependencies, lab reset, source licenses and costs. Re-run the qualified cases after a contract or mapping change. Preserve the exact lesson, dataset, interface and rubric revisions used by each learner; a later revision cannot rewrite earlier evidence.

After each class, record actual completion time, instructor interventions, ambiguous requirements, defects and operating cost. Use those observations to revise that class and to choose the next reusable capability. Retire superseded material through the declared lifecycle while keeping prior evidence accessible under its retention policy.

Keep this strategy in the repository and update slice status with the work that establishes it. Retain execution evidence in the identity database, not as a new local receipt framework. Pushes to `main` remain owner-authorized releases under [the deployment policy](deploy.md).
