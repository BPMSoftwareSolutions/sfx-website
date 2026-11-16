capability apply-gcp-infrastructure-plan
intent: Apply a saved OpenTofu plan to Google Cloud through the DEPENDENCY opentofu-cli, every step on a declared provider of the estate: opentofu-acquire-port.v1 acquires the declared release and keeps it only at its declared SHA-256, sfx-vault-host-read-port.v1 reads the sealed vault file without opening anything, and opentofu-apply-vault-google-port.v1 digests the saved plan of the workspace under the declared workspace root and goes on only when that digest is the one requested, then opens the referenced vault entry inside its own call, gives it to OpenTofu only as GOOGLE_CREDENTIALS in an otherwise emptied process environment, applies the saved plan and shows the resulting state as JSON in the runtime kernel; the credential is never in the request, the outcome, a trace or a file
outcome: infrastructure-apply.v1 APPLIED or APPLY_FAILED with the workspace, the applied plan digest, the apply diagnostics and the resulting state; a saved plan that is missing or does not match the requested digest is refused before the vault entry is opened or anything is applied
inquiry: Apply the Google Cloud plan I approved.
input contract gcp-infrastructure-apply-request.v1 {"type":"object","additionalProperties":false,"required":["workspace","planDigest","credentialReference"],"properties":{"workspace":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]{0,62}$"},"planDigest":{"type":"string","pattern":"^[A-Za-z0-9+/]{43}=$"},"credentialReference":{"type":"string","minLength":1,"maxLength":200,"pattern":"^[A-Za-z0-9][A-Za-z0-9._-]*$"},"storeLocator":{"const":"%LOCALAPPDATA%\\sfx\\vault"}}}
output contract infrastructure-apply.v1 {"type":"object","additionalProperties":true,"required":["contractId","status","workspace"],"properties":{"contractId":{"const":"infrastructure-apply.v1"},"status":{"enum":["APPLIED","APPLY_FAILED"]},"workspace":{"type":"string"},"apply":{"type":"object"},"state":{}}}
cli display outcome as json
scenario apply-gcp-infrastructure-plan root terminal
given: a workspace holding a saved plan, the digest of the saved plan the owner approved, the vault reference of the infrastructure service account key, and the DEPENDENCY opentofu-cli with its declared release
when: the release is acquired at its declared digest, the sealed vault file is read, the saved plan is digested and compared with the requested digest, and only then is the referenced entry opened inside the apply call and given to OpenTofu in its process environment while it applies the saved plan and shows the resulting state
then: the outcome is APPLIED or APPLY_FAILED with the apply diagnostics and the resulting state of exactly the requested saved plan; the credential appears in neither
operation apply-gcp-infrastructure-plan.acquire kind invoke-port port apply-gcp-infrastructure-plan-acquire
operation apply-gcp-infrastructure-plan.vault kind invoke-port port apply-gcp-infrastructure-plan-vault
operation apply-gcp-infrastructure-plan.apply kind invoke-port port apply-gcp-infrastructure-plan-apply
platform bind apply-gcp-infrastructure-plan-acquire
platform: opentofu-acquire-port.v1
config: {"providerId":"opentofu-cli-acquire","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"opentofu-cli"}}
platform bind apply-gcp-infrastructure-plan-vault
platform: sfx-vault-host-read-port.v1
config: {"providerId":"sfx-vault-file-host","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-file"}}
platform bind apply-gcp-infrastructure-plan-apply
platform: opentofu-apply-vault-google-port.v1
config: {"providerId":"opentofu-cli-apply-vault-google","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"opentofu-cli"}}
