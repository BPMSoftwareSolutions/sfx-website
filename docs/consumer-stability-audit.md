# Consumer stability: implementation gap audit

**As of:** 2026-11-14. **Audited revision:** `7ffe4c951ac10fe556046a807f25902481c57194` (`main` at the start of this work). **Target:** [Consumer Stability Contract v1](consumer-stability-contract.md).

This is a repository audit plus local contract observations. No deployed consumer, live Host API or complete estate was certified. Source locations below refer to the audited revision; symbols are the durable anchors as lines move. The audit distinguishes an implemented foundation, a bypass of that foundation, and a boundary the foundation does not yet support.

## Assessment

The consumer has substantial reusable foundations, especially rendering, validation and safe interaction. It is not yet structurally independent of estate variability. The largest gaps are release coupling through bundled identities, consumer-owned progression/assessment, and loss of structured outcomes before the renderer. Shared components alone cannot close those gaps.

Of the twelve target invariants, **two are aligned in the inspected consumer scope, seven are partial, and three conflict with current behavior or lack the required mechanism**. This is a qualitative classification, not “17% complete,” a code-rewrite estimate, or a deployed conformance score.

| ID | Current state | Evidence / remaining requirement |
|---|---|---|
| C01 | Partial | Generic outcome and composition code; bundled named services/providers/programs still shape the consumer |
| C02 | Partial | Content, forms and outcome views are declarative; many declarations are build inputs |
| C03 | Partial | Stable output blocks and generic editing operations; service input/action grammar remains narrow |
| C04 | Partial | Shared resolver and published views; fixed workbench sections and prototype forks remain |
| C05 | Conflicts | `boardOf` selects the next unit and derives demonstration/question states |
| C06 | Aligned in scope | Composer reports unavailable simulation capabilities and replays evidence; no consumer domain simulator found |
| C07 | Aligned in scope | UI delegates through the API; operator scripts are outside the consumer image; website storage adapters are legitimate infrastructure |
| C08 | Missing | Bundled estate registries and generated validators require a new image for changes |
| C09 | Partial | Raw data/mismatch behavior is good; nested outcomes are reduced and program answers are inferred |
| C10 | Partial | Generic layout/draft state is appropriate; locally maintained program semantics and provisional authoring dialect need separation |
| C11 | Partial | Versioned schemas and unknown outcome-block rejection exist; complete experience feature negotiation is absent |
| C12 | Missing | No measured cross-domain, unchanged-consumer-artifact proof |

## Foundations already worth preserving

| Stable foundation | Code anchors | What it enables / limit |
|---|---|---|
| Outcome classification | `src/lib/outcome.js:149`, `classifyOutcome` | Bounded JSON/prose classification and an optional structured source; callers must actually supply it |
| Outcome presentation | `src/lib/outcome-view.js:300`, `resolveOutcome`; `src/views/workbench/outcome/blocks.js:21,106` | Exact contract lookup, 13 primitives, generic fallback, explicit binding mismatch and uncovered fields |
| Neutral semantic display | `src/lib/outcome-display.js:49`, `codeValue` | Unmapped values remain neutral rather than receiving invented meaning |
| Shared outcome card | `src/views/workbench/outcome/index.js`, `outcomeCard` | Same renderer for live output and editor preview; Raw data remains separate from interpretation and run status |
| Runtime view revisions | `src/server/workbench/views.js:34,64,84,149` | Stored immutable revisions, conditional writes and latest published view without website deployment; current authority is still website-owned |
| Marketing page grammar | `src/views/blocks/index.js:31`; `src/views/blocks/page.js:44` | Twelve block types and pages composed from content rather than new page modules |
| Schema-derived forms | `src/content/forms.js:63,90`; `src/views/forms.js:183`, `renderField` | Shared constraints and copy drive lead forms; CMS/workbench do not uniformly reuse this derivation |
| Contract and token generation | `src/lib/data.js:53`; `contracts/manifest.json`; `designs/tokens.json` | Validated sources, generated enums/validators/editor schemas, CSS/JS tokens and optional RGB channels |
| Generic authoring mechanics | `src/lib/composition.js`, `canonicalCandidate`, edit operations, `bindingFacts` | Canonical draft edits and digest-aware estate facts; no local compatibility judgment is necessary |
| Inward dependency enforcement | `test/invariants/deps.test.js` | Prevents reverse imports and isolates the API client; cannot determine whether a pure function owns the wrong decision |

