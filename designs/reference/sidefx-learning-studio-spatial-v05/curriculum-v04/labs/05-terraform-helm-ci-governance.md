# Lab 05 — Build once. Prove what you actually released.

**Course:** Google Cloud Platform Engineering / Modernization & Architecture Governance  
**Level:** Principal and platform-lead practice  
**Mechanisms:** Terraform, Helm, Cloud Build, Cloud Deploy, artifact identity, signing, controlled promotion, rollback  
**Competencies:** PE-01, PE-02, PE-03, PE-04, PE-05, PE-06, PE-07  
**Artifact status:** Design and teaching examples only. No cloud resources have been created or changed.

## The story

A platform team has successfully automated builds for thirteen product teams. Everybody likes how fast a new application can be packaged. But during a production incident, the team cannot quickly answer three questions:

- Which exact application image is running?
- Did it pass the same checks in staging?
- What changed outside the image—configuration, secret grants, data schema or network policy?

The team's proposal is to make every developer follow a longer manual deployment checklist. Is that the best way to reduce risk?

## Explore — distinguish four different identities

```text
Source revision
    -> Build record and dependency inventory
    -> Immutable image digest
    -> Environment-specific manifests and bindings
    -> Deployment / promotion record
    -> Observed workload + customer outcome
```

One image digest moving through environments is powerful evidence of artifact parity. It does **not** prove that the environments have the same secrets, permissions, network routes, resource settings, data state or business results.

A release pipeline should preserve both the stable artifact identity and every necessary environment-specific difference.

## Reveal code — Terraform and Helm examples

**Terraform test — a planned-only check, illustrative HCL:**

```hcl
run "network_defaults" {
  command = plan

  assert {
    condition     = var.private_workload
    error_message = "This workload profile requires network isolation."
  }
}
```

**Why it matters:** Terraform `test` can **create real infrastructure by default**; this demonstration explicitly selects `plan`. A reviewer must still inspect provider behavior and data sources, and never assume a proposed or unexecuted test actually passed. Actual integration tests require authorization and resource cleanup.

**Helm release inspection (command examples, never executed here):**

```bash
helm template settlement-reader ./chart --values environments/staging.yaml
helm history settlement-reader
helm get values settlement-reader
```

These show rendered manifests and release state when used in a configured environment. They cannot, by themselves, prove a completed business operation, production safety, or rollback of an external settlement effect.

## Predict — what's preserved by image parity?

Staging and production both reference the same image digest. Production fails because a service identity cannot read a Cloud Storage object.

- **A.** Staging parity proves this cannot happen.
- **B.** The application binary is the same, but permission and environment parity still need separate evidence.
- **C.** Rebuilding in production will repair IAM authorization.

**Expected response:** B. An artifact can be identical while its environment behaves differently. The next investigation is the workload identity and resource IAM binding, not a speculative rebuild.

## Compare — two release processes

| Current process | Proposed platform release |
|---|---|
| Every team edits similar YAML and runs scripts | Teams supply a small approved workload/deployment profile |
| A green build is treated as release readiness | Contract, test, policy and rollout checks have distinct evidence |
| A manual ticket authorizes many routine changes | Reusable admission gates automate routine conforming changes; high-risk exceptions receive review |
| Rollback is treated as universally safe | Workload rollback, data compatibility and external-effect recovery are separately evaluated |

The improved process should not create a central approval queue for every feature. A platform product earns its place when it makes supported changes easier and unsafe changes more visible, without moving domain policy into the wrong component.

## Failure drills

1. An application revision depends on a new database field. The old binary cannot read it after rollback.
2. A Terraform plan proposes deleting an object bucket because a resource was renamed rather than moved correctly.
3. A GKE identity loses an IAM binding after a configuration change.
4. Cloud Deploy marks a rollout successful while the customer's end-to-end SLI is failing.
5. An unverified third-party dependency enters the image after the review stage.

For each drill, decide what to **stop**, what to **observe**, what to **restore** and which operation remains unsafe without a separate authority.

## Explain — from memory

“Explain why build parity is valuable but not sufficient. What has to be verified before a release, and what evidence would you need if a customer incident begins right after promotion?”

## Check — principal capstone rubric

The learner must produce a release contract, evidence ledger, staged rollout and rollback strategy, failure/hold matrix, exception owner, dependency inventory, and a platform-team adoption plan.

Also provide a **downstream-team accounting**: what operational steps became automatic, which decisions stayed with the product owner, and what new maintenance cost the platform team accepted. The claim “we reduced release time” is held until a credible before/after measurement exists.

**Principal impact:** engineering teams can deliver useful changes more often without renegotiating the same release mechanics. The environment makes compliance and repeatability routine while preserving legitimate change control.

**Official basis:** https://developer.hashicorp.com/terraform/language/tests ; https://helm.sh/docs/intro/using_helm/ ; https://docs.cloud.google.com/build/docs/build-config-file-schema ; https://docs.cloud.google.com/deploy/docs/overview
