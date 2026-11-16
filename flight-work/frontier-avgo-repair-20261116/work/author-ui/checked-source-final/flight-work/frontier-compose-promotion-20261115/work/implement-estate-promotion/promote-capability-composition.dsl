capability promote-capability-composition
intent: Promote one saved composition candidate that carries the complete authority of an imported capability into a new admitted capability under a selected target identity - re-express the authority as capability DSL with only its source-owned identifiers mapped to the target, compile it with compile-capability-dsl and prove it equal to the identity-mapped source, declare it through apply-declared-change (capability-from-dsl) and read the installed declaration back with read-declared-capability-document
outcome: composition-promotion-result.v1 PROMOTED with the candidate, source, target, identity mapping, projected DSL, proof cases and the installed declaration; NOT_ADMITTED when the declared change does not commit; NOT_EQUIVALENT when the installed declaration differs; a stale source pin, an existing target, an inexpressible source or a failed compiled-equivalence proof is a named refusal before anything is declared
inquiry: Promote this saved composition into a new capability.
inquiry: Clone this imported capability under a new identity through Compose.
inquiry: Turn the composition draft into an admitted, reusable capability.
input contract composition-promotion-request.v1 {"type":"object","additionalProperties":false,"required":["contractId","principalId","compositionId","candidate","target","proof"],"properties":{"contractId":{"const":"composition-promotion-request.v1"},"principalId":{"type":"string","pattern":"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"},"compositionId":{"type":"string","pattern":"^m[0-9a-z]{12}$"},"candidate":{"type":"object","additionalProperties":false,"required":["revision","digest","source","cards","bindings"],"properties":{"revision":{"type":"integer","minimum":1,"maximum":999999},"digest":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"basis":{"type":"object"},"source":{"type":"object","additionalProperties":false,"required":["capabilityId","namespaceId","capabilityRevision","documentDigest","document"],"properties":{"capabilityId":{"type":"string","pattern":"^[a-z0-9][a-z0-9.-]{0,199}$"},"namespaceId":{"const":"sidefx:capabilities"},"capabilityRevision":{"type":"string","pattern":"^[0-9]{1,18}$"},"documentDigest":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"document":{"type":"object","required":["document","capabilityId","scenarios"],"properties":{"document":{"const":"sidefx-capability-authority.v1"},"capabilityId":{"type":"string","pattern":"^[a-z0-9][a-z0-9.-]{0,199}$"},"scenarios":{"type":"array","minItems":1,"maxItems":200,"items":{"type":"object"}}}}}},"cards":{"type":"array","maxItems":200,"items":{"type":"object"}},"bindings":{"type":"array","maxItems":400,"items":{"type":"object"}}}},"target":{"type":"object","additionalProperties":false,"required":["capabilityId","namespaceId"],"properties":{"capabilityId":{"type":"string","pattern":"^[a-z0-9][a-z0-9.-]{0,199}$"},"namespaceId":{"const":"sidefx:capabilities"}}},"proof":{"type":"object","additionalProperties":false,"required":["cases"],"properties":{"cases":{"type":"array","minItems":1,"maxItems":4,"items":{"type":"object","additionalProperties":false,"required":["caseId","kind"],"properties":{"caseId":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]{0,63}$"},"kind":{"enum":["compiled-equivalence","installed-equivalence"]}}}}}}}}
output contract composition-promotion-result.v1 {"type":"object","additionalProperties":true,"required":["contractId","status"],"properties":{"contractId":{"const":"composition-promotion-result.v1"},"status":{"enum":["PROMOTED","NOT_ADMITTED","NOT_EQUIVALENT"]},"principalId":{"type":["string","null"]},"compositionId":{"type":["string","null"]},"candidate":{"type":["object","null"],"properties":{"revision":{"type":["integer","null"]},"digest":{"type":["string","null"]}}},"source":{"type":["object","null"],"properties":{"capabilityId":{"type":"string"},"namespaceId":{"type":"string"},"capabilityRevision":{"type":["string","null"]},"documentDigest":{"type":["string","null"]}}},"target":{"type":["object","null"],"properties":{"capabilityId":{"type":"string"},"namespaceId":{"type":"string"}}},"mapping":{"type":["array","null"],"items":{"type":"object","required":["kind","source","target"],"properties":{"kind":{"enum":["capability","scenario","operation","port"]},"source":{"type":"string"},"target":{"type":"string"}}}},"dsl":{"type":["object","null"],"properties":{"digest":{"type":["string","null"]},"bytes":{"type":["integer","null"]},"text":{"type":["string","null"]}}},"compiled":{"type":["object","null"]},"proof":{"type":["array","null"],"items":{"type":"object","required":["kind","passed"],"properties":{"kind":{"enum":["compiled-equivalence","installed-equivalence"]},"passed":{"type":"boolean"},"comparedNodes":{"type":["integer","null"]},"differences":{"type":["string","null"]}}}},"proofCases":{"type":["array","null"]},"disposition":{"type":["string","null"]},"admission":{"$comment":"The declared change receipt as the lifecycle answered it, kept open."},"installed":{"type":["object","null"],"properties":{"documentInstalled":{"type":"boolean"},"documentDigest":{"type":["string","null"]},"capabilityRevision":{"type":["string","null"]}}},"isMcpTooling":{"type":["boolean","null"]}}}
cli display outcome as json
scenario promote-capability-composition root terminal
given: a saved composition candidate carrying the complete imported authority of a declared capability, its source pins, a target identity not yet declared and the proof cases
when: the authority is re-expressed as DSL under the target identity, compiled and proven equal to the identity-mapped source, declared through the capability-from-dsl change and read back
then: the new capability is declared and discoverable with its mapping, DSL, proof results and declaration receipt, or the request is refused before anything is declared
operation promote-capability-composition.prepare kind invoke-port port promote-capability-composition-prepare-port
operation promote-capability-composition.compile kind invoke-port port promote-capability-composition-dispatch-port
operation promote-capability-composition.admit kind invoke-port port promote-capability-composition-admit-port
operation promote-capability-composition.apply kind invoke-port port promote-capability-composition-dispatch-port
operation promote-capability-composition.discover kind invoke-port port promote-capability-composition-discover-port
operation promote-capability-composition.readback kind invoke-port port promote-capability-composition-dispatch-port
operation promote-capability-composition.return kind invoke-port port promote-capability-composition-return-port
bind promote-capability-composition-prepare-port
platform: sda-embodiment-plan-port.v1
provider: sda-declared-read-graph-provider.v1
statement: EXEC analysis.compose_promotion_step @input=@input,@estate_model_pk=@estate_model_pk,@step=N'prepare';
result: value
platform bind promote-capability-composition-dispatch-port
platform: generic-capability-invocation.v1
config: {"authoritySource":"DATABASE","capabilityIdPath":"executionTarget","requestPath":"dispatchRequest","namespacePath":"executionNamespace","scenarioPath":"executionScenario","resultPath":"result","lineageMode":"retain-nested-execution","providerId":"ScenarioKernel.NodePlatform"}
bind promote-capability-composition-admit-port
platform: sda-embodiment-plan-port.v1
provider: sda-declared-read-graph-provider.v1
statement: EXEC analysis.compose_promotion_step @input=@input,@estate_model_pk=@estate_model_pk,@step=N'admit';
result: value
bind promote-capability-composition-discover-port
platform: sda-embodiment-plan-port.v1
provider: sda-declared-read-graph-provider.v1
statement: EXEC analysis.compose_promotion_step @input=@input,@estate_model_pk=@estate_model_pk,@step=N'discover';
result: value
bind promote-capability-composition-return-port
platform: sda-embodiment-plan-port.v1
provider: sda-declared-read-graph-provider.v1
statement: EXEC analysis.compose_promotion_step @input=@input,@estate_model_pk=@estate_model_pk,@step=N'return';
result: value