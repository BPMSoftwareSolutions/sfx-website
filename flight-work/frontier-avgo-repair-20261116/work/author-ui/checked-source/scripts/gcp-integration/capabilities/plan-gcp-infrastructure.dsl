capability plan-gcp-infrastructure
intent: Plan an OpenTofu configuration against Google Cloud through the DEPENDENCY opentofu-cli, every step on a declared provider of the estate: opentofu-acquire-port.v1 acquires the declared release (opentofu/opentofu v1.13.2) and keeps it only at its declared SHA-256, sfx-vault-host-read-port.v1 reads the sealed vault file without opening anything, and opentofu-plan-vault-google-port.v1 opens the referenced vault entry inside its own call, gives it to OpenTofu only as GOOGLE_CREDENTIALS in an otherwise emptied process environment, writes the configuration to its workspace under the declared workspace root, runs init, plan to a saved plan and show as JSON in the runtime kernel, digests the saved plan and returns the outcome; the credential is never in the request, the outcome, a trace or a file
outcome: infrastructure-plan.v1 PLANNED with the workspace, the saved plan digest, the plan document and the diagnostics, or PLAN_FAILED with the diagnostics of the command that failed; a credential reference the vault cannot open is the runtime's named refusal
inquiry: What would this OpenTofu configuration change in Google Cloud?
inquiry: Plan the development environment on Google Cloud before anything is applied.
input contract gcp-infrastructure-plan-request.v1 {"type":"object","additionalProperties":false,"required":["workspace","configuration","credentialReference"],"properties":{"workspace":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]{0,62}$"},"configuration":{"type":"string","minLength":1,"maxLength":1048576,"not":{"pattern":"(^|\\n)[ \\t]*(credentials|access_token)[ \\t]*="}},"credentialReference":{"type":"string","minLength":1,"maxLength":200,"pattern":"^[A-Za-z0-9][A-Za-z0-9._-]*$"},"storeLocator":{"const":"%LOCALAPPDATA%\\sfx\\vault"}}}
output contract infrastructure-plan.v1 {"type":"object","additionalProperties":true,"required":["contractId","status","workspace","planDigest"],"properties":{"contractId":{"const":"infrastructure-plan.v1"},"status":{"enum":["PLANNED","PLAN_FAILED"]},"workspace":{"type":"string"},"planDigest":{"type":"string"},"plan":{},"diagnostics":{"type":"object"}}}
cli display outcome as json
scenario plan-gcp-infrastructure root terminal
given: a workspace, an OpenTofu configuration for Google Cloud that declares no secret-bearing resource, data source, output or credential attribute, the vault reference of the infrastructure service account key, and the DEPENDENCY opentofu-cli with its declared release
when: the release is acquired at its declared digest, the sealed vault file is read, the referenced entry is opened inside the plan call and given to OpenTofu only in its process environment, the configuration is written to the workspace, OpenTofu runs init, plan to a saved plan and show as JSON, and the saved plan is digested
then: the outcome is PLANNED with the saved plan digest and the plan document, before anything is applied, or PLAN_FAILED with the init and plan diagnostics; the credential appears in neither
operation plan-gcp-infrastructure.acquire kind invoke-port port plan-gcp-infrastructure-acquire
operation plan-gcp-infrastructure.vault kind invoke-port port plan-gcp-infrastructure-vault
operation plan-gcp-infrastructure.plan kind invoke-port port plan-gcp-infrastructure-plan
platform bind plan-gcp-infrastructure-acquire
platform: opentofu-acquire-port.v1
config: {"providerId":"opentofu-cli-acquire","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"opentofu-cli"}}
platform bind plan-gcp-infrastructure-vault
platform: sfx-vault-host-read-port.v1
config: {"providerId":"sfx-vault-file-host","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-file"}}
platform bind plan-gcp-infrastructure-plan
platform: opentofu-plan-vault-google-port.v1
config: {"providerId":"opentofu-cli-plan-vault-google","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"opentofu-cli"}}
