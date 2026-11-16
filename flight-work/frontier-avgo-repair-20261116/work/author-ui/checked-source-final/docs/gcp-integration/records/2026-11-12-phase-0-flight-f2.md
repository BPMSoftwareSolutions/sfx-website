# Phase 0: the GCP plan and apply capabilities, flight F2 (2026-11-12)

Both DSL sources compiled with no diagnostics (`compile-capability-dsl`: plan run 237da63b-1aef-b4a0-177f-9bcea9ca1e1d,
source `sha256:ab504aa7…`; apply run 857f4196-eb0d-c195-f733-a5de5e938c85, source `sha256:ee8e92df…`). The owner approved
F2 by its plan digest ("approved.", in the Claude Code session, in reply to the request naming the digest and its report).

| Flight | Plan digest | Approval run | Fly run, result | Closure run |
| --- | --- | --- | --- | --- |
| F2 (`gcp-opentofu-capabilities-r1`, revision 1) | `6eb3c6a41dda6c4e6c72d3bd34d6a47027ab3b4453e94e49fbae4613227f8024` | `995da447-0ccb-4ac8-2698-b1b0d07f9dac` CLEARED | `909d62c0-77d1-0c12-963a-70c4b0114921` COMPLETE, 10/10 | `0b41b044-a2b6-51c0-bb04-ccbfbb40c4a5`, 3 obligations, no deviations |

The CLI's session expired while it followed the fly run (SESSION_EXPIRED after about two hours); the run completed in the
estate and was read back after the owner signed in again.

What is now declared (both `isMcpTooling` false, not offered to agents):
- `plan-gcp-infrastructure`: input `gcp-infrastructure-plan-request.v1` {workspace, configuration (refused when a line sets
  `credentials` or `access_token`), credentialReference, storeLocator optional, `%LOCALAPPDATA%\sfx\vault` only}; outcome
  `infrastructure-plan.v1` (PLANNED, PLAN_FAILED); its third operation is `plan-gcp-infrastructure-plan` on
  `opentofu-plan-vault-google-port.v1`. Conformant.
- `apply-gcp-infrastructure-plan`: input `gcp-infrastructure-apply-request.v1` {workspace, planDigest, credentialReference,
  storeLocator optional}; outcome `infrastructure-apply.v1` (APPLIED, APPLY_FAILED); its third operation is
  `apply-gcp-infrastructure-plan-apply` on `opentofu-apply-vault-google-port.v1`. Conformant.
- `plan-infrastructure` and `apply-infrastructure-plan` read back still conformant.
