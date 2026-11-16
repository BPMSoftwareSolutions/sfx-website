# Owner bootstrap, step 1: incomplete (2026-11-12)

Project `sidefx-514513`, region `us-east4`. Mode: execute. 2026-11-12T14:28:08.982Z to 2026-11-12T14:29:38.803Z, gcloud 593.0.0. The billing account is recorded by its SHA-256 only. Each evidence value is the SHA-256 of the resource as read back after the step (canonical JSON).

| Step | Result | Resource | Evidence | Detail |
| --- | --- | --- | --- | --- |
| identity | reused | the signed-in owner account | `sha256:356106bc767c8329d6ab342be7f634f065e9eed4d6f1d890e6e128faab9a8c73` |  |
| project | reused | projects/sidefx-514513 (number 146446375475) | `sha256:50edff23f1c1f67b7f97596c779fa92a25c21a8a53d3941fb0217afb71a5d2eb` |  |
| billing | reused | projects/sidefx-514513 → the supplied billing account (sha256:c7871556fd86…) | `sha256:8ef29400ff6e61e98368d08d56cb88211c8fcc8fda68e5e237c8ad491bb08d8f` |  |
| services | enabled | cloudresourcemanager.googleapis.com, cloudbilling.googleapis.com, billingbudgets.googleapis.com, iam.googleapis.com, iamcredentials.googleapis.com, compute.googleapis.com, container.googleapis.com | `sha256:2216de9a0b1d8d5c5e44f0d13536b536ac9465e36f3daffdbe861a28beb00682` |  |
| budget | created | sidefx-514513 development (100 USD) | `sha256:4899f55326540996809da709257037b3a013f50125bd9ed01b2dc29174db3a8e` |  |
| state bucket | updated | gs://sidefx-bucket (US, uniform access, public access prevented, versioned) | `sha256:a91b8db709888e6388f7189c854811c387f10387111446061eb4ac65b5bdea66` |  |
| infrastructure account | failed | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com |  | Service account email: sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com |
