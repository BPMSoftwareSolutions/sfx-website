# Editorial standard: write like an engineer teaching another engineer

A technically accurate course can still be miserable to read. The Studio must not make learners decode awkward prose before they can investigate a difficult mechanism.

**Every learner-facing passage should sound natural when read aloud.** Explain the problem first, introduce the mechanism second, and show its consequences through code and evidence. Keep identifiers exact; translate their meaning into ordinary sentences.

## Bad / better examples

**Avoid:** “Prove failure-domain closure through workload identity, authorization and trace-propagation invariants.”

**Teach:** “A service has been moved to GKE. It needs to read a Cloud Storage object, but we don't want a long-lived service-account key in the container. How does the workload prove who it is, and who decides which objects it may read?”

**Avoid:** “Memorystore cache coherence shall not acquire settlement authority.”

**Teach:** “The cache says this batch is settled, but Spanner still says it's pending. Which answer should the customer see? Why?”

**Avoid:** “SLO breach: determine bounded resiliency disposition.”

**Teach:** “Requests are getting slower, even though every Pod reports Ready. Which measurement would tell you whether customers are actually getting their reports on time?”

**Avoid:** “Terraform drift must not invert declarative ownership.”

**Teach:** “Someone changed a firewall rule directly in the cloud console. Terraform now wants to put it back. Should we accept that plan, and how do we know which setting is right?”

## Review every lesson aloud

The editorial reviewer should answer these questions:

1. Would an experienced instructor actually say these sentences?
2. Does the learner encounter one real question before several technical terms?
3. Does every introduced term have an immediate explanation or reveal link?
4. Are short code excerpts tied to a concrete reason for being there?
5. Are uncertain interpretations explicitly marked, rather than disguised as facts?
6. Could the learner explain the concept back without repeating jargon?
7. Does the lesson show **where the guarantee ends**?

Do not turn lessons into marketing for SideFX, Google Cloud, or any architectural philosophy. Learners should be allowed to choose an alternative when they can justify and verify it.
