# Reliability & Performance Engineering

**Status:** 12 lesson briefs; not completed interactive courseware.
**Audience:** Runtime, SRE and performance engineers

## Prerequisites

- Can read service logs and metrics
- Understands an HTTP request path

## Modules and instructional obligations

### R01 — Reliability objectives

**Mechanisms:** SLI, SLO, SLA, error budgets and fulfillment.  
**Principal competencies:** PE-02, PE-04, PE-06, PE-07.  
**Why product teams benefit:** Teams share service objectives grounded in customer experience rather than a dashboard of infrastructure counters.

**R01.1 · Ready is not finished** — What does a customer actually experience during a partially working service?

- Investigation: Separate process liveness, dependency readiness, request acceptance and fulfilled reconciliation.
- Counterexample: Every Pod is Ready but no settlement status can be retrieved.
- Evidence: Four independent signals, their denominators and a counterexample for each.

**R01.2 · Choose an SLO customers care about** — Should we track request latency or time to an authoritative result?

- Investigation: Define eligible requests, successful outcomes and deadlines. Evaluate an example with delayed confirmation.
- Counterexample: Fast acknowledgments mask days-long backlog.
- Evidence: An explicit SLI formula and a proposed error-budget policy, without invented performance numbers.

**R01.3 · A release against the error budget** — When is another feature deployment too risky?

- Investigation: Build a sample burn-rate review and discuss when to pause change versus repair a known defect.
- Counterexample: A team optimizes request speed while error rate worsens.
- Evidence: Decision and revisit criteria tied to service data and customer impact.

### R02 — JVM performance diagnosis

**Mechanisms:** GC, profiling, heap dumps, thread dumps, contention.  
**Principal competencies:** PE-02, PE-04, PE-07.  
**Why product teams benefit:** A shared diagnostics approach helps teams isolate actual bottlenecks rather than guessing and tuning blindly.

**R02.1 · High CPU is not automatically a GC problem** — What would distinguish allocation pressure from hot application code?

- Investigation: Compare CPU profiles, allocation rates, GC pause timelines and throughput; form and test two competing hypotheses.
- Counterexample: An engineer increases heap size while CPU consumption stays unchanged.
- Evidence: A profiler evidence ledger with uncertainty and a measured before/after plan.

**R02.2 · Requests blocked without high CPU** — Where are threads actually waiting?

- Investigation: Inspect a synthetic thread dump showing lock contention, blocking I/O or executor exhaustion; correlate to trace spans.
- Counterexample: The service remains available but every request queues behind a shared lock.
- Evidence: A thread-state map and an experiment that discriminates among causes.

**R02.3 · Diagnose growth without leaking customer data** — How can a heap dump expose a leak while respecting privacy?

- Investigation: Analyze synthetic retained-reference graphs and explain safe capture, access and retention policies.
- Counterexample: A diagnostic heap dump is uploaded to a public issue tracker.
- Evidence: A leak hypothesis, confirming heap comparison and protected evidence-handling plan.

### R03 — Kubernetes operations and network diagnosis

**Mechanisms:** GKE Pod events, ingress, NetworkPolicy, resource contention.  
**Principal competencies:** PE-02, PE-03, PE-04.  
**Why product teams benefit:** Reduce incident time by teaching a repeatable boundary-by-boundary diagnosis rather than guessing at configuration.

**R03.1 · A request never reaches the Pod** — Which hop failed?

- Investigation: Follow a request from DNS and gateway through Service selector to endpoints and Pod. Validate each hop with a controlled probe.
- Counterexample: Investigators restart Pods even though the Service selector is wrong.
- Evidence: A layered fault tree and the first disproving observation for each hypothesis.

**R03.2 · A rollout causes resource starvation** — Where do CPU requests, limits and HPA settings matter?

- Investigation: Examine Kubernetes scheduling, throttling and autoscaling against a constrained synthetic workload.
- Counterexample: Pods remain scheduled but performance collapses due to throttling.
- Evidence: Resource/event timeline and a safe rollback or capacity action.

**R03.3 · Why did the Pod restart?** — Was it the application, probe or node?

- Investigation: Read state transitions, restart reason, prior logs and readiness/liveness history before changing probe thresholds.
- Counterexample: The liveness probe kills a process during a legitimate long startup.
- Evidence: Evidence distinguishing restart causes and a bounded remediation.

### R04 — Resilience patterns and observability

**Mechanisms:** Circuit breaker, bulkhead, retry, rate limiting, tracing.  
**Principal competencies:** PE-01, PE-02, PE-04, PE-07.  
**Why product teams benefit:** Teach standard reliability mechanics without hiding risky retries or building new infrastructure for every service.

**R04.1 · A timeout has an unknown result** — When is retry safe, and what exactly can repeat?

- Investigation: Compare a read-only retry with a consequential settlement submission. Apply an idempotency/authority contract.
- Counterexample: A client repeats a payment POST because it treats the timeout as refusal.
- Evidence: A fault schedule with maximum attempts and no duplicate admitted effect.

**R04.2 · Protect the system from one slow provider** — Can one dependency consume every worker and connection?

- Investigation: Introduce bulkheads, deadlines, circuit breakers and load shedding as separate controls.
- Counterexample: A slow analytics provider exhausts threads used by settlement approval.
- Evidence: A concurrency experiment with failure containment and user-visible degraded outcomes.

**R04.3 · Follow evidence across boundaries** — Can the team reconstruct one customer request without exposing secrets?

- Investigation: Correlate trace IDs, structured logs, metrics and evidence receipts across API, DB and provider layers.
- Counterexample: The only available log says success without any run or request identity.
- Evidence: One sanitized timeline with source limitation and no high-cardinality user labels.

Official references: `otel-conventions`. See the source index.

---

**Content discipline:** These are instructor design briefs. The learner-facing narration, runnable snippets, negative fixtures, source reveals and acceptance feedback must be authored and verified before any lesson is marked available.