The audited workbench footprint is 23 server modules / 6,357 nonblank lines; 38 workbench view modules / 5,511 nonblank lines; and 20 workbench page modules / 820 nonblank lines. Composer accounts for 10 server modules / 2,805 nonblank lines and 8 view modules / 2,525 nonblank lines. These are search scopes, not quantities to delete. There are 13 outcome primitive schemas and 12 marketing block schemas. Counts exclude generated code and are a snapshot, not acceptance thresholds.

## Findings and closure conditions

### F01 — Estate identity remains part of the consumer build

**Priority: architectural blocker. C01/C02/C08/C12.**

`src/content/workbench-services.json` declares two services (`executive-financial-review`, `executive-financial-report`) with capability identities, namespace, a text input and objective templates, plus one provider. `workbench-projects.json` declares five projects; `workbench-programs.json` declares one program. `src/content/workbench.js` loads them and exports identity sets and service-input dispatch rules.

`contracts/manifest.json` generates project/service/provider/program enums and service-input dispatch. `contracts/workbench/input/service.schema.json:38` consumes that dispatch. `Dockerfile` copies `src` and `public` into the image. A supported new service can therefore be a JSON-only edit and still require generation and a consumer deployment. The Composer catalog is a useful counterexample: it can list API-declared rows without adding every capability to this registry first.

**Close when:** supported estate identity additions/revisions/retirements arrive through admitted runtime declarations; consumer validation describes stable grammar and authorization rather than an estate identity allowlist compiled into the image. Measure source/build and API operation differences and bundle digest equality. Do not remove authorization checks to achieve extensibility.

### F02 — The website owns progression and manufactures assessment claims

**Priority: architectural blocker. C05/C09/C10.**

`src/server/workbench/programs.js:52`, `boardOf`, chooses the first unstarted non-owner unit (`next`, line 64), marks a demonstration `done` when its non-owner units have completed turns (line 68), and marks its questions `answered` (line 90). Owner units are excluded. `src/server/workbench/admin.js:409` uses this board and falls back to `board.next` when starting a unit. `src/views/workbench/program.js:80` presents the answer state using the machinery copy.

Run completion is a transport fact; it does not prove fulfillment or assessment. A local exploratory probe supplied completed turns whose outputs all said `objectiveFulfillment: UNFULFILLED`: the real `boardOf` marked all three demonstrations done, five questions answered and no next unit. This probe illustrates the defect; it is not a new per-domain unit test. The existing real-app crawl also emits next-unit and answered/done claims without estate receipts, now rejected by the target provenance schema.

This behavior implements the older GD7 rule deliberately. The new target changes the ownership requirement. Moving GD7's arithmetic into another JSON file in this repository would preserve the same defect.

**Close when:** the estate supplies progression and assessment with verified evidence; the consumer displays it. Local run progress can remain visibly distinct. The schema's receipt requirement must be backed by observed estate delivery, not metadata attached to the old computation.

**Status (2026-11-14, the authoring conformance build):** consumer side built (`0f4f32f`, `447149c`, merged `8265417`). The board shows estate decisions with receipts and computes no progression or assessment; the action `program-decision` ("Ask the estate") reads a decision through an approved run, and `workbench/program-decision` v1 fixes where the record sits. Each claim is bound to one delivered decision record (`observed/consumer-decision-delivery`, `consumer-decision-cases`); a diagnostic-fields-only counterexample is refused in the crawl. The estate does not yet supply the decisions: the catalogue read that day (840 entries) has no capability that issues program progression, so the estate query `read-program-decision` (flight Q7, family `program-decision`) is authored offline in `scripts/gcp-integration/queries` and nothing was sent. Until it is admitted, a board shows no progression. The action is declared in the crawl's policy only; shipped policy declares none. This is not a claim that F02 is closed in production.

