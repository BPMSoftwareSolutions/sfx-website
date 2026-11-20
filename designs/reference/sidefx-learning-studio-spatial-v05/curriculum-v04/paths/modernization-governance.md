# Modernization & Architecture Governance

**Status:** 12 lesson briefs; not completed interactive courseware.
**Audience:** Senior and principal engineers and technical leads

## Prerequisites

- Can describe one business obligation independently of technology

## Modules and instructional obligations

### M01 — Incremental modernization

**Mechanisms:** Strangler seams, schema compatibility, dual-read/shadow testing.  
**Principal competencies:** PE-01, PE-05, PE-07.  
**Why product teams benefit:** Modernize expensive responsibilities without stranding existing systems or creating a large irreversible rewrite.

**M01.1 · Keep the useful legacy system** — What is the smallest boundary worth changing?

- Investigation: Inventory an existing ERP settlement read, its consumers and contractual obligations. Compare preserve, wrap, replace and retire.
- Counterexample: A modernization program starts by replacing every service, before understanding its contracts.
- Evidence: An ADR naming the smallest justified change and the functionality that stays intact.

**M01.2 · Compare before switching** — How can the new read prove compatibility with the old?

- Investigation: Run a representative corpus through both implementations, including bad and incomplete records.
- Counterexample: Average output matches but rare end-of-month cases diverge.
- Evidence: Diff report separating approved variance, defects and unknowns.

**M01.3 · Cut over without losing rollback** — When does a one-way schema change close the escape route?

- Investigation: Plan expand/contract migrations, traffic switches and ownership transfer as separate gates.
- Counterexample: Old binaries can no longer read a schema after deployment rollback.
- Evidence: A tested cutover and rollback decision with an irreversible step called out.

### M02 — Contract and supply-chain governance

**Mechanisms:** Schema/version, SBOM, signatures, provenance, exception decisions.  
**Principal competencies:** PE-01, PE-03, PE-05, PE-07.  
**Why product teams benefit:** Make standards measurable and reviewable without creating a queue for every product change.

**M02.1 · Do tests define the contract?** — What is the difference between a requirement and evidence that it holds?

- Investigation: Compare a schema, tests, runtime observations and an ADR; identify the owner and change protocol for each.
- Counterexample: A green happy-path test is used to justify an undocumented contract change.
- Evidence: A contract/evidence separation report and an explicit unsupported claim.

**M02.2 · Can the team trust a build?** — What does an SBOM or artifact signature establish, and what does it not?

- Investigation: Trace source revision, dependencies, build workflow, artifact identity and deployment from a synthetic release receipt.
- Counterexample: A signed artifact is assumed to be vulnerability-free.
- Evidence: A supply-chain graph with policy checks and remaining security gaps.

**M02.3 · Handle exceptions without hidden drift** — How should an urgent security exception expire?

- Investigation: Create a time-bound exception with owner, reason, compensating controls and reassessment trigger.
- Counterexample: Temporary broad network access survives for years because nobody owns removal.
- Evidence: An exception record plus an automated overdue test.

### M03 — Platform products and team autonomy

**Mechanisms:** Golden paths, supported templates, developer experience, platform economics.  
**Principal competencies:** PE-01, PE-05, PE-06, PE-07.  
**Why product teams benefit:** Reduce repeat work and cross-team waiting while retaining freedom for legitimate domain differences.

**M03.1 · Make the next service cheaper** — Which decisions can the platform responsibly own?

- Investigation: Compare onboarding journeys before and after shared identity, logging, deployment and test contracts.
- Counterexample: A golden path adds six approvals to perform a simple deployment.
- Evidence: A before/after task inventory and measured or explicitly hypothetical wait-time savings.

**M03.2 · Support variation instead of forcing sameness** — When does a team need a new platform primitive?

- Investigation: Classify a change as configuration, domain meaning, provider binding or genuinely new mechanic.
- Counterexample: A platform team adds one-off code every time a product team needs a new report field.
- Evidence: A decision tree and three examples with distinct owners.

**M03.3 · Measure cognitive load and delivery outcomes** — What evidence would show the platform actually helps?

- Investigation: Choose adoption, support contacts, repeated work, lead time, change failure rate and developer survey metrics without conflating them.
- Counterexample: The platform boasts more features while teams need more help to ship.
- Evidence: An evaluation plan with baseline, sample size and confounding factors.

### M04 — Capability sovereignty and evidence

**Mechanisms:** Meaning/provider boundaries, change review, cross-apply and receipts.  
**Principal competencies:** PE-01, PE-02, PE-05, PE-06, PE-07.  
**Why product teams benefit:** Keep organizational capability meaning stable as libraries, languages, runtimes and suppliers evolve.

**M04.1 · Who owns the meaning of the capability?** — Can a provider change a business outcome by changing an API response?

- Investigation: Map the settlement obligation, event, result, source of truth and provider agreement.
- Counterexample: A new provider returns HTTP 200 with a weaker reconciliation meaning.
- Evidence: A responsibility/authority matrix and explicit rejection behavior for incompatible results.

**M04.2 · Review a semantic change instead of chasing a diff** — What actually changed from the customer’s perspective?

- Investigation: Compare two capability contracts and inspect affected consumers, tests, providers and SLOs.
- Counterexample: A one-line change quietly moves authorization to an untrusted adapter.
- Evidence: A semantic impact report plus retained evidence and a release decision.

**M04.3 · Cross-apply to discover hidden assumptions** — Does one approved contract survive a different runtime?

- Investigation: Translate one bounded scenario into another language or provider and compare canonical output under the same corpus.
- Counterexample: A Java-only proxy behavior is copied as if it existed in Python.
- Evidence: A parity report with named permitted variances and explicit holds.

---

**Content discipline:** These are instructor design briefs. The learner-facing narration, runnable snippets, negative fixtures, source reveals and acceptance feedback must be authored and verified before any lesson is marked available.
