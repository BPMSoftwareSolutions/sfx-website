# Principal Engineering Capstone: Modernize While Preserving the Promise

**Status:** Complete specimen *assignment and review specification*; neither a real deployed modernization nor evidence that a learner completed the task.

## Assignment

You are responsible for enabling six product teams that share a customer operations estate. A legacy PHP portal delivers account history, a Java Spring Boot consumer handles review/approval, and an external identity/mail provider supports user access and notifications. Deployment and vendor integration are managed by separate teams, and incidents reveal ambiguous statuses and slow recoveries. The product promise is that authorized customers can review account activity and submit governed change requests with an honest status even when dependencies fail.

You must propose **one bounded, reversible modernization slice**, specify the proof needed to admit it, and establish a mechanism that reduces recurring engineering decisions for downstream product teams. Do not assume every component is defective or that microservices/cloud migration is required.

## Evidence supplied to the learner

- Pinned `sfx-springboot` source: `WorkbenchService.java` / `HostGateway.java` / `ConsumerPersistenceTest.java` and `ArchitectureTest.java`, snapshot `607713693aaf1c1b07edf671294db7158c9dafbd`.
- Historical cautionary case library: Microsoft 365 dependency degradation, PHP critical advisory, CrowdStrike content rollout. **These do not assert facts about the hypothetical customer's infrastructure.**
- Synthetic fixture set to be authored: read-only account history for multiple authorizations; concurrent approval; unmatched account; stale record; mail outage; mixed fixed/vulnerable PHP runtime inventory; rollback of read endpoint. The package does not implement or execute these fixtures.

## Submit exactly these seven products

1. **Promised outcome and responsibility map:** customer experience, owned domain rules, shared physical mechanics, credentials/data-of-record, teams, contracts. Include the no-change option and where the boundary may terminate.
2. **Current-state observational map:** as-is request/call path with source and evidence labels (observed, test, inference, unknown). Show at least one actual code anchor.
3. **Migration decision record:** three alternatives (keep/wrap, incremental replace, broader replacement) each with expected benefits, new dependencies, cost, threat/reliability implications and rollback; choose one or hold with reason.
4. **A contract/conformance pack:** admitted inputs, refusal/ambiguous dispositions, data parity fixtures, consumer authorization, repeatable negative tests and compatibility checks.
5. **Reliability/security plan:** user SLIs and a proposed SLO, dependency failure-mode matrix, queue/idempotency strategy where appropriate, patch/exposure ownership, release partitioning, evidence of safe recovery.
6. **Team enablement plan:** target paved road, owner, onboarding steps, day-two operations, exception process; baseline and target measures of coordination/decision load.
7. **Review and change record:** source revision, proof artifacts, counterarguments, open findings, decision-maker, conditions requiring hold, next reassessment trigger.

## Reviewer rubric (0–3, no simple average)

Eight dimensions `R1–R8` are declared in `principal-path.json`. **Critical dimensions:** R1 obligation/authority, R2 evidence, R3 security, R4 resilience, R5 modernization optionality, R6 downstream autonomy. Each must be at least 2 (defensible design with applicable evidence), **and** there must be no unresolved critical defect or unknown being represented as a pass. R7 economic tradeoffs and R8 adversarial critique must be explicitly addressed and reviewed; a quantitative score alone is never sufficient. The intended stage-E proof also requires a second consumer adoption or equivalent independently verified repeat use of the shared boundary, not only the first design.

### Sample reviewer observations (illustrations, not an actual graded submission)

| Claim | Why it is insufficient | Evidence needed |
| --- | --- | --- |
| “We have 99.9% availability” | No user journey, denominator, time window, or observable SLI | Defined SLI and measurement source, baseline, error budget and counterexamples |
| “Everything is transactional” | Remote effects are outside the local transaction | Claim-before-effect, uncertain-state and no-duplicate proof |
| “Kubernetes gives high availability” | A healthy deployment doesn't prove end-to-end customer success | Dependency failure rehearsals, recovery and customer outcome verification |
| “We need microservices to scale” | Scale type and problem not described | Workload/boundary evidence, team ownership, comparative economics |
| “We patched PHP” | Unknown coverage and no post-patch proof | Asset/runtime inventory, fixed version and deployment verification, residual risk |
| “The framework is reusable” | Reuse has no cost or beneficiary specified | Second adoption, removed decisions/queues, justified exception mechanism |
| “All tests passed” | Tests may only cover local contracts | Independent negative case, deployment/operational evidence and scope limits |

## Adversarial review session

Ask the learner to defend: Why **not** replace the existing system? Which uncertainty would stop promotion? Which team will support an outage at 2 AM? What does the consumer observe after a provider timeout? Which costs increase because of the proposed platform? How could a different cloud or identity provider be chosen later? Is the project building team autonomy or moving all decisions to a bottleneck? Which result would change the recommendation?

The reviewer can accept, hold, request revision or authorize a *separately governed* execution. A learning attempt is not itself execution authority.

## Graduation evidence

The course can report **“principal-level architectural decision demonstrated in this evaluated scope”** only after the required artifacts and review are fulfilled, with a pinned lesson/reviewer record. The studio must not assert a professional certification or job title. The broader engineering path is intended to continue through real deployments, incidents, modernization migrations and adoption by multiple product teams.