### F03 — The outcome foundation is bypassed before rendering

**Priority: architectural blocker. C04/C09.**

`src/server/workbench/service.js:289`, `outputOf`, keeps selected strings, codes and counts. At line 350, `outcomeOf` notices `invocationResult.result` but reduces it to selected top-level/one-level fields. `src/server/workbench/outcomes.js:21` classifies only `output.reply`; a summary becomes prose at line 23. `src/server/workbench/views-admin.js:58` similarly samples replies. The classifier's structured-input support exists but does not fix a source already discarded by retention.

With the route-shaped example from `contracts/external/sfx-api/output.schema.json`, direct classification of the nested document identifies its outcome contract. `outcomesOf` with the same envelope produces prose and performs no published-view lookup. The new continuity observation joins API delivery, stored turns and rendered models by run ID and requires exact structural preservation. Current reduced fields and summaries fail it.

**Close when:** introduce a bounded, versioned structured-retention or retrievable-artifact contract; preserve the source through storage, live display, history, editor samples and proposal consumption. All surfaces use the shared classifier/resolver. Keep explicit truncation, raw evidence and mismatch behavior. Do not merely pass a transient structured argument in one live view.

**Status (2026-11-14, the authoring conformance build):** the first pass (`a36f8a1`, merged `bb14369`) added `workbench/retained-result` v1 and a shared `structuredFit`, with every surface through the shared classifier and resolver, but did not close F03: an API-valid 59,714-byte outcome past 2,000 members was omitted. The follow-up on `ac-co` (`8de4ad8`) keeps the exact JSON in per-run `workbench/retained-outcome` v1 documents, bounded by the API's delivery bound, and draws it whole in Raw data and the run page's Data view, under unchanged continuity v1. Counterexamples of 59,714 bytes and of 2,097,152 bytes (the `readRunOutput` bound) run through the crawl, and each rendered surface is required independently. Whether the observation is green is in [authoring governance](authoring-governance.md), Verified result.

### F04 — Runtime presentation exists, but estate-owned experience delivery does not

**Priority: boundary work. C02/C03/C04/C08/C11.**

`src/server/workbench/views.js` stores and publishes outcome views without deployment. This solves a valuable part of presentation variability. It does not establish estate admission, a whole-experience declaration, feature negotiation, progression, or a runtime action grammar. U17/U18 in the repository plans concern schema/presentation reads; U16 concerns artifact bytes. Their local status is not evidence that those capabilities are unavailable everywhere.

**Close when:** integrate the established published Host API contracts for admitted declarations, supported versions/features and evidence references. Unknown primitives produce explicit incompatibility. The existing unknown outcome-block schema rejection is useful but narrower than whole-experience negotiation. Reuse the renderer; do not create an experience-specific page family.

### F05 — Service inputs and authorized actions are not a complete interaction grammar

**Priority: boundary work. C03/C08/C11.**

`src/views/workbench/services.js` renders the registered service's one text input. `src/server/workbench/actions.js` lists policy keys but has no implemented proposal/admission path (`proposedBy` returns null; admission refuses). `src/policy/workbench.json` has zero actions. `contracts/policy/workbench.schema.json:476` closes that map with no properties and explicitly requires a schema version for a newly admitted action. The current OV3 approval path is real; arbitrary declarative actions are not.

**Close when:** a stable typed input and authorized-action reference contract supports unrelated experiences through existing authorized operations. Maintain the approval/session/idempotency boundaries. Accepting a posted capability ID without authorization is not the solution.

### F06 — Composer is partly a good consumer, partly provisional website authority

**Priority: clarify and migrate authority. C01/C04/C06/C10.**

