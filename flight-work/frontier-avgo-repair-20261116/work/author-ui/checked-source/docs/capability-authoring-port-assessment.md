# Capability authoring: component port assessment

**Expanded governing requirement, 2026-11-14:** the [authoring-flight foundation](authoring-flight-foundation.md) protects the full generic authoring process, including deterministic flight-plan composition/control. Implement and qualify it in the consumer before declaring its executable form in the estate for autonomous OV3 operation. This component assessment and its historical port do not qualify that requirement. No SQL profile, mutable estate workflow or frontier-model operator defines the foundation.

**Decision date:** 2026-11-14. **Status:** source assessment and partial port, built on branch `authoring-port`; **the consumer-owned foundational invariant is not yet conformant**. The [historical as-built record](#as-built-2026-11-14) describes the port, not completion. The [conformance plan](authoring-conformance-plan.md) and [governance gates](authoring-governance.md) supersede its completion implications. No live estate qualification is claimed.

Source: `C:\lab\repos\sfx-platform\tools\capability-composition\components`, at platform revision `1b56b2a92592085f5d3e81bfa19891bb918081f0`. Website baseline: `85f30b06b6b91e023ff1f640e7371f4637025566`. Component paths and line numbers below refer to that source revision. The platform's governing `docs/sla/authoring-sla.md`, especially its authoring invariants, supplies the ownership and deterministic-construction requirements; the component README is implementation evidence, not governing authority.

## Decision

**Port the deterministic, contract-driven candidate-authoring mechanisms, with adaptation. Do not copy the component package wholesale.** The strongest extraction candidates are `feature.mjs`, `contracts.mjs` and `proof.mjs`. Parts of assembly, digest handling and draft preparation are also reusable after separating local construction from estate verification. None of those complete modules is ready to become the website's generic authoring foundation unchanged.

The source is generic across business subjects, but its assembled capability is tied to one execution profile: `sql-procedure-capability-scaffold.v1`. Its invariant four-operation sequence opens the vault, obtains the estate credential, opens the vault reference, then executes a SQL procedure. That is a profile implementation, not the universal authoring model. Moving it into JSON alone would not fix the ownership problem if the consumer still interpreted and executed that sequence.

The website owns the stable authoring foundation: generic construction, local schema evaluation, projection, revisions and evidence acceptance. These mechanisms must operate independently of mutable estate composition capabilities. The earlier statement that the foundation could remain in the runtime kernel is withdrawn. Compilation against estate declarations, executable compatibility, preflight, installation, admission and fulfillment remain decisions of their existing external owners; they do not control local draft availability.

The consumer's verification minimum cannot be loosened by producer schemas. Retain the exact execution-associated contract/profile revisions, bytes and digests. Request correlation without valid provenance and conformance is unverified, never bound/stale verification. Reusable profile definitions must be separate from candidate-scoped obligation results. Delivery qualification measures complete serialized admissions and actual forwarding, including projection expansion; no fixed allowance proves that all accepted documents fit. These are generic contractual obligations, enforced by the shared observations in the conformance plan.

## Foundational invariant to implement

> For a supported, versioned authoring grammar, the same generic mechanisms accept typed declarations, apply explicit edits, construct reproducible candidate artifacts, retain revisions and present diagnostics and evidence. Capability identity, business subject, provider and language enter as contracted data or references to declared profiles. They do not select bespoke consumer code. Local construction never confers execution, admission or fulfillment authority.

The grammar must separate these concerns:

| Concern | Stable mechanism | Permitted variability |
|---|---|---|
| Intent | Structured feature editing and serialization | Intent, outcome, inquiries and scenario descriptions |
| Contracts | Contract references, schema editing, supported vocabulary checks and validation results | Input/output schemas, versions and declared outcome variants |
| Mechanic | Artifact/reference editing and a declared profile reference | Source artifact, language, provider and binding references; no consumer execution of their contents |
| Proof | Typed case editing, revision binding and evidence presentation | Case inputs, expected outcomes, coverage obligations and estate-produced results |
| Candidate | Deterministic construction, immutable revisions, exact artifact digests and structured diagnostics | The declared content and its pinned inputs |
| Interaction | Shared input, edit, approval, submission and outcome primitives | Authorized action references and data supplied through established API operations |

Profile-specific restrictions belong to a versioned profile contract. For example, exactly three inquiries or one SQL procedure may be valid requirements of a particular admitted grammar/profile; neither should silently become a universal requirement for every future authoring experience. New business identities under supported grammar require no consumer release. A genuinely new generic primitive requires a deliberate foundation revision.

## Component-by-component boundary

| Source | What is worth porting | Required treatment |
|---|---|---|
| `feature.mjs:24`, `composeFeature` | Feature document, deterministic text derivation, diagnostics by authoring concern | **Adapt.** Move expressible rules into versioned schemas; derive form structure from supported contract data. Separate the current DSL grammar's naming and inquiry constraints from universal editor behavior. Remove dependence on SQL JSON semantics. |
| `contracts.mjs:41`, `composeContracts` | Input/output contract composition, explicit outcome variants, deterministic serialization | **Adapt.** Preserve the declared discriminator and versioned grammar; validate schemas with an established schema mechanism. Its handwritten object/closure/variant checks are not complete JSON Schema validation. Do not create a validator or identity enum for each capability in the consumer image. |
| `proof.mjs:35`, `composeProof` | Proof-case documents, typed expected values, case digests and diagnostic presentation | **Adapt.** Preserve this as proof *authoring*. Replace partial input validation; keep actual proof execution and its verdict external. Scalar expectations and case-count limits are current profile restrictions, not universal authoring laws. |
| `assemble.mjs:48`, `assembleCandidate` | Deterministic aggregation of typed parts, diagnostic collection, artifact/receipt association | **Extract only the local construction portion.** The function currently fixes SQL ports, reads the estate model and declarations, and invokes a compiler. Do not import that whole control flow. Consume authoritative verification results for the exact candidate separately. |
| `draft.mjs:26`, `composeDraft` | Immutable draft identity, source-digest binding, retention metadata and candidate/evidence association | **Adapt the draft model and pure checks.** Reuse website revision storage. Its `ready`/`RECORDABLE` decision depends on estate retention/model reads and SQL preflight. Do not let a local draft or supplied receipt declare itself executable. |
| `scaffold.mjs:9`, `composeScaffold` | The idea of selecting a declared template and producing an editable candidate | **Do not port the implementation.** It generates the SQL scaffold and a proof that checks only the outcome's `contractId`. A scaffold establishes an envelope, not fulfillment of the author's objective. |
| `scaffold-ports.mjs:4,11` | An example of a concrete profile, useful for qualification data | **Keep its behavior estate/kernel-side.** Fixed vault/credential/database providers, SQL statements, operation topology and timeout are not consumer foundation code or consumer execution policy. The website may edit/display declared references. |
| `mechanic.mjs:68,95`, `composeMechanic` | Source/reference editing and provenance fields | **Keep the SQL implementation external.** SQL source normalization, identifier rewriting, installed-definition cloning, token refusals and writer signature checks are profile/writer behavior. Do not transplant the denylist as a generic authoring safety rule. |
| `decompose.mjs:36,147` | Provenance-preserving import of an existing capability into an editable candidate | **Consume the result.** The implementation reads retained DSL, declaration lineage and installed definitions and checks the fixed scaffold with a compiler. Local import of an already delivered document is separate from reconstructing estate authority. |
| `clone.mjs:40` | Explicit identity mapping, source provenance and comparative evidence | **Consume authoritative derivation/fidelity results; retain ordinary local copy editing.** Do not port its SQL rewriting or its missing-document success behavior. An edited copy is a new unverified candidate until checked. |
| `estate-port.mjs:4,41` | The dependency-injection seam | **Port the separation, never the adapter.** It queries estate tables and `OBJECT_DEFINITION` directly. No database client, query callback or database-shaped substitute belongs in the website. |
| `engineering-change-objects.mjs:18` | Evidence of the SQL writer's one-object restriction | **Leave with that writer/profile.** This SQL object scanner is not a universal authoring primitive. |
| `sql-json.mjs:149,206,220` | Exact UTF-8 SHA-256 hashing where the artifact contract specifies it | **Extract narrowly or reuse existing hashing.** Do not port SQL's lax/truncated JSON values, trailing-space/collation comparisons, column truncation or SQL exceptions into generic JSON authoring. Preserve old artifact bytes when checking old receipts. |
| `index.mjs` | Inventory of the current package | **Do not import or copy as the consumer entry point.** It re-exports the estate adapter, SQL writer logic and profile-specific orchestration along with the pure parts. |
| `tests/` | Retained examples, parity evidence and negative cases as source material | **Reuse qualified data, not the test architecture or compiler stand-in.** Govern the website port through its existing manifest/registry-driven schema suite. |

The smallest useful port is therefore three adapted authoring parts plus a generic candidate envelope, using the website's existing revision and rendering infrastructure. Source artifacts and profile references can be edited as data from the outset; supporting those fields does not require importing a SQL writer, compiler or new API endpoint.

## Defects and assumptions that must not cross the boundary

### P01 — Structural checks currently masquerade as contract validation

`proof.mjs:55` checks required input keys and, when closed, undeclared keys. It does not evaluate property types, bounds, nested constraints or other schema keywords. An offline probe supplied an input schema requiring integer `count` with minimum 1 and a proof input `{ "count": "not-an-integer" }`. `composeProof` returned `COMPOSED` with no diagnostics.

`contracts.mjs:25` likewise recognizes an object schema and selected constraints; it does not establish that the supplied document is a valid schema in a supported dialect. Schema-shaped data and a `contractId` are insufficient. Fixed consumer envelopes should use the existing generated validators. Variable estate schemas need a supported, generic validation boundary; unsupported vocabulary must be explicit, never silently ignored.

The website currently compiles registered schemas at development time using Ajv and ships dependency-free validators. That is reusable for the **stable authoring grammar**, but generating a new consumer validator for every newly declared capability would violate lifecycle independence. Before implementing full variable-schema validation, establish either a conformant generic foundation mechanism within the website's runtime constraints or authoritative validation through an existing authorized estate capability. Local field assistance must not claim full validation in the meantime.

### P02 — Missing clone evidence can still produce success

`clone.mjs:88` compiles the mapped source and target; at line 103 it compares sections only if both documents exist. With a composed candidate and no other diagnostic, an empty comparison still leads to `COMPOSED` at line 109. The source README explicitly records this retained weakness.

An offline probe used the existing clone fixture and document-compiler stand-in for decomposition and candidate assembly, then returned `{ "status": "COMPILED" }` for the two fidelity calls. The result was `COMPOSED`, no diagnostics and no fidelity evidence. The port's evidence contract must require complete, candidate-bound comparison evidence before any equivalence claim. A compiler status alone is insufficient.

### P03 — Receipt matching is necessary, but is not receipt provenance

`draft.mjs:48` recomputes the DSL and procedure-source digests, a useful mechanism. At lines 59–66 it accepts preflight information from the supplied request and checks disposition, source digest and one ledger object. It also checks estate retention. That function does not itself establish the origin of the supplied preflight receipt. This is a missing trust boundary for a consumer port, not a claim that its intended upstream caller is compromised.

Keep exact artifact matching; resolve evidence against actual authorized delivery, run/revision identity and retained provenance before presenting readiness. A copied `owner: estate`, `COMPILED`, `APPLIED_AND_ROLLED_BACK` or `RECORDABLE` field grants no authority.

### P04 — SQL parity is not the generic JSON contract

The source intentionally preserves raw JSON text for some digests, case-insensitive comparisons, SQL value limits and truncation (`sql-json.mjs`, component README). The website's `canonicalJson` sorts object keys and `canonicalCandidate` deliberately excludes layout and selected provenance. These are different digest domains. Reusing the SHA-256 algorithm does not make their digests interchangeable.

Specify the serialization/version and exact bytes or canonical structure covered by each artifact digest. Keep source-artifact digests, local candidate digests and evidence references distinct. Changing serialization requires a versioned transition; reformatting a retained artifact must not preserve a claim that an old receipt verifies it.

### P05 — Passing parity tests does not establish authoring authority

The existing component test suite passed during this assessment. It replays retained compiler receipts and uses `tests/document-compiler.mjs` as a stand-in; it is useful evidence of procedure parity. Both P01 and P02 reproduced despite that passing suite. The source README also identifies outstanding compiler/writer work. These are source-qualification limits, not evidence that a live capability is unavailable. No live admission, preflight or provider operation was attempted in this assessment.

## Reuse already present in sfx-website

| Existing foundation | Use in the port | Gap to address |
|---|---|---|
| `src/lib/composition.js` | Immutable edits, candidate canonicalization, digests, layout separation and stale-check handling | Its candidate is a graph of already declared capability cards and bindings. It is not the feature/contracts/mechanic/proof document for authoring a new capability. Reuse the mechanisms without conflating those two contracts. |
| `src/server/workbench/compositions.js`, `compose-store.js`, `contracts/workbench/composition*.schema.json` | Principal ownership, conditional writes, retained revisions and validated storage | Introduce a versioned authoring document boundary instead of adding uncontracted fields to the existing graph candidate. |
| `src/lib/composition-proposal.js` | Explicit application of edits to the candidate revision they target | `composition-change-proposal.v1` remains a provisional website dialect (audit F06, Composer U34). It cannot become the estate's admission or authoring authority merely by reuse. |
| `src/lib/outcome.js`, `src/lib/outcome-view.js`, `src/views/workbench/outcome.js` | Shared structured outcome classification, binding and rendering | Preserve complete diagnostics, verification status, provenance and evidence; no authoring-specific answer renderer for each capability. |
| `contracts/manifest.json`, `contracts/boundaries.json`, `scripts/contracts/generate.mjs`, `test/contracts/observed.test.js` | Versioned constraints, generated validators and generic observation-based enforcement | Authoring portability and evidence observations are not implemented yet. Current continuity/API boundary checks cover only part of this target. |

The gaps are consequently structural, not a missing GCP form: a generic authoring document, a supported variable-schema boundary, declared profile/action references, exact evidence association and measured portability are still needed. Existing graph editing, storage and outcome mechanisms should survive that work.

## Contract-driven qualification of the port

Use the existing generic suite. Fixed input/output contracts belong in `contracts/`, are registered in the manifest and boundaries registry, and generate validators through the existing generator. Shared observed contracts govern all authoring cases. The following are **proposed observations, not implemented tests**:

| Shared observation | Schema-governed requirement | Measurement supplied by the generic driver |
|---|---|---|
| Supported authoring grammar | Explicit grammar/profile version; complete or explicit unsupported result; no success after silently dropping a field/keyword | Actual submitted document, supported-feature result and retained/output document from the real path |
| Validation fidelity | A candidate cannot claim input-contract validation when independently evaluated schema errors exist | Generic schema evaluation of the declared examples and actual validation output, preserving errors and schema identities |
| Deterministic construction | Identical versioned inputs produce identical semantic artifacts; a layout-only edit preserves the semantic digest | Actual input/artifact digests from repeated construction and generic edits; timestamps and local IDs accounted for by the declared digest domain |
| Evidence completeness and binding | Readiness/equivalence claims require verified evidence for the exact candidate revision and required obligations | Delivered receipts, their authoritative readbacks, missing/mismatched references and measured comparison results; catches P02/P03 |
| Revision preservation | Edits create new revisions, retain earlier artifacts and expose prior verification as stale when its subject changes | Before/after storage records and their evidence associations |
| Consumer independence | Supported new identities/profiles need zero consumer source changes and zero API surface additions; consumer bundle unchanged | Measured source/build/API differences before and after declaration changes; never author-supplied zero counters |

Schema examples and a shared case-document contract should supply variation and expected classifications. The driver performs bounded generic operations and records facts; schemas decide acceptance. Do not add `gcp-authoring.test.js`, a separate assertion for each defect, an identity allowlist or a second architecture test runner. A schema cannot calculate a cryptographic digest or prove receipt origin by itself: the shared measurement adapter performs those operations and supplies the facts for schema validation. Do not replace such measurements with self-reported booleans.

Start with ordinary positive and adversarial data: unrelated business subjects, changed capability identity, wrong nested input types, unknown grammar/profile, missing compiler documents, stale/mismatched receipts, a changed source artifact and interrupted verification. Cases exercise the same mechanisms. Where they expose an existing violation, observations must be red without skips or expected-failure wrappers; absent observations must also fail. Do not assume every port target is already covered by the current consumer-stability tests.

## Implementation sequence and exit criteria

1. **Establish the contracts first.** Define the local authoring document separately from admitted capability authority. Pin supported grammar/digest semantics, profile references, draft/review states and diagnostics. Reuse actual published estate contracts where they cross ownership boundaries; do not present a website-invented schema as an established estate contract.
2. **Add shared, initially red observations.** Register them in the existing suite and drive the actual consumer path. Keep unrelated-domain variation and adverse cases in contracted data. Record missing coverage honestly.
3. **Extract the pure authoring slice.** Adapt feature, contract and proof editing/composition, reuse revision storage and shared outcome views, and keep profile mechanics out of consumer code. Preserve provenance of the extracted source; introduce no runtime import of the sibling repository.
4. **Connect verification through existing authorized operations.** Resolve current admitted capabilities and their input/outcome contracts, preserving session, explicit approval and idempotency boundaries. Opening a view must not trigger an implicit verification run. Missing integration is a verification task, not permission to invent an HTTP read or fake an authoritative result.
5. **Qualify once across unrelated declarations.** Require full validation, deterministic artifacts, retained revisions, complete candidate-bound evidence and measured consumer/API independence. Historical parity fixtures remain supporting evidence; live authority and actual fulfillment require their own receipts.

This assessment establishes the port boundary. It does not establish a completed, enforced authoring invariant. Completion requires the shared contracts and observations above to govern a working path, with the identified defects refused and supported capability variation introduced through data.

## As built (2026-11-14)

**Review correction:** the [authoring governance gates](authoring-governance.md) supersede any implication below that this is a completed foundation. The review reproduced incompatible proof requests and incorrect call/result association, and adds shared contract observations for transport coverage, producer contracts, profile obligations and missing fidelity evidence. The implementation and its qualification evidence must be distinguished.

The implementation sequence above, built on branch `authoring-port` from `main` at `8cdb68e`. Capability drafts live in the workbench at `/admin/workbench/author` (role `workbench`, a SideFX identity), beside the Capability Composer.

| Step | Built | Where |
|---|---|---|
| 1. Contracts first | Grammar `sidefx-capability-authoring` v1: the authoring document (feature, contracts, mechanic, proof, a profile reference), the candidate, 26 diagnostic codes, checks and evidence, and the two digest domains (`canonical-json.v1`, `utf8-text.v1`). Stored drafts and immutable revisions; twelve posts; the drafts' query, copy and view data; the supported declared-schema vocabulary | `contracts/workbench/authoring-defs`, `authoring-document`, `authoring-draft`, `authoring-revision`, `authoring/vocabulary`, `author-view`, `input/author-*`; `query/workbench-author`; `content/workbench-author`; `policy/workbench` v7 `authoring`; `page-context` v15 |
| 2. Shared observations | The six observations of the table above, each an observed contract; one generic driver; contracted case documents | `contracts/observed/authoring-{grammar,validation,determinism,evidence,revisions,independence}`; `contracts/workbench/authoring-case`; `test/fixtures/authoring-cases/`; `test/helpers/workbench-author.js`, `authoring-measure.js` |
| 3. The pure slice | Feature, contracts and proof adapted (`featureText`, `discriminatorOf`, complete input validation), deterministic construction, request projection, evidence binding; the declared-schema evaluator; the drafts' store, service, routes and views on the website's own revision storage and the shared outcome card | `src/lib/authoring.js`, `src/lib/json-schema.js`; `src/server/workbench/authoring-store.js`, `authoring.js`, `authoring-admin.js`; `src/views/workbench/author.js`, `src/views/pages/workbench-author*.js`; `public/css/workbench-author.css` |
| 4. Verification through existing operations | A check is an OV3 turn proposed in the person's own conversation, carrying the concern's exact request text; only their approval there admits it (W1, W2). Its evidence is the estate capability's own result, read once through `readRunOutput` with their bearer and kept with the check, and bound only when the estate's record shows its call received exactly that request text | `authoring.js` `ask`, `checksOf`; `src/lib/authoring.js` `requestOf`, `bindingOf`, `evidenceState` |
| 5. Qualification across unrelated declarations | Four stored declarations and a copy under a new identity, four business subjects, three profiles, through one consumer path; the consumer artifact measured before and after | `observed/authoring-independence` |

**Why the evidence binds by request text.** A GET-only read of the estate on 2026-11-14 (the installed CLI's session; nothing admitted) found the five composition capabilities declared (`analysis-capability-composition-feature`, `-contracts`, `-proof`, `-draft`, `-clone`). Each declares a request contract of one shape, `{input: string, estate_model_pk?: integer}`, and a result contract `{contractId, capabilityId, status, rowCount, rows}`. The request is the text the estate reads. So the website makes each concern's request text deterministically (`canonical-json.v1` of the capability id and that concern's part) and binds the estate's answer to the candidate only when the run's own record shows its call received exactly that text. The consumer pins no capability identity: OV3 chooses the capability, and the evidence names the capability that answered, as data.

**The defects, as built.**

| | Treatment |
|---|---|
| P01 | A declared schema is held to the supported vocabulary's contract (its generated validator). A supported schema is evaluated completely, at runtime, by `src/lib/json-schema.js`, in a vm context with the policy's time bound (`authoring.evaluationMs`). A pattern cannot hang the server, and past the bound the cases are `unavailable`. A case is `valid` or `invalid` only against a supported schema that compiles; otherwise it is `unvalidated`, and the diagnostics name each unsupported keyword. `observed/authoring-validation` holds the evaluator to Ajv on every case, including the wrong top-level and nested types. |
| P02 | No equivalence claim can be made: the view contract has no member for one, and a copy carries no check. A clone-shaped answer with empty fidelity documents is drawn as the estate's answer about this candidate, verbatim, and nothing more. |
| P03 | A receipt cannot be supplied. The grammar is closed, so an imported document carrying an owner, a disposition or a status is refused with its pointer. Evidence comes only from the person's own approved run, read through the established operation, with the exact request text. An answer about another input is `unbound`, and one about an earlier revision is `stale`. |
| P04 | Digest domains are named per artifact. A source artifact is digested over its exact bytes and never normalized. The candidate's digest covers the document only (not the title, ids, times, origin or checks), so a rename keeps it. |
| P05 | The source's parity suite is not used. The observations above are this port's qualification. |

**Historical port results, superseded as acceptance evidence.** The original crawl recorded 7 grammar, 9 validation, 4 determinism, 9 evidence and 14 revision observations, plus 1 independence observation. At that point only independence failed, for F08's consumer-invented advisory read. Later review exposed incomplete validation, incorrect result correlation, missing verification and profile scope, and incomplete transport; the original passing observations did not establish the foundation. The expanded contracts in [authoring governance](authoring-governance.md) now expose those gaps. Its verified result is the current qualification record.

**Unresolved acceptance gaps (not completion exceptions).**

- Superseded 2026-11-14 (`6f4e9fa`): a check no longer carries its request inside OV3's objective. The exact request is the turn's attachment, bounded by `attachmentMaxBytes` and `admissionMaxBytes`; a request past them is refused, never cut.
- Whether OV3 sends the request text unchanged is only seen on a real run. When it does not, the evidence is `unbound` and is never attributed to the candidate.
- Readiness and admission stay the estate's. A profile's required obligations are not known to the consumer, and nothing here claims them.
- No guard was added or extended. The drafts' posts go through the same workbench post pipeline (same-origin, content type, body limit, a token bound to the viewer, the intent's input contract) as every other workbench post. Naming them in G3, G7, G11 and G12 would extend guards, which `docs/testing.md` rule 5 reserves for the owner's approval.

### As built after the conformance build (2026-11-14)

The [conformance plan](authoring-conformance-plan.md) was built on `authoring-conformance` (integration tip `249334b`, with the evaluator and outcome-retention follow-ups). This record's gaps are addressed as follows; nothing here claims full consumer conformance, a deployment or a push.

| Gap | As built |
|---|---|
| Kernel-location statement | Withdrawn; the foundation is the consumer's. Ring 0 modules `src/lib/authoring-evidence.js`, `authoring-projection.js`, `authoring-profile.js`, `admission-body.js`; server `authoring-evidence.js`, `authoring-requests.js`, `authoring-profiles.js` |
| P01 validation | The consumer's own evaluator, written from the Draft 2020-12 specification (the adapted Ajv code was discarded as an architectural dependency); qualified by `policy/authoring-evaluation` v1, `observed/authoring-validation` v3 and a 182-case corpus, reference `@hyperjump/json-schema` |
| Final-call correlation, verification | The final call's input, structured payloads canonical; the consumer minimum; snapshots pinned to the execution |
| Profiles | Reusable definitions in `authoring-profiles`; assessments bound to candidate, request and run |
| Requests | One data-only projection; grammar forms as data; a form pinned per check |
| Delivery | The exact request is the turn's attachment; budgets `attachmentMaxBytes` 262,144 and `admissionMaxBytes` 589,824; release script `scripts/records/authoring-transport.mjs`. The first live run recorded `qualified: false` (plan section 6.6) |
