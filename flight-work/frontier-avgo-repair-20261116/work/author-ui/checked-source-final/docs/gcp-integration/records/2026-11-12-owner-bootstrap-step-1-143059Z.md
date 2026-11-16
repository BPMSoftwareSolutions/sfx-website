# Owner bootstrap, step 1: incomplete (2026-11-12)

Project `sidefx-514513`, region `us-east4`. Mode: execute. 2026-11-12T14:30:59.312Z to 2026-11-12T14:31:32.424Z, gcloud 593.0.0. The billing account is recorded by its SHA-256 only. Each evidence value is the SHA-256 of the resource as read back after the step (canonical JSON).

| Step | Result | Resource | Evidence | Detail |
| --- | --- | --- | --- | --- |
| identity | reused | the signed-in owner account | `sha256:356106bc767c8329d6ab342be7f634f065e9eed4d6f1d890e6e128faab9a8c73` |  |
| project | reused | projects/sidefx-514513 (number 146446375475) | `sha256:50edff23f1c1f67b7f97596c779fa92a25c21a8a53d3941fb0217afb71a5d2eb` |  |
| billing | reused | projects/sidefx-514513 → the supplied billing account (sha256:c7871556fd86…) | `sha256:8ef29400ff6e61e98368d08d56cb88211c8fcc8fda68e5e237c8ad491bb08d8f` |  |
| services | reused | serviceusage.googleapis.com, cloudresourcemanager.googleapis.com, cloudbilling.googleapis.com, billingbudgets.googleapis.com, iam.googleapis.com, iamcredentials.googleapis.com, storage.googleapis.com, compute.googleapis.com, container.googleapis.com | `sha256:2216de9a0b1d8d5c5e44f0d13536b536ac9465e36f3daffdbe861a28beb00682` |  |
| budget | failed | budgets |  |   reason: SERVICE_DISABLED |
| state bucket | reused | gs://sidefx-bucket (US, uniform access, public access prevented, versioned) | `sha256:a91b8db709888e6388f7189c854811c387f10387111446061eb4ac65b5bdea66` |  |
| infrastructure account | reused | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com | `sha256:d71d4721a00716a73f5a011ba98a2bbcadcbd783101ceeceb49079a7d38aeefe` |  |
| role roles/compute.networkAdmin | granted | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com on projects/sidefx-514513 | `sha256:116948c5191282d546f57f511f860a25a558b9ed65946096be0766bd0f95dd12` |  |
| role roles/container.clusterAdmin | granted | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com on projects/sidefx-514513 | `sha256:9dd637e238a1816b63a4b2343e7e3ea513c332fe5668ff1ba5eccecacbf36b16` |  |
| role roles/serviceusage.serviceUsageAdmin | granted | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com on projects/sidefx-514513 | `sha256:ff9b0e1923ee117c04570e1e57111cec99c5d2e49711ef726b629d69ada0c1ec` |  |
| bucket role roles/storage.objectAdmin | granted | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com on gs://sidefx-bucket | `sha256:3a98533dc3fca89c278ff8f05c13f46ab7d6a233d5ad3cb558e7ba6363565fd7` |  |
| act as the Compute default account | granted | sfx-infrastructure@sidefx-514513.iam.gserviceaccount.com on 146446375475-compute@developer.gserviceaccount.com | `sha256:e19298b5ca0d3a189263696a9457595a5e7b61660dbfd96a3f28d5acf77f5e28` |  |