The current checkout includes the built Composer and CB2 (`docs/capability-composer-plan.md:3`), beyond the earlier design-only revision `134c331`. `src/server/workbench/compose-records.js`, `modelsOf`, supplies structured records to the shared classifier/resolver; `admin.js:160` injects published views. `src/views/workbench/compose/inspector.js:35` and `simulate.js:28` import the real `outcomeCard`. These are positive reuse, correcting the earlier prototype-only assessment.

`src/lib/composition.js` owns layout edits and referential integrity, and preserves estate check facts with candidate digests. `compose-simulate.js` reports walkthrough not published, fixtures not declared, review/admission unavailable and replays existing evidence. It does not implement cloud incident simulation. A replay matched by capability identity is not proof the current candidate executed.

However, `compose-proposals.js:171`, `answersOf`, consumes `composition-change-proposal.v1`, a website-authored dialect pinned by `contracts/policy/workbench.schema.json:658`. `src/content/workbench-compose.json:836` prompts OV3 to produce that exact format. U34 tracks estate ownership. User-applied draft edits are legitimate; the local dialect cannot be treated as estate-admitted executable meaning.

**Close when:** explicitly separate local draft/layout schema from admitted semantic composition, proposal and simulation contracts. Adopt published estate authority for the latter; preserve shared outcome rendering and explicit unavailable states.

**Authoring follow-up (2026-11-14):** the [component port assessment](capability-authoring-port-assessment.md) inspects `sfx-platform/tools/capability-composition/components` against website revision `85f30b0`. Feature, contract and proof composition are adaptation candidates; SQL mechanics, estate reads and admission decisions are not consumer ports. It records reproduced partial-schema-validation and missing-clone-evidence defects, the existing website mechanisms to retain, and the shared observations needed before claiming a generic authoring foundation. **Built 2026-11-14:** capability drafts at `/admin/workbench/author` on grammar v1, the six `observed/authoring-*` contracts and their case documents; local drafts are kept apart from admitted authority (no member for readiness, admission or equivalence), and estate evidence is the estate capability's own answer bound by the exact request text. See the assessment's As built section.

### F07 — Presentation decisions and constraints still live in downstream views

**Priority: consolidation after authority boundaries. C03/C04.**

| Area | Locations | Drift |
|---|---|---|
| Tabs and sections | `src/views/workbench/network-tabs.js:24`, `program.js:61,209`, `after.js:24` | Fixed compositions of capability/program information |
| Provider categories | `src/views/workbench/providers.js:73` | Fixed scenario/experiment/access sections |
| Phase/status/icon maps | `src/views/workbench/turns.js:40`, `progress.js:19`, `program.js:28,29,113`, `basis.js:16` | Repeated presentation mappings alongside the declarative outcome format/meaning foundation |
| CMS form constraints | `src/views/pages/admin-content-article.js:81`; `src/views/pages/admin-content-entity.js:13`, `FORMS` | Field bounds and layouts repeated instead of consistently derived from schemas and form data |
| Lead layouts | `src/views/features/lead-forms.js:15,25` | Per-form layout options remain in code despite schema-derived form definitions |
| Color channels | `public/css/workbench.css:12,43` | Literal RGB triples duplicate token colors instead of generated channels |

**Close when:** move genuinely variable presentation into admitted schema-governed declarations and shared primitives. Stable shell/navigation mechanics may remain code. Do not force every component into an outcome block, and do not attempt to cure semantic ownership by making labels configurable.

### F08 — The consumer could invent the API that its tests validated

**Added 2026-11-14, inspected at `fbd2d8f`. Priority: foundational boundary violation. C01/C02/C08/C12.**

The original architecture established “API only” and a closed website policy, but did not make the Host transport surface independent of consumer feature work. A consumer could add an optional operation to its policy schema, author the expected answer and fake it in tests, then ask sfx-api to implement it. Validating those mutually consistent consumer-authored artifacts proved no upstream authority. The initial two stability observations govern evidence continuity and decision provenance; they did not close this separate hole.

