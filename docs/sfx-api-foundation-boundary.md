# sfx-api is a foundational invariant

**Decision: 2026-11-14.** The owner explicitly requires the consumer to keep sfx-api unchanged while estate declarations supply new reads and behaviors. This strengthens H1 from “API only” to “API only, with a stable Host boundary.” It applies to plans, policy schemas, production adapters, answer contracts and test fakes.

**2026-12-07:** authoring is the API capability catalogue's capabilities, admitted through the established admission operation like any other capability. No route is added for it, so this boundary holds ([the decision](authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores)).

The website consumes the established Host API. A feature does not authorize it to propose a new HTTP operation, invent its answer shape, implement an optional client, then ask sfx-api to make that invention real. Marking the operation “not published,” omitting it from shipped policy, or bumping the website policy schema version does not change that rule.

## What changes and what stays stable

| Stable foundation | Estate variability |
|---|---|
| Existing identity, admission, run observation, output and evidence transport | New capabilities that read the estate, identity data and providers under their authorized scope |
| Existing session, authorization, approval, idempotency and request/response validation | Capability inputs, outcomes, presentation and evidence declarations |
| Consumer rendering primitives and bounded evidence handling | Which incidents, conditions, rehearsals, advisories and offerings exist |

The consumer invokes approved declared capabilities through the established admission operation and reads their results through established run/output/evidence operations. The estate owns access to its data and providers; the consumer never connects directly to their databases or gains a generic unauthenticated proxy. A fresh capability execution requires the existing approval path. Viewing or polling a page must not silently admit a new run.

An existing authorized run can carry estate advisory evidence in its events/output. A fresh query after it has ended is another approved estate capability invocation if required, not a new `/advisory` endpoint. Result freshness and absence remain explicit. New capability declarations do not, by themselves, resolve the consumer's remaining generic-action and runtime-declaration gaps in the [audit](consumer-stability-audit.md).

## The reported incident failure

The supplied account says a later incident build introduced six consumer-invented API reads. This checkout is `fbd2d8f`, before that cited build; those six runtime operations are absent here. The incident plan does request them, and the earlier `readRunPage` precedent is present in the policy schema and test policy.

**Integration update, 2026-11-14:** preparing the authorized push to `main` merged `origin/main` at `1bd2ddf`. That brings the six incident adapters and their optional policy entries into this checkout. The preceding paragraph records the original inspection baseline; the independent boundary contract now rejects these entries as well as `readRunPage`. The implementation is retained as migration debt, while the corrected plan remains authoritative for the target boundary.

**Migration update, 2026-11-14 (`22fc42b`: the reads in `421785d`, the page in `cf1e452`):** the six incident operations and `readRunPage` are removed from `policy/sfx-api` (v6 permits exactly the fourteen established operations, none optional), from every test policy, and with their client (`src/sfx-api/operations.js`, the page read), their `external/sfx-api` answer contracts and the fake's endpoints. The adapters now consume estate capabilities through the existing transport: the incident surfaces render kept outcomes of approved estate query runs (`workbench/query-capture`), admitted through `admitRun` and read through the run reads, and offer nothing while no query capability is declared (the six are authored as estate units awaiting the owner's approval: incident-operations-plan.md 3.5); the person's advisory is the record their own run carries in its existing events and output; the review's Page tab retrieves the delivered page through the declared estate capability `read-retained-artifact`. At this commit the boundary's shipped, permitted and exercised checks all pass. `observed/consumer-outcome-continuity` and `observed/consumer-program-authority` remain red as the owner's migration baseline; the full suite's only other failure is their parent.

| Rejected consumer operation | Estate responsibility / established carrier |
|---|---|
| `readServiceConditions`, `/service-conditions` | Capability answering conditions/signals; run output |
| `readIncidents`, `/incidents` | Capability listing authorized incidents; run output |
| `readIncident`, `/incidents/{incidentId}` | Capability answering one authorized incident; run output |
| `readRehearsals`, `/rehearsals` | Capability listing scenarios/rehearsals; run output |
| `readRehearsal`, `/rehearsals/{rehearsalId}` | Capability answering one rehearsal; run output |
| `readRunAdvisory`, `/runs/{runId}/advisory` | Estate advisory facts in existing run events/output; an approved estate query when a fresh later answer is needed |

The incident plan now gives these estate-owned reads first-class entries beside the response circuit. Proposed capability names are discovery requests, not claims of admission or availability. U8 (delivered bytes) and U10 (offered services/providers) follow the same boundary. Their old transport proposals are recorded as migration debt, not accepted precedent.

## Independent JSON Schema enforcement

[`contracts/architecture/sfx-api-boundary.schema.json`](../contracts/architecture/sfx-api-boundary.schema.json) is independent of the policy it governs. It pins the consumer's established fourteen-operation subset by name, method, path and prefix. It does not claim that sfx-api has only fourteen operations.

The baseline uses the shipped website policy at `fbd2d8f`. All fourteen method/path pairs were checked against the **committed**, independently owned `sfx-api` interface at `f97bd66d201fae591f7f83f34772f7658cb457ea`, `sej/serve-api-request.sej.json`, `/transformations/2/expression/fields/result/fields/value/fields/interface/value/operations`. The website's earlier integration records provide the publication evidence; this check is not a new live availability certification. Uncommitted changes in the adjacent repository were excluded. CI needs no adjacent checkout or network call.

One schema governs three measurements:

1. **Shipped:** the actual configured consumer operations.
2. **Permitted:** every operation property allowed by `contracts/policy/sfx-api.schema.json`, including optional ones; the operation map must remain closed, without pattern-based additions. Missing literal method/path declarations fail rather than disappear.
3. **Exercised:** the effective policy passed to the real client in the existing API observation crawl, including fake-only operations.

`scripts/contracts/sources/sfx-api-boundary.mjs` only extracts those values. `test/contracts/contracts.test.js` and `test/contracts/observed.test.js` perform the existing generic validation. No test contains a list of the six incident names or bespoke rejection assertions. An unfamiliar seventh operation fails for the same reason. There are no skip/xfail exceptions.

The shipped surface passes. The permitted and exercised surfaces are intentionally red because they include `readRunPage`, whose `/runs/{runId}/page` route has no established authority. This is a real existing defect, not a deliberately injected failing fixture. Migrating that adapter and its fixtures is separate implementation work; deleting the boundary check or adding the fake path to its baseline is not a fix.

## Limits and change control

The check proves conformance of operation names, methods, paths, prefix and policy-schema closure at the observed boundary. Existing schemas continue to govern bodies, authorization and resource limits. It does not semantically parse prose plans, prove live upstream availability, or prevent an agent from editing the enforcement schema itself. Review must protect this independent foundation: a feature request or policy version bump is not authorization to widen it.

Using another already established Host operation requires independent Host-owned evidence and explicit authorization to revise this consumer baseline. A genuine change to sfx-api requires a separate architectural decision from its owner; no consumer plan can authorize it. Estate feature work must first exhaust the existing declaration/admission/evidence mechanism.

Validation results for this correction are recorded in the [consumer audit](consumer-stability-audit.md#f08--the-consumer-could-invent-the-api-that-its-tests-validated).
