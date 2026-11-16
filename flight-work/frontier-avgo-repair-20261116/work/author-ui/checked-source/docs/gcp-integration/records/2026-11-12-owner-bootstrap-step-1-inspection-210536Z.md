# Owner bootstrap, step 1: inspected (2026-11-12)

Project `sidefx-514513`, region `us-east4`. Mode: inspect. 2026-11-12T21:05:36.822Z to 2026-11-12T21:05:46.070Z, gcloud 593.0.0. The billing account is recorded by its SHA-256 only. Each evidence value is the SHA-256 of the resource as read back after the step (canonical JSON).

| Step | Result | Resource | Evidence | Detail |
| --- | --- | --- | --- | --- |
| identity | reused | the signed-in owner account | `sha256:356106bc767c8329d6ab342be7f634f065e9eed4d6f1d890e6e128faab9a8c73` |  |
| project | reused | projects/sidefx-514513 (number 146446375475) | `sha256:50edff23f1c1f67b7f97596c779fa92a25c21a8a53d3941fb0217afb71a5d2eb` |  |
| billing | reused | projects/sidefx-514513 → the supplied billing account (sha256:c7871556fd86…) | `sha256:8ef29400ff6e61e98368d08d56cb88211c8fcc8fda68e5e237c8ad491bb08d8f` |  |
| services | reused | serviceusage.googleapis.com, cloudresourcemanager.googleapis.com, cloudbilling.googleapis.com, billingbudgets.googleapis.com, iam.googleapis.com, iamcredentials.googleapis.com, storage.googleapis.com, compute.googleapis.com, container.googleapis.com | `sha256:2216de9a0b1d8d5c5e44f0d13536b536ac9465e36f3daffdbe861a28beb00682` |  |
| budget | reused | sidefx-514513 development (100, USD) | `sha256:4899f55326540996809da709257037b3a013f50125bd9ed01b2dc29174db3a8e` |  |
| state bucket | reused | gs://sidefx-bucket (US, uniform access, public access prevented, versioned) | `sha256:e79f9d7546ae61ae7a5fb9a864cff536741d50fdda0908e48bec9984e5367de2` |  |
| infrastructure account | reused | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com | `sha256:d71d4721a00716a73f5a011ba98a2bbcadcbd783101ceeceb49079a7d38aeefe` |  |
| role roles/compute.networkAdmin | reused | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com on projects/sidefx-514513 |  |  |
| role roles/container.clusterAdmin | reused | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com on projects/sidefx-514513 |  |  |
| role roles/serviceusage.serviceUsageAdmin | reused | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com on projects/sidefx-514513 |  |  |
| bucket role roles/storage.objectAdmin | reused | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com on gs://sidefx-bucket |  |  |
| act as the Compute default account | reused | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com on 146446375475-compute@developer.gserviceaccount.com |  |  |
