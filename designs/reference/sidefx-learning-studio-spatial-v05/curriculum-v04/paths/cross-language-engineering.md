# Cross-Language Engineering

**Status:** 6 lesson briefs; not completed interactive courseware.
**Audience:** Architects designing across language ecosystems

## Prerequisites

- Comfortable in at least one backend language

## Modules and instructional obligations

### X01 — Java and C# cross-apply

**Mechanisms:** Spring proxy advice, C# transactions, DI and async contexts.  
**Principal competencies:** PE-01, PE-02, PE-05.  
**Why product teams benefit:** Teach portability of meaning while respecting native runtime guarantees.

**X01.1 · Same obligation, different transaction syntax** — Can Java and C# both protect commit-before-send?

- Investigation: Model an explicit local-claim transaction in each language. Account for interceptor/proxy behavior and ambient context differences.
- Counterexample: An extraction bypasses an advised transaction in one implementation.
- Evidence: A paired execution timeline and identical outcome corpus; no promise of identical internals.

**X01.2 · Identity across request and background work** — What authority survives a scheduled task?

- Investigation: Compare Spring Security context and ASP.NET Core principal/context propagation in representative fixtures.
- Counterexample: A queued task assumes a previously valid user session is still authorized.
- Evidence: A matrix showing permitted scopes and negative tests after sign-out.

**X01.3 · Compare first, then optimize** — Do two services have the same observable effect?

- Investigation: Run the same contract fixtures in both language embodiments; profile their performance separately.
- Counterexample: The faster implementation silently loses numeric precision.
- Evidence: Canonical result parity and target-specific performance testimony.

### X02 — Python, TypeScript/Node and Go provider boundaries

**Mechanisms:** Async execution, typing/contracts, IO, native mechanic variance.  
**Principal competencies:** PE-01, PE-02, PE-05, PE-06.  
**Why product teams benefit:** Provide consistent capability access without demanding identical toolchains.

**X02.1 · One provider contract, many clients** — Can a Python and TypeScript client reject the same invalid response?

- Investigation: Project the same JSON Schema contract to each runtime and compare observed validation, parsing and error handling.
- Counterexample: A JavaScript number loses decimal precision that Python preserves.
- Evidence: A shared negative corpus and target-specific results.

**X02.2 · Async does not make external effects safe** — What happens when cancellation arrives after the provider accepted work?

- Investigation: Compare Node promises, Python asyncio tasks and Go contexts under a synthetic timeout.
- Counterexample: A client reports CANCELLED and assumes the remote operation was undone.
- Evidence: An outcome matrix separating client cancellation from remote-effect cancellation.

**X02.3 · Choose a language because it earns its place** — When does a specialist runtime help more than it costs?

- Investigation: Compare ecosystem, deployment, SLO, support and cross-team operations for one bounded provider.
- Counterexample: A team adds Go, Java and Python implementations to a tiny workload without a measured benefit.
- Evidence: A decision record that considers alternatives and portability costs.

---

**Content discipline:** These are instructor design briefs. The learner-facing narration, runnable snippets, negative fixtures, source reveals and acceptance feedback must be authored and verified before any lesson is marked available.
