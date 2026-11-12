# Phase 0: environment profile revision 1a planned, approved and applied (2026-11-12)

The first call (F3) and the apply (F4), each approved by the owner in the Claude Code session, recorded with
`approve-flight-plan`, flown with `fly-flight-plan` and closed with `read-flight-closure`, as the owner.

| Flight | Plan digest | Approval | Fly run, result | Closure |
| --- | --- | --- | --- | --- |
| F3, first call (`gcp-opentofu-first-call-r1`) | `3d538ac82207bcd771cc3c29bd8f14be05861cecb55328817220c79a48d855c9` | `01558d9e-6536-cd8b-fac6-c30bbce1e6e3` CLEARED ("approved", given on the flight's description before its digest was shown; the recorded step was checked to be exactly that plan) | `d8f911f7-85d8-7f88-c538-9007a8905984` COMPLETE: PLANNED | `841628e9-1452-1bb9-2cb1-285ed5be8d1b`, no deviations |
| F4, apply (`gcp-opentofu-apply-r1-571b3581492c`) | `25a50f3bd2061c53f3a5aa1fffc0aec02aa0091bdd78b7e85462923ec8525db7` | `8390e0f1-e923-f71c-6465-f452e24de730` CLEARED ("approved", in reply to the saved plan's digest and its four creates) | `6cc6a21a-c43b-9287-e212-77e53a40eef1` COMPLETE: APPLIED | `201be989-bd5e-4f7b-5574-c22052a0abd0`, no deviations |

The saved plan: workspace `sidefx-514513-development`, configuration `infra/gcp-integration/revision-1a/main.tf`
(SHA-256 `1914c393eac6af793c9cd8f25dd21e1e062ac2aea20a34890dbf7914c79f52d8`), vault reference
`gcp-sidefx-514513-infrastructure`, saved-plan digest `uHvBkHl7FQTimnvsGsNk67NcVYhzalnuzGu7+acULH4=`:
Plan: 4 to add, 0 to change, 0 to destroy. Applied: 4 added, 0 changed, 0 destroyed.

| Resource | Identity |
| --- | --- |
| VPC network | `projects/sidefx-514513/global/networks/sfx-development` (custom subnetworks, regional routing) |
| Subnetwork | `projects/sidefx-514513/regions/us-east4/subnetworks/sfx-development-us-east4` (`10.10.0.0/20`, Private Google Access, `pods` `10.20.0.0/16`, `services` `10.30.0.0/20`) |
| Project service | `sidefx-514513/compute.googleapis.com` (never disabled on destroy) |
| Project service | `sidefx-514513/container.googleapis.com` (never disabled on destroy) |

Verification:
- `gcloud` read the network and the subnetwork back with exactly those settings.
- State: `gs://sidefx-bucket/environments/development/default.tfstate` (4,256 bytes); no lock left.
- A new plan of the same configuration (`plan-gcp-infrastructure`, run `1dffe18e-fb51-3e2b-e9f9-4d21609d0e61`):
  PLANNED, every resource `no-op`: "No changes. Your infrastructure matches the configuration."
- No outcome carried key material, and no redaction was needed.
