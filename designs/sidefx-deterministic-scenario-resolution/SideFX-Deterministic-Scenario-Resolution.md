# Deterministic scenario resolution in SideFX

**Proposed product decision · 21 December 2026**  
Based on [sfx-platform at 6f74cd01](https://github.com/BPMSoftwareSolutions/sfx-platform/commit/6f74cd01a3070a4b7ced1f6dbafcc5ac37e09961). The accompanying qualification is offline. No deployment, publication or activation is implied.

## The decision

A feature declares the behavior that a consumer may rely on. A scenario is the unit of obligation within that feature. For every supported conversion, SideFX must be able to show the declaration or rule that connects each scenario to its implementation. If that connection cannot be established, SideFX retains the implementation and reports the specific missing fact.

**One Input contract → one Event with one obligation → one Outcome contract with identifiable variants.** One Event can span files, operations, callbacks and time. One operation can be reused by several Events. A fixture is an example of a variant. A verifier can derive multiple proof obligations for one scenario.

This guarantees that every project gets an honest result. It cannot guarantee that arbitrary source contains a uniquely recoverable business ontology. The same five add controls could be governed together, or the container control could require separate authorization and audit evidence. Neither a call graph nor a finite test sample resolves that policy question.

## What to reuse

- [The product contract](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/6f74cd01a3070a4b7ced1f6dbafcc5ac37e09961/docs/sla/product-contract.md#canonical-request-and-feature-lifecycle) already defines the scenario invariant and retained feature lifecycle.
- [Project scenarios](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/6f74cd01a3070a4b7ced1f6dbafcc5ac37e09961/docs/frontend-kernel/project-scenarios.md#the-agents-proposal) already defines the board, review and fixture process. Its proposal section still assigns event grouping to a model. Change that assignment.
- [The canonical feature spec](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/6f74cd01a3070a4b7ced1f6dbafcc5ac37e09961/live-circuit/circuit/sej/contracts/feature-spec.schema.json) carries intent, input fields, event, outcomes, providers, scenario examples and service levels. [The feature projector](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/6f74cd01a3070a4b7ced1f6dbafcc5ac37e09961/live-circuit/circuit/sej/js/feature.js) already projects Gherkin and telemetry. The spec's Given/When/Then text alone cannot settle typed boundaries.
- [The project scenario schema](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/6f74cd01a3070a4b7ced1f6dbafcc5ac37e09961/live-circuit/circuit/agent/frontend/contracts/project-scenarios.schema.json) carries board data, step ranges, variants and fixtures. Keep this projection. Its schema is closed and requires at least one scenario. Return an unresolved result outside this document when there are none.

## The six feature responsibilities

| Facet | Required semantic data | What the resolver checks |
| --- | --- | --- |
| Identity and scope | Namespace, feature and obligation IDs, ownership, version, lifecycle, selected revision | Exact owner and eligible revision. Keep draft, active, deprecated and retired separate from the spec's proposed, approved, built and proven maturity and from project acceptance. |
| Intent and scenarios | Consumer, declared purpose, one stable obligation ID per independent promise, Event ID, typed product | Identify which demand creates an obligation and what settles it. Keep descriptive text out of matching. |
| Contracts and interfaces | Strict schema references by revision, preconditions, invariants, allowed state changes and a predicate per outcome variant | Check request mapping, frame conditions, and product compatibility. Multiple matching outcomes mean ambiguity. No match means a breach if evidence is complete, or unknown if evidence is missing. |
| Policies and constraints | Actor scope, permissions, effect restrictions, data handling, budgets, deadlines, retry and idempotency policy | Resolve applicable rules explicitly. A shared provider or matching output shape cannot override a policy conflict. Separate availability of an implementation from authority to use it. |
| Bindings and embodiment | Trigger, invocation or continuation role, correlation key, operation order or dependencies, effect boundaries, source and provider revisions | Bind to exact content and distinguish callback registration from execution. Retain per-call-site links when a helper is shared. |
| Observability and evidence | Observable state and effects, classified probes, variant fixtures, verifier version, receipts and evidence validity | Determine which variant occurred, which scope was tested and which claims remain unsupported. Keep semantic fulfillment distinct from technical completion. |

Keep references to existing estate declarations together in a revision-bound resolution record. Do not maintain a second editable copy of the feature in the IDE. In particular, the feature schema permits a null outcome classification, while the board can express a refusal. Carry the explicit mapping by outcome ID. Never interpret every null classification as refusal.

## The resolution procedure

### 1. Freeze inputs and admit facts

Use the selected revision of the source, linked SEJ, language mappings, applicable feature declarations and policies, provider bindings, canonicalization and rule set. If observation is required, record the fixture definitions and exact evidence used. Separate case-specific timestamps and execution IDs from stable semantic output. Keep each as provenance.

The existing language reader emits facts about entry points, parameters, guards, normal and exceptional exits, state access and effects. Normalize these across languages. Distinguish public entry, support call, registration, continuation, terminal result and observation. Calls create implementation edges. Only a declared product-to-input handoff creates an OA4 semantic route. Dynamic dispatch, opaque dependencies and missing effect descriptions remain explicitly unresolved.

### 2. Locate independently enforceable obligations

Start at the admitted external demand and follow data, control and effect dependencies to its declared result. Work backward from the required evidence to identify which operations contribute. Keep exception, cancellation, compensation and no-change paths. Include required side effects even if their values do not feed the returned object. Account for unrelated effects as findings. A return statement alone cannot close the obligation.

| Case | Decision |
| --- | --- |
| Several entry points share the same authorized obligation, parameter mapping, product and policy | One scenario with distinct trigger bindings. |
| One handler discharges two independently requested or independently settled obligations | Separate scenarios. Record the typed product handoff if one is declared. |
| Several checks and effects are jointly required to satisfy one atomic promise | Operations of the same Event. Do not create a scenario per effect. |
| Down, move, release and cancellation describe one placement | One gesture instance correlated by page, pointer and gesture generation. Repeated moves remain visits. |
| A command accepts work and a later signal delivers the product | Resolve the promised boundary. Acceptance closes only a promise of acceptance. Fulfillment needs correlated evidence. Independently contracted completion may be a second scenario. |
| An implementation is shared across obligations | Preserve its identity and attach each use to its owning operation. Deduplicate inventory, preserve caller context. |
| A match depends on guessing ownership, a missing annotation or policy | Show the missing fact, affected entry and candidate obligations. Leave it unresolved. |

### 3. Make matching deterministic

Treat each applicable rule as satisfied, contradicted or unknown for the supplied facts. Match the scope, typed demand and Event role, product, policies, required and permitted effects, and required observations. A potentially applicable rule with missing material evidence remains unknown.

1. Resolve a selected accepted binding first. If contradicted, keep its identity, record a conflict and prevent silent reassignment. If evidence is stale, require rebinding and a fresh check before carrying a verification claim forward.
2. With no accepted binding, propose a match only when exactly one distinct applicable obligation is satisfied and no competing candidate remains unknown. Deduplicate only by a verified common identity. Duplicate declarations with incompatible content are invalid.
3. Multiple matches produce an ambiguity with all candidate identities. No matching rule and incomplete evidence are different conditions. Neither is an invitation to choose the first, highest-scoring or most similar name.
4. Group matched entries by the declared obligation and compatible contract revisions. Keep the stable identity separate from versions. Under a given version each independently settled public obligation has its own Input, Event and Outcome. Repeated invocations never create new definitions.
5. Emit unassigned ranges and unresolved relationships, including reasons. Check that each step is assigned at least once or explicitly unassigned, never both. Count unique steps separately from references.

Only the existing acceptance process makes a project proposal declared. A draft rule cannot admit a capability, grant a permission or make a feature active. A person can supply one missing fact by selecting an existing obligation or declaring a new one. Retain that fact by scope and revision so later conversions can reuse it.

### 4. Keep the boundaries stable

Use the stable feature and obligation IDs as the durable identity. Record separate digests for the semantic contract and for the implementation binding. A pure helper refactor must preserve semantic identity. A moved callback requires a fresh implementation binding. A changed invariant requires review of the governing contract. A changed implementation that violates an unchanged contract is a counterexample. Never rewrite the expected result to match the code under review.

The same normalized inputs and rule versions must produce byte-identical semantic output. Sort sets by stable IDs, preserve meaningful order and reject contradictory definitions. Version the encoding and normalizer. Pin the complete linked page revision from the platform. The export byte digest and a digest over only its modules are different facts.

### 5. Keep proof independent

A valid invocation has an admitted precondition and invariant. For an observed terminal state, the invariant must still hold, exactly one allowed outcome predicate must hold and every obligatory effect must be accounted for. For each fixture check the relevant unchanged state as well as what changed. A refusal that matches its predicate is evidence of proper refusal. It never contributes a success to the fulfillment metric.

Use separate evidence for discovery and verification. If an assertion comes from a contract, retain that source. If examples suggested a candidate, confirm it with independently specified expectations and additional inputs. Whole-domain claims require an appropriate proof or explicit finite coverage. No finite sample certifies arbitrary business intent.

## What the editor demonstrates

The qualification uses one draft feature, an authored request binding and a controlled local page profile. It does not read the prior seven-scenario proposal. The matching step observes each of the seven controls on three starting states without using the control label. A separate check verifies that the kind created really is the kind requested. Button text is a locator in the example. Production adapters should prefer a stable public action identity.

| Initial state | Required observation for the addition profile |
| --- | --- |
| 63 items, idle | Exactly one fresh identity of the requested kind, selected, with the existing items preserved apart from selection. |
| 64 items, idle | The full drawing snapshot is unchanged and the capacity caption is visible. |
| Active drag | Item records and graphic attributes are unchanged. Snapshot capture remains refused. |

Five controls fit this profile. Move right and Paint it red do not. The five controls map to one proposed scenario with four operations. Its static scope covers 213 of 778 step declarations. The other 565 are explicitly outside this example. Coverage of this slice says nothing about the correctness of unrelated features.

**The probe matters.** Adding Circle 64 involved 18 source completions for the click plus 65 for the subsequent snapshot probe. The full-drawing case involved 3 for the click and 65 for the probe. In both cases the callback reported `RETURNED`. [The fixture runner](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/6f74cd01a3070a4b7ced1f6dbafcc5ac37e09961/live-circuit/circuit/kernel/js/project-page.js) reads the after-probes before copying its list of completions. Split setup, before-probe, Event and after-probe in the recording. Use causal identities for asynchronous work. Elapsed time windows alone cannot establish ownership.

**The binding matters.** Changing only the threshold from 64 to 65 in an isolated copy left the narrow SEJ source index unchanged. All named ranges still resolved against the changed copy. The reader correctly reported a different revision. The new code added item 65, violating the unchanged contract. Names alone cannot revalidate behavior.

## Change sequence for sfx-platform

1. **Contract and catalogue.** Revise the proposal section in `docs/frontend-kernel/project-scenarios.md` and the corresponding feature cases. Keep the existing `propose-project-scenarios` command. Resolve feature, policy and rule references through declarations. Return the semantic result, assignment reasons and evidence links alongside the existing project document. Keep selection, publication and activation separate.
2. **Reader facts.** Use `read-code-into-circuit` and the applicable mapping authority. Extend their declared output where typed facts are missing. [The current request](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/6f74cd01a3070a4b7ced1f6dbafcc5ac37e09961/live-circuit/circuit/agent/js/page.js) includes source files and an SEJ index of names, input names, providers and outcome IDs. Resolve the full linked facts by digest. Do not require every client to reconstruct expressions or parse every language.
3. **Project and evidence.** Keep the pure [scenario reader](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/6f74cd01a3070a4b7ced1f6dbafcc5ac37e09961/live-circuit/circuit/agent/js/scenarios.js) and shared verifier. Add content-based binding checks and an exhaustive assignment check. In the UI preserve accepted identities and their previous revision when proposals merge. Reject a late result for a different revision, even in the same project. Never relabel old evidence with the new digest.
4. **Presentation.** Open OA5 on a scenario when present. With no resolved scenarios show an explicit review of remaining obligations, trigger candidates and unsupported behavior. Keep All circuits available on demand. Preserve the Event-to-operation drill-down. A model may suggest wording only after identity, boundaries, claims and bindings are fixed. Disabling every model must produce identical semantic results.
5. **Qualification.** Compare original and converted artifacts on identical inputs, dependencies and ordered effects before authorizing replacement. Exercise callback movement, helper extraction, different framework adapters, refusals, cancellations, stale evidence, async handoffs and a deliberately changed business rule. Require independently checked behavior and no unresolved required effects in the migration scope. An incomplete import remains inspectable.

This design adds no service, language-specific business logic in a kernel or new execution authority. The qualification code is a test of the rule and existing projections. Production business rules belong in declarations. The estate owns declarations, the identity database owns run evidence, and the platform consumes the governed results.
