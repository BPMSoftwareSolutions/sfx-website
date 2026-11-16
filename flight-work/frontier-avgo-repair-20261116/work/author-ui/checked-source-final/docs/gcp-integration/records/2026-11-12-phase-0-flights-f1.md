# Phase 0: the vault-reading OpenTofu operations, flights F1a to F1c (2026-11-12)

The owner approved the three flights by their plan digests ("approved.", in the Claude Code session, in reply to the
request naming each digest and its report). Each approval was recorded with `approve-flight-plan`, each flight flown
with `fly-flight-plan` and closed with `read-flight-closure`, in order, as the owner, through the installed CLI.
Sources: `scripts/gcp-integration/capabilities/` (built by `build.mjs` from the live dependency read, run d94ea5f4).

| Flight | Plan digest | Approval run | Fly run, result | Closure run |
| --- | --- | --- | --- | --- |
| F1a, revision 2 | `094ed94723fd630a974a0419a2cf76279f8e2a3fd03ea39b91eeb693df4697ec` | `01ee916f-3fa3-2858-a2db-2b0af21b8517` CLEARED | `4dd0f3e6-84ff-9306-9246-ade63c5ea009` COMPLETE, 6/6 | `7bf32f75-b1c3-aff2-4b0d-9eff4ba97cf9`, no deviations |
| F1b | `41a07c36d53894e314d32c504052302856e7ca9bf7bd2b776f57577972d4ade1` | `5eb6e7e6-bfea-e413-4f79-04ac8a050b8b` CLEARED | `36ddfa3a-462b-bf08-ee41-d900f0d6ed28` COMPLETE, 6/6 | `c1bca961-ae38-f3de-b2b1-a4d0f559f05b`, no deviations |
| F1c | `cdff021fc32542ba1493885645826bff43774bb4c8fea1794402e5455f24cfc6` | `55798445-ac0c-3774-e33a-2a47b75b16f4` CLEARED | `1d4e929c-9891-bb8c-a570-dc4d997db430` COMPLETE, 6/6 | `834c38f3-d4ae-36d6-dfc5-b006af166b07`, no deviations |

What is now declared:
- DEPENDENCY `opentofu-cli` revised from `081fadab…` to `8262ed6fd37a259fcb26bd68ba810a2ed4fa8d88dad59fea1e2197527d58a908`:
  its five operations unchanged but for meaning text, plus `plan-vault-google` and `apply-vault-google`.
- Mechanics `opentofu-plan-vault-google-port.v1` (`286ae503…`) and `opentofu-apply-vault-google-port.v1` (`ee62d52f…`).
- PROVIDERs `opentofu-cli-plan-vault-google` (`a1d25aa2…`) and `opentofu-cli-apply-vault-google` (`9a1440f2…`): each opens
  the vault reference inside its own call and runs `tofu` with an environment holding only `TF_IN_AUTOMATION`, `HOME`,
  `PATH` and `GOOGLE_CREDENTIALS`, replacing any exact echo of the secret in its output.
- Their runner bindings in `run-declared-graph-execute` (bound 4). The generic pair is untouched: `opentofu-cli-plan`
  `b838e1d0…` and `opentofu-cli-apply` `7131c481…` read back unchanged, and genericBound is still 4.

Earlier this day: F1a revision 1 (`37dd018f…`) was reviewed NOT_CONFORMANT (EXECUTION_UNKNOWNS_UNRESOLVED: the builder
declared the DEPENDENCY's size as an unknown); the builder was corrected and revision 2 recorded.