The owner's supplied incident-build account names six such operations. That later runtime build is absent from this checkout; the local incident plan does contain the corresponding requests. The precedent is directly present: `contracts/policy/sfx-api.schema.json:208` permits `readRunPage` at `/runs/{runId}/page`, explicitly saying only the fake serves it, and `test/helpers/sfx-api.js`, `testPolicy`, enables it. Shipped policy omits it. This is not a compliant extension merely because production makes no call.

**Correction:** [architecture section 3](architecture.md#3-target-model-invariant-core-variability-shell) and H1 now state API stability directly. The incident plan assigns its information needs to declared estate capabilities, using existing authorized admission/output/evidence operations. U8 and U10 in the GCP plan now belong to the estate as well. Optional and fake-only operations receive no exemption. Historical descriptions remain evidence of the old design, not authorization to repeat it.

**Enforcement:** [`architecture/sfx-api-boundary`](../contracts/architecture/sfx-api-boundary.schema.json) independently pins the established consumer operation names, methods, paths and prefix. The generic suite applies it to shipped policy, every schema-permitted operation (including optional entries), and the effective test-client policy. The extractor contains no accepted-operation list or assertion. The fourteen-operation baseline was checked against committed Host-owned source, not inferred from a fake; see [the boundary decision](sfx-api-foundation-boundary.md) for provenance and coverage limits.

**Close when:** the old page adapter/fixtures and any later incident adapters consume estate capabilities through existing transport; the foundation schema passes without adding the invented endpoints to its baseline. Estate query capabilities still require authorization and approval. A page refresh must not silently admit a run. The generic action/runtime-declaration gaps in F01/F05 remain separate migration work.

**Integration update:** the authorized push to `main` required merging `origin/main` at `1bd2ddf`, which includes the incident build. Its six optional API operations are now present and fall under the same independent boundary check. Conflicts in the two plans were resolved by preserving implementation/evidence history while retaining the corrected estate ownership. The original footprint and F08 validation below remain dated snapshots, not a re-audit of the merged build.

**Merged validation:** the source, boundary-registry and observed contract suites report 347 tests: 342 pass; four intended contract failures plus the observed suite's parent fail. The permitted and exercised surfaces reject `readRunPage` and all six incident operations; continuity and program authority remain red. Generation freshness, TypeScript and the version gate against `origin/main` (359 authored contracts) pass. No additional failure appeared in these affected suites.

**Migration update (F08), 2026-11-14 (`22fc42b`: the reads in `421785d`, the page in `cf1e452`):** the six incident operations and `readRunPage` are removed from `policy/sfx-api` (v6 permits exactly the fourteen established operations, none optional), from every test policy, and with their client (`src/sfx-api/operations.js`, the page read), their `external/sfx-api` answer contracts and the fake's endpoints. The adapters now consume estate capabilities through the existing transport: the incident surfaces render kept outcomes of approved estate query runs (`workbench/query-capture`), admitted through `admitRun` and read through the run reads, and offer nothing while no query capability is declared (the six are authored as estate units awaiting the owner's approval: incident-operations-plan.md 3.5); the person's advisory is the record their own run carries in its existing events and output; the review's Page tab retrieves the delivered page through the declared estate capability `read-retained-artifact`. At this commit the boundary's shipped, permitted and exercised checks all pass. `observed/consumer-outcome-continuity` and `observed/consumer-program-authority` remain red as the owner's migration baseline; the full suite's only other failure is their parent.

**Validation of F08, 2026-11-14:** the generic source/registry suite (`node --test test/contracts/contracts.test.js test/contracts/boundaries.test.js`) reports 195 passes and one intended failure: the permitted surface includes `readRunPage`. The observed suite reports 107 passes and three failing contracts (plus their parent): the new exercised-surface check and the two earlier continuity/provenance targets. No skips or todos. The shipped surface passes; strict schema compilation, examples and boundary registration pass. Generation freshness, direct TypeScript checking, the version gate against `HEAD` (316 authored contracts) and whitespace checking pass. These are the affected checks, not a claim that the full suite was rerun for F08.

