# Environment profile: development

The OpenTofu configuration of the development environment on Google Cloud
([first plan](../../docs/gcp-integration/first-plan-2026-11-11.md), Phase 0 units 5 and 6). It is
planned and applied only through the estate's infrastructure capabilities, and only a saved plan whose
digest the owner approved is applied.

| Revision | Directory | What it declares | Status |
| --- | --- | --- | --- |
| 1a | `revision-1a/` | The project services the network and the cluster need; the VPC network and its `us-east4` subnetwork with the pod and service ranges | Drafted |
| 1b | `revision-1b/` | 1a, plus the GKE Autopilot cluster: DNS-based control plane endpoint on, IP-based endpoints off | Drafted |

Rules (first plan, "Credential and disclosure rules"):
- The configuration declares nothing that bears a secret: no such resource, data source or output, because
  `tofu show -json` prints sensitive values in plain text and the plan and apply outcomes return it.
- State lives in the protected bucket `gs://sidefx-bucket` that owner bootstrap step 1 created, under the
  prefix `environments/development`.
- The provider's credential is not here: the estate's plan and apply capabilities supply it from the vault.
- No workload is exposed to the internet: no ingress, no load balancer; nodes are private and reach Google
  APIs through Private Google Access.
