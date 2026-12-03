# GCP integration

This folder holds the decision to move SideFX from Azure to Google Cloud, and with it the earlier GCP
integration program's plan and the material that plan was built from, all written before the decision. The
plan set was brought into this repository on 2026-11-12 and is maintained here. The earlier program's units are carried
out through the SideFX estate's governed paths (capability authoring and owner-approved flights, through the
SideFX API and the installed `sfx-api` CLI) and run from the workbench's program board, which
[gcp-integration-plan.md](../gcp-integration-plan.md) builds with the rest of the workbench that program's
journey runs in. The migration is carried out by the six steps of its own plan
([designs/gcp-cluster](../../designs/gcp-cluster/index.html)), through the estate's `plan-gcp-infrastructure`
and `apply-gcp-infrastructure-plan`. What governs here is this repository's
[README architecture rules](../../README.md#architecture-rules), [architecture.md](../architecture.md)
and that build plan; what the estate accepts is what the SideFX API publishes and enforces.
Apart from the decision below, everything in this folder is a proposal, a direction the plan applies, or a
dated record, and was written before the decision.

## The decision: SideFX fully migrates from Azure to Google Cloud

The owner, 2026-11-30: “We need to fully migrate from Azure to GCP. There should be no confusion in this request, and no ambiguity moving forward. The documentation and analysis should not cause any confusion or lead to any ambiguity as well.”

- **Everything moves.** Every part of SideFX that runs on Azure moves to Google Cloud: the website, the APIs
  and the kernel they host, their identities, the estate database, the identity and evidence database, the
  stored documents and downloads, the images, the secrets, code signing, the pipelines' identities, the
  certificates and the monitoring.
- **Nothing stays.** The migration is finished when Azure holds nothing of SideFX and its resources there
  are deleted.
- **It is not conditional.** No finding, measurement or earlier plan reopens it. A finding changes how a
  piece moves or how it is sized, never whether it moves.
- **The plan is [designs/gcp-cluster](../../designs/gcp-cluster/index.html):** what runs on Azure today, the
  one place each piece lands, how it moves, what proves it, and the order.

This decision replaces every line in this folder that keeps a part of SideFX on Azure or treats Google Cloud
as an addition beside it. The documents below were written before it, for an MVP that put one provider on
Google Cloud. What they record as applied (the project, the network, the cluster, the plan and apply route)
is where the migration lands.

## The earlier program's proposals (written before the decision)

The earlier program's MVP, one provider on Google Cloud with three demonstrations, is separate work. The migration
does not wait for it, and it does not hold the migration.

| Document | What it is |
| --- | --- |
| [Implementation plan](implementation-plan.md) | **Proposal, fifth revision, 2026-11-11.** What the MVP has to make dependable and what it will demonstrate: the journey, the promised experience, the invariants, the service expectations, the three demonstrations, the walkthrough's six depths and the progression after the MVP. Start here for the MVP. It predates the decision above: its “Not in this plan” list no longer holds. |
| [Realization](realization.md) | **Proposal, 2026-11-11.** How the MVP is realized: what each Google Cloud service is for, the Java renderer and its boundary, the route, the six depths on that one renderer, the delivery, observation and evaluation, and the decision ledger. This part is free to change. |
| [Provider verticals](provider-verticals.md) | **Proposal, 2026-11-11.** The Google Cloud candidates the reporting journey can grow into, in eight verticals: execution; API, networking and identity; asynchronous delivery; storage and caching; operational databases; data engineering and analytics; AI and retrieval; operations and delivery. Each has its responsibility, its boundary, what the estate already declares and its first experiment. None is scheduled without its trigger. Since the decision above, the services that receive what runs on Azure (GKE Autopilot, Cloud SQL for SQL Server, Cloud Storage, Firestore, Artifact Registry, Secret Manager, Workload Identity Federation, Certificate Manager and the Gateway, Cloud KMS, Cloud Logging, Monitoring and Trace) are part of the migration and wait for no trigger. The other candidates keep theirs. |

## The owner's directions

The plan applies all four. Its [coverage table](implementation-plan.md#coverage-of-the-directions)
shows where each element went.

| Document | What it set |
| --- | --- |
| [The shift](gcp-integration-shift.md) | Organize the work around SideFX's real use cases and let infrastructure serve them. |
| [The preferred experience](gcp-integration-preferred-experience.md) | Make the user's experience dependable, and prove the loop from need to governed improvement with a real user. |
| [The MVP strategy](gcp-integration-mvp.md) | One architectural argument: each Google Cloud service supports a specific part of the user's promise, and the MVP tests both the delivery and the rationale. |
| [The reporting journey](gcp-integration-reporting-journey.md) | Go deep into the machinery without letting it redefine the application: one real rendering operation examined at six depths, then eight provider verticals as candidates, with the reporting journey as the continuous example. |

## Records

| Document | What it is |
| --- | --- |
| [Catalogue baseline](catalogue-baseline-2026-11-11.json) | Dated record, 2026-11-11. The identity of each live declaration the plan builds on, from published reads that admitted no run. |
| [First plan](first-plan-2026-11-11.md) | Superseded on 2026-11-11. The plan as first written, organized by infrastructure phase. Kept because the realization defers several of its designs and links to them. |
| [records/](records/) | Dated records, 2026-11-12. The owner bootstrap and the environment's Phase 0 (Demonstration 1, unit 2): each run, flight, approval and closure with its digests, the blocker met on the way and the findings. The tooling that made them is in `scripts/gcp-integration/`, and the environment's OpenTofu profile in `infra/gcp-integration/`. All predate the decision above; they record what was done and are not rewritten. |

Each demonstration closes with a dated record in [records/](records/): run identifiers, plan revisions
and digests, closures, image digests, verifications, the objectives' counts, and what stayed
unverified. None exists yet.

## Source material

These were copied in from outside this repository as inputs to the plan, before the decision above. None is a SideFX
specification, and none describes this repository's current behavior. Where one disagrees with what
governs here, or with what the SideFX API publishes and enforces, those are right. The first plan's table
[Where the discussion and the product contract differ](first-plan-2026-11-11.md#where-the-discussion-and-the-product-contract-differ)
records each difference that mattered.

| Document | Date | What it is | How the plan uses it |
| --- | --- | --- | --- |
| [Design discussion](discussion.md) | 2026-11-11 | A proposed build specification for Google Cloud skills in SideFX. Its capability names are proposals, and it states that no Google Cloud deployment was verified. | Its invariants and experiments, and its declared diagnostic capture for a Java provider, which the realization defers. Its organizing idea, a provider-readiness subsystem, was replaced by the directions above. |
| [Intent as Data](03-Intent-as-Data-Kelsey-Hightower-Kubernetes-and-the-SDA-Platform.md) | 2026-08-11 | A discussion draft that reads an interview about infrastructure as data against SDA's own documents. | The boundary between what Kubernetes owns (physical state) and what a declaration owns (meaning and proof). |
| [Architecture decision rubric](19-sidefx-architecture-decision-rubric.md) | 2026-09-11 | A draft working aid for accounting for architectural decisions. By its own words it is a proposed method, not admitted policy. | The smallest-complete-path starting constraint and the [decision ledger](realization.md#decision-ledger). |
| [The achieved architecture](27-architecture-achieved.md) | 2026-09-18 | A record of another repository's state on that date. Its relative links point to documents that are not here, and its vocabulary predates the five architecture components. | The rule that adding a mechanic is a kernel change while binding one is data, and the practice of proving a change through the real command surface. |
