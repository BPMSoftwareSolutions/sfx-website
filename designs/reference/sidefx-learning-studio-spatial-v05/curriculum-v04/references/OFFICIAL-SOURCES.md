# Provider, framework and standards reading index

**Checked during design:** 18 November 2026. Verify edition, version and operational limits again before the course is shipped or a lab is run. Provider documentation is an external source, not the SideFX canonical authority, and does not imply a lab was executed.

The IDs below are referenced by `specs/curriculum.json` and the path briefs. The in-app reader should show a relevant excerpt/summary with provenance, and distinguish **published documentation** from actual repository code and test results. Licensing and source-access constraints apply. An official docs link may appear as provenance; it must not be the sole way to inspect a concept in the Studio.

| ID | Primary source | What it can support | What it cannot support |
|---|---|---|---|
| `gke-autopilot` | https://docs.cloud.google.com/kubernetes-engine/docs/concepts/autopilot-overview | GKE Autopilot's operational model, resource and workload constraints | Your workload's SLO, cost or need for Kubernetes |
| `gke-best-practices` | https://docs.cloud.google.com/kubernetes-engine/docs/best-practices | Published Kubernetes/GKE design considerations | A particular cluster is secure or resilient |
| `gke-workload-identity` | https://docs.cloud.google.com/kubernetes-engine/docs/concepts/workload-identity | GKE workload federation and identity boundary | Correct IAM grants for a specific tenant or application |
| `apigee-oauth` | https://docs.cloud.google.com/apigee/docs/api-platform/reference/policies/oauthv2-policy | Apigee OAuthV2 token policy capabilities | Validating every external issuer's JWT or domain authorization |
| `apigee-quota` | https://docs.cloud.google.com/apigee/docs/api-platform/reference/policies/quota-policy | Quota policy, counters and limits; difference from SpikeArrest | Real traffic behavior absent a qualified deployment |
| `spanner-transactions` | https://docs.cloud.google.com/spanner/docs/transactions | Spanner transaction models and isolation guarantees | Atomicity with an external HTTP API |
| `spanner-emulator` | https://docs.cloud.google.com/spanner/docs/emulator | Local testing API, emulator limitations | Cloud IAM, real latency, production concurrency/performance |
| `memorystore` | https://docs.cloud.google.com/memorystore/docs | Valkey, Redis/cluster products and managed-cache choices | Cache as authoritative financial state or full inter-product compatibility |
| `storage-consistency` | https://docs.cloud.google.com/storage/docs/consistency | Strong object read/write/listing guarantees, eventual IAM change propagation | Global transactional consistency with a database |
| `storage-versioning` | https://docs.cloud.google.com/storage/docs/object-versioning | Object-version protection and limitations | Recovery from bucket deletion by versioning alone |
| `terraform-tests` | https://developer.hashicorp.com/terraform/language/tests | `terraform test`, plan/apply behavior, mocks | Evidence of no cloud effect unless the actual test mode is known |
| `helm-upgrade` | https://helm.sh/docs/intro/using_helm/ | Helm release, upgrade and rollback behavior | Reversal of DB changes or external business effects |
| `cloud-build` | https://docs.cloud.google.com/build/docs/build-config-file-schema | Cloud Build pipeline steps and provenance options | Validated runtime security or the deployed application's SLO |
| `cloud-deploy` | https://docs.cloud.google.com/deploy/docs/overview | Release, promotion, rollout, approval and rollback model | Recovery of irreversibly committed external work |
| `oauth-bcp` | https://www.rfc-editor.org/rfc/rfc9700.html | Current OAuth 2.0 security BCP, including PKCE/redirect protections and token replay | A live IdP's configuration, identity or domain authorization |
| `oidc-core` | https://openid.net/specs/openid-connect-core-1_0.html | OIDC login/ID-token meaning and validation | Use of ID tokens as generic authorization bearer tokens |
| `otel-conventions` | https://opentelemetry.io/docs/concepts/semantic-conventions/ | Common telemetry naming conventions | That a trace was recorded or a customer's transaction fulfilled |

## Standards that should be added for the next authored lessons

- RFC 6749 — OAuth 2.0 framework: https://www.rfc-editor.org/rfc/rfc6749
- RFC 7636 — PKCE: https://www.rfc-editor.org/rfc/rfc7636
- RFC 9449 — DPoP: https://www.rfc-editor.org/rfc/rfc9449
- RFC 8705 — OAuth mutual TLS: https://www.rfc-editor.org/rfc/rfc8705
- OpenTelemetry specification: https://opentelemetry.io/docs/specs/otel/
- NIST SP 800-207 — Zero Trust Architecture: https://csrc.nist.gov/pubs/sp/800/207/final
- NIST SP 800-218 — Secure Software Development Framework: https://csrc.nist.gov/pubs/sp/800/218/final
- Google SRE workbook: https://sre.google/workbook/table-of-contents/

**Editorial note:** When standards differ in their normative force, retain exact MUST/SHOULD/MAY wording in the cited specification. For example, RFC 9700 requires PKCE for public OAuth clients, while recommending it for confidential clients under its stated conditions. A course must not flatten that distinction into a made-up universal MUST.
