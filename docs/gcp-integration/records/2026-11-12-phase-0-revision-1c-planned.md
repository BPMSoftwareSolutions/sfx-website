# Phase 0: environment profile revision 1c, planned; its apply flight waits for the owner (2026-11-12)

Phase 0 unit 5 asks for the cluster "with the endpoint settings above", which include Kubernetes ServiceAccount tokens on
the DNS-based endpoint for Phase 1 ([first plan](../first-plan-2026-11-11.md), "Environments"). Revision 1b could not
state that: the google provider 6.50.0 has no `enable_k8s_tokens_via_dns` (plan run `51f891fb-9ed8-ccbc-81c2-797888bf74da`).
Revision 1c (`infra/gcp-integration/revision-1c/`) asks for the google provider `~> 7.0` and sets the argument.

| Run | Capability | Result |
| --- | --- | --- |
| `5f9df689-cb27-3654-1e40-336d7ea741c1` | `plan-gcp-infrastructure`, workspace `sidefx-514513-development` | PLAN_FAILED at `tofu init`: the workspace's lock file holds google 6.50.0 and the plan does not run `tofu init -upgrade`. Nothing was planned |
| `8222ce52-a7ff-1701-83dc-55234385558d` | `plan-gcp-infrastructure`, workspace `sidefx-514513-development-google7` (same backend, `gs://sidefx-bucket`, prefix `environments/development`) | PLANNED with google 7.46.2. Saved-plan digest `gRyA/7r+XGvToQID4+P3maEwXircy64B0pXYI6GYGNE=` |

The configuration is the two files of revision 1c, sorted and joined (4,347 characters, SHA-256
`873560d8aaafa48e028f75511f335c5bd1eb2f8867861f29a0c64ee7f4b0c721`); it names no credential. The plan: **0 to add,
1 to change, 0 to destroy**. `google_container_cluster.development` is updated in place, and its only change is
`control_plane_endpoints_config.dns_endpoint_config.enable_k8s_tokens_via_dns: false -> true`. The network, the
subnetwork and both project services are no-ops.

The apply flight, prepared up to the owner's approval (promise `gcp-opentofu-apply-r1c-e4a5406ee864`):

| Step | Run | Result |
| --- | --- | --- |
| Promise (`apply-declared-change`) | `b4fca7e1-d13b-491c-99c6-4018114c8e31` | COMMITTED; promise digest `sha256:ec510a4eaf63486ba87c9fd55e1d03342ef98fbf76b752f15ec46f3bb0bb7af1`. It promises to apply exactly the saved plan above and to refuse any other before anything is applied |
| Record, revision 1 (`record-flight-plan`) | `899a79ad-31d1-0576-11a5-ff5e61065f64` | RECORDED, plan digest `80ce4713…`. Its step's basis still called this the first apply through the capability |
| Review and report of revision 1 | `b0554b27-961a-d4aa-e44c-178c22c722ea`, `f9f11bf9-04ea-6b98-cad2-5a7b63458e7c` | CONFORMANT, 0 findings; superseded by revision 2 |
| Record, revision 2 | `cdba9045-3b0b-1ea5-6172-1dc3d5b06192` | RECORDED, plan digest `9e58e20235695d8400a77230928da1dfa3b820998f99c4c2db38068ffc4f7508`. The basis names the two applies already made through the capability (`6cc6a21a`, `b5a75e56`) |
| Review (`review-flight-plan`) | `19d1e043-931f-cce3-3314-1f3d931dc07f` | CONFORMANT, 0 findings |
| Report (`generate-flight-plan-report-md`) | `99d1d47f-37cd-92b7-579d-d8acc809bd6c` | Report digest `sha256:bb8415e3e2f80d71e81b012713a71700f73b7e75d2cf628de8e28915b0dfc69f`; NOT_CLEARED (owner approval missing), NOT_FLOWN |

The one step: `apply-gcp-infrastructure-plan` with workspace `sidefx-514513-development-google7`, saved plan
`gRyA/7r+XGvToQID4+P3maEwXircy64B0pXYI6GYGNE=` and credential reference `gcp-sidefx-514513-infrastructure`, expecting
`APPLIED`. Nothing is applied before the owner approves this digest.
