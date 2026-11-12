# Owner bootstrap, step 2: inspected (2026-11-12)

Cluster `sfx-development` (project `sidefx-514513`, `us-east4`), namespace `sfx-subjects`. Mode: inspect. 2026-11-12T17:50:24.048Z to 2026-11-12T17:50:33.454Z, gcloud 593.0.0. Run as the signed-in owner through the DNS-based endpoint with Google IAM credentials. Each evidence value is the SHA-256 of the object as read back (canonical JSON of its identity and the fields the manifest sets).

| Step | Result | Resource | Evidence | Detail |
| --- | --- | --- | --- | --- |
| cluster | reused | projects/sidefx-514513/locations/us-east4/clusters/sfx-development (RUNNING, GKE 1.36.4-gke.2377000, DNS endpoint gke-254ca686159e494ca1135a892d09e05b4291-146446375475.us-east4.gke.goog) | `sha256:b8a9ae4db122bad3443dffc20503671d17b22e1369b91d868f2ec1ccefbcf094` | Kubernetes tokens on the DNS endpoint: not allowed |
| Namespace | would-create | Namespace sfx-subjects |  |  |
| ServiceAccount | would-create | ServiceAccount sfx-subjects/sfx-assessor |  |  |
| Role | would-create | Role sfx-subjects/sfx-assessor-read |  |  |
| RoleBinding | would-create | RoleBinding sfx-subjects/sfx-assessor-read |  |  |
| Secret | would-create | Secret sfx-subjects/sfx-assessor-token |  |  |
| Deployment | would-create | Deployment sfx-subjects/hello-app |  |  |

**Token Secret** `sfx-subjects/sfx-assessor-token`: not filled. Its value was not read by this runbook.

**Subject** `sfx-subjects/hello-app` (hello-app 1.0, `sha256:649188051906c9df7f87fb2ef04a21acbdb009c0877fa67b3132b83230411f6e`): 0 available; 0 of 0 pods ready; 0 on the pinned digest.

**Assessor access** (`system:serviceaccount:sfx-subjects:sfx-assessor`, SubjectAccessReview): 8 of 15 expectations hold.

| Verb | Resource | Namespace | Expected | Actual |
| --- | --- | --- | --- | --- |
| get | apps/deployments | sfx-subjects | allowed | refused |
| list | apps/deployments | sfx-subjects | allowed | refused |
| watch | apps/deployments | sfx-subjects | allowed | refused |
| list | apps/replicasets | sfx-subjects | allowed | refused |
| get | pods | sfx-subjects | allowed | refused |
| list | pods | sfx-subjects | allowed | refused |
| get | pods/proxy | sfx-subjects | allowed | refused |
| get | secrets | sfx-subjects | refused | refused |
| list | secrets | sfx-subjects | refused | refused |
| create | pods | sfx-subjects | refused | refused |
| create | pods/exec | sfx-subjects | refused | refused |
| update | apps/deployments | sfx-subjects | refused | refused |
| delete | apps/deployments | sfx-subjects | refused | refused |
| get | pods | kube-system | refused | refused |
| list | pods | (all) | refused | refused |
