# Phase 0: environment profile revision 1c, applied (2026-11-12)

The owner approved the saved plan of [revision 1c](2026-11-12-phase-0-revision-1c-planned.md) on 2026-11-12 in the
Claude Code session, in these words: "I'll approve the plan." The apply flight (promise
`gcp-opentofu-apply-r1c-e4a5406ee864`, plan revision 2, plan digest
`9e58e20235695d8400a77230928da1dfa3b820998f99c4c2db38068ffc4f7508`) carried exactly saved plan
`gRyA/7r+XGvToQID4+P3maEwXircy64B0pXYI6GYGNE=` of workspace `sidefx-514513-development-google7`.

| Step | Run | Result |
| --- | --- | --- |
| Approval (`approve-flight-plan`, quoting the owner) | `06ba0fb9-53e5-72d3-1cfd-a82a4e965f09` | CLEARED, nothing missing (2026-11-12T19:57:31Z) |
| Flight (`fly-flight-plan`) | `ab82e398-7921-7fd8-6282-b8d2eafa4df8` | COMPLETE, flight `8b3512c7-c940-490d-ac0b-8da600b19447`; step `apply-approved-saved-plan` PASSED: `apply-gcp-infrastructure-plan` answered `infrastructure-apply.v1` APPLIED for saved plan `gRyA/7r+XGvToQID4+P3maEwXircy64B0pXYI6GYGNE=`. "Apply complete! Resources: 0 added, 1 changed, 0 destroyed." (2026-11-12T19:58:05Z to 19:58:27Z) |
| Closure (`read-flight-closure`) | `4edd6d89-9e6b-67a4-0e17-d816332cbd43` | PROMISE_CLOSED; obligation O1 CLOSED |

Verification, after the apply:

- `gcloud container clusters describe sfx-development --location=us-east4`: RUNNING, GKE `1.36.4-gke.2377000`;
  `controlPlaneEndpointsConfig.dnsEndpointConfig`: `allowExternalTraffic: true`, `enableK8sTokensViaDns: true`,
  `enableK8sCertsViaDns: false`, the same endpoint; `ipEndpointsConfig.enabled: false`.
- The running environment planned again with `scripts/gcp-integration/capabilities/plan-revision.mjs` (run
  `c0e7f61f-fb83-443e-0d5d-125ddd1176fa`, google 7.46.2): five no-ops, "No changes. Your infrastructure matches the
  configuration."
- No outcome carried key material.

Phase 0 unit 5 is met: the cluster has the endpoint settings the first plan lists, Kubernetes ServiceAccount tokens on
the DNS-based endpoint included. What Phase 0 still needs: owner bootstrap step 2 (unit 7: the runbook is ready and
its inspection is recorded; the owner runs it) and the exit evidence that follows it, an `http-exchange` read of
`/version` with the assessor's credential.