**Status (2026-11-14, the authoring conformance build):** the F08 correction (`22fc42b`) is merged into the build (`3432ecf`); the boundary's shipped, permitted and exercised checks and the authoring independence observation were green at that merge (467 tests, 458 passing; the failures were the then-pending checks of other tracks). The authoring build adds no Host operation: the program decision and the retained page are estate capabilities read through approved runs, and the transport release script uses only the established admission and output reads.

### F09 — Composition was built as copying

**Status, 2026-11-16: corrected, in production since 2026-11-16 (`main` at `d163d77`, pushed on the owner’s word, CI/CD run `44003931880`; `/healthz` answered build `d163d77ee6d0`)** (flight `frontier-composition-correction-20261116`; [the correction](composition-correction-plan.md)). The import, clone promotion, copied segment and whole-run capture are removed; derive and promotion are by reference; stored compositions are migrated on read; `architecture/composition-economy` holds with no exemption.

**Added 2026-11-16, inspected at `cd678fd`. Priority: major architecture violation, named by the owner. C09’s bound on retained payloads, C10, and Ring 0’s composition-by-reference rule.**

The owner defined capability composition as provider bindings to capabilities that already exist, and named recreating them “artificially intelligent and really stupid”: “Cloning and regenerating excessive amounts of data will destroy the entire platform.” The [decision](composition-by-reference.md) holds the definition, the record and the policy; this finding registers it against the consumer.

What the consumer does, as inspected:

- **Import** keeps a declared capability’s whole document in the candidate (`candidate.source`, `workbench/compose/promotion-defs`), in every kept revision, and sends it again in the promotion request (`workbench/compose/promotion-request`). **Promotion** has the estate re-express that copy under a new identity (`promote-capability-composition`): a clone.
- **Derivation** copies a capability’s operations into a segment over that source ([compose orchestrations](compose-orchestration-plan.md), slice 1). The reference form, composed calls through `uses provider`, was left to slice 2.
- **Whole-run capture** keeps a run’s executions, graphs and flow in the candidate (`candidate.runCapture`, `workbench/compose/run-capture`): 1,093,837 bytes for run `34193871`, in the composition and in each of up to 100 kept revisions, with about 1.3 MB sent inline on each composer and review page. The candidate passes the objective bound of 4,000 characters by more than a million, and the page says it does not fit.
- **The root-declaration read** (`10ba872`) would promote a clone of OV3’s router from a whole-run composition.

C09 already says bounds, truncation and retrievable artifact references “must be explicit contracts”; the capture’s contract bounds its lists at 20,000 items to fit the copy. Evidence is retained by the estate and referenced by identity and digest; the capture duplicates it.

