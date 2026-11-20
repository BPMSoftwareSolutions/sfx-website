# Lab 04 — The service is responding, but people are waiting

**Course:** Reliability & Performance Engineering · **Level:** Senior → Principal  
**Mechanisms:** JVM profiling, thread dumps, garbage collection, timeouts, bulkheads, SLO and tracing  
**Competencies:** PE-02, PE-04, PE-06, PE-07  
**Artifact status:** Authored lesson design. Timelines are simulated teaching cases. No JVM profile or GKE workload has been executed for this handoff.

## The story

A retail support team reports that settlement lookups are taking a long time. The API's infrastructure dashboard looks mostly normal. CPU usage is moderate, and the service returns HTTP responses. But customers sometimes wait so long that they give up.

The developer's first thought is, “Let's increase the JVM heap and the HTTP timeout.”

Before changing either setting, what do we need to know?

## Explore — identify the actual wait

Consider the request's time as a series of intervals:

```text
request admitted
  -> time in application queue
  -> authentication and authorization
  -> database query
  -> remote provider wait
  -> response formatting
  -> response delivered to client
```

An aggregate response-time number cannot tell us which interval is growing. A thread dump can reveal blocked or waiting threads; an allocation profile and GC log can help distinguish allocation pressure from CPU contention. An end-to-end trace can relate those measurements to a particular request, but only if propagation is configured and the needed spans were collected.

**Real-source investigation:** The `sfx-springboot` `HostGateway.java` contains bounded HTTP and streaming operations, including wall-time and idle-time deadlines and cancellation handles. The `HostGatewayTest.java` exercises an admission response that stalls after sending headers. Reveal these pinned lines in-app and ask learners what the test proves. It is a local test of bounded client behavior; it does **not** demonstrate production JVM throughput or cloud reliability.

**Illustrative code vocabulary:**

```java
// Java syntax illustration, not from the SideFX repository.
try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
    // Virtual threads reduce the per-task cost of many blocking waits.
    // They do not give an external service unlimited capacity.
}
```

A virtual thread does not eliminate a constrained JDBC pool, an overloaded backend, lock contention, network quotas, or a slow remote provider. Learners must identify which resource is actually saturated.

## Predict — which evidence would change the plan?

A performance graph shows rising p99 request time and nearly unchanged CPU. Which next observation is most discriminating?

- **A.** Raise the heap immediately.  
  *Feedback:* A larger heap might help a specific GC problem, but the reported symptoms alone don't establish one.
- **B.** Correlate queue depth, thread states, backend wait time, connection-pool saturation and GC pauses for the slow requests.  
  *Feedback:* Correct. Compare hypotheses using evidence about where the time is spent.
- **C.** Disable all timeouts.  
  *Feedback:* This can turn slow dependencies into unbounded resource consumption and weaker user experience.

## Compare — three plausible diagnoses

| Hypothesis | Discriminating evidence | Appropriate first response |
|---|---|---|
| GC pressure | High allocation rate, GC frequency/pauses align with slow spans | Profile allocation; tune only after identifying source and goal |
| Database pool exhaustion | Requests spend time waiting for a connection; pool at limit | Reduce unbounded concurrency, optimize/shorten transactions, or justify capacity |
| Slow partner integration | Remote wait spans dominate and provider timeout/error rate rises | Bound calls, isolate resource pools, communicate an honest pending/uncertain state |

A correct conclusion can be **the current evidence is insufficient**. The exercise must not reward a confident but unsupported root-cause claim.

## An error-budget conversation

A learner designs an SLI around the user experience: for instance, *percentage of authorized settlement-status requests that return an authoritative or explicitly pending answer within the chosen deadline*. The deadline, sample cohort, exclusions, window and threshold are **to be proposed and justified**, not supplied as “industry standard” numbers.

Separately evaluate whether the service later satisfies the final reconciliation obligation. A fast “accepted” response can still leave a backlog of unfulfilled customer requests.

## Explain — from memory

“Why might increasing the heap make no difference? What would you measure first? Where would you apply a bulkhead or deadline, and how would the customer know that the remote outcome is still uncertain?”

## Check — review a diagnosis before taking action

The learner supplies:

1. At least two plausible explanations and an observation that can disprove each.
2. A trace/span/metric design that avoids bearer tokens and sensitive settlement data.
3. A bounded test plan for concurrency and downstream capacity, explicitly separating simulated results from real measurements.
4. A proposed user-focused SLO and the difference between admission success and fulfilled reconciliation.
5. A short operational playbook another engineer could follow during an incident.

**Principal impact:** a repeatable diagnostic foundation frees individual teams from guessing at JVM and Kubernetes performance during every outage. The business team still owns its promised outcome and urgency.

**Authoritative material:** `sfx-springboot/src/main/java/com/sidefx/consumer/host/HostGateway.java`; `src/test/java/com/sidefx/consumer/host/HostGatewayTest.java`; https://opentelemetry.io/docs/concepts/semantic-conventions/
