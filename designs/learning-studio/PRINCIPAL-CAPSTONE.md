# Principal Engineering Capstone: Modernize While Preserving the Promise

**Status:** Complete specimen *assignment and review specification*; neither a real deployed modernization nor evidence that a learner completed the task.

## Assignment

Six product teams share a set of customer operations systems. A legacy PHP portal shows account history, a Spring Boot app handles review and approval, and an outside provider manages sign-in and email. Separate teams own deployment and vendor integration. During an outage, recovery is slow and customers can’t always tell whether the app saved their request.

Customers with access should still be able to read their account activity, and anyone who submits a change request should see an honest status even when a dependency fails. Choose one change you can roll back. Say what you’d need to see before releasing it and which recurring decisions it would take off product teams’ plates. Keeping the current setup is one of the options you can defend.

## Evidence supplied to the learner

- Pinned `sfx-springboot` source: `WorkbenchService.java` / `HostGateway.java` / `ConsumerPersistenceTest.java` and `ArchitectureTest.java`, snapshot `607713693aaf1c1b07edf671294db7158c9dafbd`.
- Historical cautionary case library: Microsoft 365 dependency degradation, PHP critical advisory, CrowdStrike content rollout. **These do not assert facts about the hypothetical customer's infrastructure.**
- Synthetic fixture set to be authored: read-only account history for multiple authorizations; concurrent approval; unmatched account; stale record; mail outage; mixed fixed/vulnerable PHP runtime inventory; rollback of read endpoint. The package does not implement or execute these fixtures.

## Submit exactly these seven products

1. **Promised outcome and responsibility map:** Say what customers can count on and who owns each rule. Identify the shared infrastructure, credentials, authoritative data, teams and contracts. Include keeping the current design and show where each team’s responsibility ends.
2. **How the system works today:** Trace a real request at least as far as one line of source. Mark what you observed, what came from a test, what you inferred and what you still don’t know.
3. **Migration decision record:** Compare three options. Keep or wrap what you have, replace one part, or replace a larger area. For each option explain the benefit, new dependencies, cost, security and reliability risks, and rollback. Choose one or explain why you’d wait.
4. **Contract and conformance tests:** Show what inputs you accept and what happens when a request is refused or its outcome is unclear. Include data comparison tests, caller access checks, repeatable failure cases and compatibility checks.
5. **Reliability and security plan:** Choose a customer-facing SLI and propose an SLO. Show how dependencies can fail, how you’ll manage queues and duplicate requests where relevant, who owns patches, how you’ll limit a release and how you’ll prove recovery works.
6. **How teams will adopt the change:** Walk a team through onboarding, daily operation and getting an exception. Name who owns the shared path and show how you’ll measure the change in coordination and recurring decisions.
7. **Review and change record:** Record the source revision, evidence and objections. Say who decides, what would put the change on hold and when to revisit it.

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