**How it entered:** through approved plans that presented each step as progress on existing mechanisms (flights `frontier-compose-promotion-20261115`, the compose orchestration flights, `frontier-derive-root-20261116`, `frontier-promote-inquiry-20261116`). None named the step as a departure from the model, so no approval decided one ([architecture.md 7.6](architecture.md#76-governance-keeping-the-invariants-hard-to-change)). A further correction on the same path (`3d09cb9`, flight `frontier-derive-producer-20261116`) was built, held before landing and reverted (`7ccf5c5`).

**Correction:** not started. The policy is rules CE1 to CE8 of the decision, stated in architecture.md section 3, the README’s rule 10 and AGENTS.md rule 13. The contracts and modules that carry the violation are marked where they stand.

**Enforcement:** `architecture/composition-economy` is specified in [the decision, section 4](composition-by-reference.md#4-enforcement) and not built: a new check needs the owner’s approval, and it will be red on the present contracts, which stops the deploy.

**Close when:** the five conditions of [the decision, section 6](composition-by-reference.md#6-close-when) hold: composition promoted as provider bindings and proven by a run; no stored composition, revision or request carrying a declaration or a run’s evidence; a derived composition naming its run by reference; the economy contract passing with no baseline exception; the two plans rewritten to the reference path.

## Did `/designs/*` cause this?

See also F08 above: the consumer's own API policy and fake were another propagation path, independent of prototype copying.

**It is a documented propagation path, not the sole origin.** Designs are outside the production image; copying their implementations into production is the boundary that needs protection.

| History/evidence | What it supports |
|---|---|
| Workbench design `28c1983` → production UI `2594394`, 2026-11-11 | Prototype presentation and duplicated CSS channels reached production |
| GCP design `6ddb112` → UI `947b8cf`, machinery `609bd68`, engine `cf92640`, 2026-11-12 | A feature prototype became several dedicated consumer surfaces |
| Outcome foundation `1730fda` / merge `ec66d82`, 2026-11-12 | Some downstream UI predates the shared foundation; it needs consolidation, not a claim it knowingly ignored a foundation already present |
| CMS `f5d0885`, 2026-11-10 | Hard-coded constraints existed independently and earlier |
| `designs/capability-composer/js/core.js:293,314,398,465` | Prototype copies pointer resolution, formatting, outcome resolution and block rendering |
| `designs/incident-operations/js/core.js:63,177,184,267,372,404,449` | Another prototype repeats them and explores timeline/relations/comparison; these are candidate primitives, not shipped product capabilities |
| `docs/capability-composer-plan.md`, section 6.1 | The plan explicitly calls for stylesheet snapshots, copied chrome/resolver behavior and lifting CSS, making copying a repeatable process |
| `scripts/design/sign-in-experience.mjs:4` | Existing better pattern: render the actual app with controlled fake API data |

The deeper issue is a design-to-production process that admits copied behavior without proving whether it is foundation or variability. Contract shape checks and import guards can all pass while the consumer owns progression. Future designs should exercise real primitives with contract-valid declarations; new primitive experiments must be admitted centrally before production reuse. The current production Composer's reuse demonstrates that consolidation is possible.

## Executable coverage and honest limits

The initial change adds **two observed target contracts**, registered in the existing manifest and boundary registry. `test/contracts/observed.test.js` stays unchanged. Observation adapters reuse the existing real-app crawl, contract examples and fake API. `test/helpers/consumer-continuity.js` only measures complete JSON equality locations; the schema's `minItems` decides acceptance. Program models are observed directly, not patched with expected authority.

| Requirement | Current enforcement | Remaining gap |
|---|---|---|
| Boundary registration, examples, source validation | Existing generic contract suite | Shape coverage is not ownership coverage |
| Nested outcome preservation | `consumer-outcome-continuity`, initially red; `workbench/retained-outcome` v1 keeps the exact JSON per run (2026-11-14) with 59,714-byte and 2,097,152-byte counterexamples in the crawl | Reference retrieval beyond the API's delivery bound; Composer continuity |
| Progression/assessment provenance | `consumer-program-authority`, initially red; since 2026-11-14 `consumer-decision-delivery` and `consumer-decision-cases` bind every claim to one delivered decision record | The estate's decision capability (Q7 is authored, not sent); estate origin is shown by delivery, not by the receipt's shape |
| Host transport stability (F08 addendum) | Independent `architecture/sfx-api-boundary` source and observed checks; permitted/exercised surfaces red | Migrate the old page adapter/fixtures; no invented endpoint may be admitted into the baseline |
| Supported declaration change without consumer release | Audit evidence of build coupling only | Generic measured before/after artifact receipt and runtime declaration delivery |
| Whole-experience compatibility | Existing primitive schema rejection only | Runtime negotiation and unsupported-feature observations |
| Domain sterility and independent semantics | Source review | Three independent cross-domain declarations and estate evaluation through one runner |
| Capability authoring (2026-11-14) | The `observed/authoring-*` contracts over contracted cases (grammar, validation v3 and its 182-case corpus, determinism, evidence, revisions, independence, verification, profile scope, local stability, transport v2) | Independence red for F08's advisory read on the run path; a live estate check is seen only on a real approved run |

There are no new per-domain unit tests, source-string bans, capability-name allowlists, xfails or green baselines. Adding another outcome contract to the existing crawl requires no new expectation code. Adding a new experience should extend declarative fixtures and the same generic observation mechanism. A genuinely new boundary may need an observation adapter; its rules still belong to schemas.

The two red contracts deliberately block the ordinary test/release gate until addressed. This is the owner's requested migration baseline. Do not delete them or mark them skipped to restore green. They are not evidence that all twelve invariants have executable coverage.

## Migration sequence

| Order | Work | Exit evidence |
|---|---|---|
| 1 | Preserve bounded structured outcomes through retention and every presentation surface | Continuity schema green on actual API/store/view observations, with explicit large/unavailable cases. **Built 2026-11-14** (`a36f8a1` and the `ac-co` follow-up `8de4ad8`); green or red as recorded in [governance](authoring-governance.md) |
| 2 | Transfer progression/assessment to estate decisions | Provenance schema green **and** evidence references verified against delivered estate decisions; completed-but-unfulfilled case cannot become answered. **Consumer side built 2026-11-14** (`0f4f32f`, `447149c`); the estate's decision capability (Q7) is authored and not sent |
| 3 | Establish admitted runtime experience/presentation/action declarations through the published Host API | Versioned declaration and compatibility contracts; unsupported feature yields explicit incompatibility; no invented API operation |
| 4 | Remove supported estate identities from consumer build inputs | Identity changes and lifecycle operations leave source/generated assets and consumer bundle unchanged |
| 5 | Consolidate downstream mappings and design prototypes onto shared primitives | One resolver/formatter/renderer path; presentation differences expressed by declarations; token/form derivation reused |
| 6 | Prove consumer stability across unrelated experiences | AKS/Spring, GKE and warehouse declarations pass one generic schema-driven runner with equal consumer digests, zero source/domain-branch/operation additions and independent estate outcomes |

Steps 1–2 can begin against known boundaries. Steps 3–4 depend on published estate authority and operations. Step 5 can proceed in parallel where it is purely presentation, but cannot substitute for steps 1–4. No credible calendar estimate follows from this audit alone; the main uncertainty is boundary availability and admitted ownership, not the volume of JSX/templates to change.

## Validation record

Before adding target observations, `node scripts/contracts/generate.mjs --check` passed and `node --test test/invariants/deps.test.js` passed all ten import checks. Local probes confirmed F02/F03.

Initial continuity/provenance validation on 2026-11-14, before the F08 addendum (F08 records its own affected-check results above):

| Command | Result |
|---|---|
| `node --test` (the `npm test` script) | 1,860 tests reported: 1,857 passed; the two new observed contracts failed, plus their parent test. Zero skipped or todo. No other failures. |
| `node scripts/contracts/generate.mjs --check` | Passed; generated artifacts remain current |
| `node node_modules/typescript/lib/tsc.js -p .` | Passed; direct equivalent of the typecheck script |
| `node scripts/contracts/compat.mjs --base HEAD --require-base` | Passed; 315 authored contracts checked; no existing version changed semantically |
| `git diff --check` | Passed |

The continuity failure reports empty exact-match lists for retained results and rendered Raw data. The provenance failure reports `next` without `authority` in an actual program model. The schemas also govern later observations, including done/answered claims; the generic suite reports the first violating observation per contract. An observer must produce at least one value or the generic suite fails, so an empty crawl cannot turn these targets green.

The local `npm` launcher could not find its installed CLI modules, so tests and typechecking used the script-equivalent direct commands above. The generic contract suite compiled the new schemas, validated their target examples and registry entries, and exercised the real server through HTTP. A small observer sanity check confirmed that reordered object keys match, while changed scalar types and reduced documents do not. No production behavior was changed to disguise the gaps.
