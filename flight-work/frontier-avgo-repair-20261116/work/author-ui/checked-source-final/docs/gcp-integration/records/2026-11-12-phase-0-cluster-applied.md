# Phase 0: environment profile revision 1b, the Autopilot cluster, applied (2026-11-12)

Planned directly with `plan-gcp-infrastructure` (run `9cec4a97-03a4-35be-8b79-f1998dfc0c24`, PLANNED: 1 to add, 0 to change,
0 to destroy; configuration SHA-256 `635b9ea639053ec3e3db90b6e788658585f62ee544590a3988a671d5c28ba731`, `infra/gcp-integration/revision-1b/`).
An earlier plan (`51f891fb-9ed8-ccbc-81c2-797888bf74da`) failed on `enable_k8s_tokens_via_dns`, which the google
provider 6.50.0 does not have; the argument was removed. The owner approved the saved plan; the apply flight carried it.

| Flight | Plan digest | Approval | Fly run, result | Closure |
| --- | --- | --- | --- | --- |
| Apply 1b (`gcp-opentofu-apply-r1-357772873408`) | `b568c20612d4940b3620e7694cb20ff9664c91de49598d9981a9342b434c4ec6` | `ef1b91d6-88e3-4b61-28d6-847952b172b1` CLEARED ("approved", in reply to saved plan `QnPSXX5pJCaTG9OvocfdP1kJQciuziN+LRRWfK0Iscc=` and its one create) | `b5a75e56-89ee-54ea-0786-42d64f6354c9` COMPLETE: APPLIED, 1 added (created in 4m17s) | `754610c2-b228-d89e-87a7-4fd546c6c717`, no deviations |

The cluster: `projects/sidefx-514513/locations/us-east4/clusters/sfx-development`.

Verification:
- `gcloud container clusters describe`: RUNNING, Autopilot, GKE `1.36.4-gke.2377000`, channel REGULAR, network
  `sfx-development`, subnetwork `sfx-development-us-east4`, ranges `pods` and `services`, private nodes, IP-based
  endpoints off, DNS-based endpoint on (`gke-254ca686159e494ca1135a892d09e05b4291-146446375475.us-east4.gke.goog`).
- The control plane answered `GET /version` through the DNS-based endpoint with the owner's Google identity:
  `v1.36.4-gke.2377000`, `linux/amd64`.
- A new plan (run `eb54ddbf-fcf9-3896-d05b-bb9533dca745`) showed one in-place difference: GKE reports
  `private_cluster_config.enable_private_endpoint = true` when the IP-based endpoints are off, and the configuration did
  not state it. The configuration now states it (configuration SHA-256 `7a5597c9698aa9f57d5897fe790d9c01aaba0e4c8080ec14f699f246404bdaf4`);
  nothing was applied. The plan of the running environment (run `aae9a490-cc01-468c-19a1-94ed73be73c2`): every resource
  `no-op`, "No changes. Your infrastructure matches the configuration."
- No outcome carried key material, and no redaction was needed.

Open for Phase 1: Kubernetes ServiceAccount tokens on the DNS-based endpoint (owner bootstrap step 2's assessor) need a
provider that supports them, or the Phase 2 route (a Google identity for the assessor) instead.
