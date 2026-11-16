# Phase 0: the estate's OpenTofu has no Google credential (2026-11-12)

**Blocker, evidenced.** Environment profile revision 1a was planned through the estate's declared, credential-free
`plan-infrastructure` (input `infrastructure-plan-request.v1`: workspace and configuration only), as the owner:

| Run | Workspace | Outcome | Diagnostic | Outcome digest |
| --- | --- | --- | --- | --- |
| `90f09442-d3eb-89c4-2ab9-05b172f15321` | `sidefx-514513-development` | `infrastructure-plan.v1` PLAN_FAILED at `tofu init` | `storage.NewClient() failed: dialing: credentials: could not find default credentials` | `sha256:1473e93a83dd91f373341b518ea2026c3fb7ec880d9d65657b742ee5912944be` |

Nothing was created in Google Cloud: the plan never reached the provider.

Why no credential reaches the tool (research of 2026-11-12, sources in the estate and sfx-embody):
1. The live `opentofu-cli-plan` and `opentofu-cli-apply` programs set only `TF_IN_AUTOMATION=1`; the Azure pair's
   credential value is "one which their OpenTofu steps never read" (`sfx-embody/sql/migrations/vault-reference-passing-writers.sql`).
   The Azure pair is on hold since 2026-10-28 and must not be invoked or copied as is. The first plan's unit 4 ("copy the
   Azure pair") therefore cannot work: a GCP copy would deliver nothing to the google provider.
2. Putting a key in the vault through `store-credential` on the hosted path is not proven non-disclosing: the vault
   read step returns the whole run input (secret included) as its context, and the hosted worker retains observations
   as the trace. No sentinel sweep of the hosted path exists.
3. The runtime kernel runs in sfx-api's App Service container with no declared managed identity, so there is no
   identity to federate from yet (first plan, credential rule 6: a kernel delivery fact that belongs to sfx-api).

What would close it, smallest first:
- A sentinel sweep of `store-credential` on the hosted path (a non-secret marker, then a search of the run's retained
  evidence), to establish whether the vault path is safe for a key.
- An `opentofu-cli` operation that opens a vault reference inside its own call and gives it to the google provider
  (ADR-0019 reference passing), and the GCP plan and apply declared on it; or federation from an identity sfx-api
  gives the kernel; or the realization's delivery workflow (GitHub Actions with OIDC, no key), which needs the
  provider's repository (owner input 3).
