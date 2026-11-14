# Authoring governance and review gates

**2026-11-14. Status: enforced target requirements; implementation remains nonconformant.** This supersedes the completion implications of the authoring port's as-built record at `70ed3b9`. No production behavior or Host API operation is changed by this governance work.

The authoring foundation must support the accepted document domain through generic contracts. A prose objective's size, a consumer keyword allowlist, a profile label, or a passing fake response cannot redefine that domain. Per-request resource budgets remain valid; complete artifacts need contracted delivery/reference mechanisms and complete verification, without truncation or silent loss.

## Rules and observations

| Rule | Contract enforcement | Actual measurement |
|---|---|---|
| Requests conform to the selected producer contract | `observed/authoring-contract-fidelity` | Independently validate the request rendered by the real consumer against a qualified contract. The source proof profile requires `expectPath` and `expectEquals`; forwarding the website's nested `expect` is a contract error. |
| Accepted documents remain checkable | `observed/authoring-transport` | Discover the check form and its proposed conversation through the real HTTP journey. A document accepted by import but refused because its source exceeds an objective fails. |
| A result belongs to the particular invocation | `observed/authoring-evidence` v2 | Compare the final CALL associated with `invocationResult` to the requested input and retained target. An earlier matching call to the same capability is not evidence for the final result. |
| Claimed successful verification carries its required evidence | `observed/authoring-contract-fidelity` | Validate the actual retained result against the qualified result contract. A composed clone with an empty fidelity collection fails even if the consumer calls it merely an answer. |
| Profile obligations are resolved and represented | `observed/authoring-contract-fidelity` | Read the actual view's `profileVerification` value. The target internal contract requires the resolved profile revision/digest, its obligations and evidence references; a bare profile ID is insufficient. |
| Consumer restrictions do not suppress the independent validator | `observed/authoring-validation` v2 | Evaluate Draft 2020-12 contracts with the independent validator even when the consumer vocabulary rejects them. Compare actual stored/rendered case verdicts with those independent results. |
| Transport remains the established API | Existing `architecture/sfx-api-boundary` and `observed/authoring-independence` | Measure the actual operations exercised; the inherited advisory operation remains a violation. |

The request/result/profile qualification rules are versioned schema definitions, referenced by the cases. A fixture selects a contract and supplies variation; it cannot redefine the acceptance rule. The definition for the legacy proof request is a source-qualified profile contract, not a universal restriction on authoring expectations. Its provenance is the platform component source at `1b56b2a92592085f5d3e81bfa19891bb918081f0`, not a new claim about the current live estate.

The proposed `profileVerification` shape is an internal consumer measurement target, not an invented Host API response. Its structural gate is necessary but not sufficient: filling those fields locally must not be accepted as proof of estate origin. Implementation must verify the profile and obligations against authorized delivery for the exact revision, and extend the shared receipt measurements accordingly. No live profile publication or execution was certified in this review.

## One qualification mechanism

`workbench/authoring-case` v2 governs the case documents. It supports qualification-contract references; JSON-pointer requirements over actual stored/view data; and sequences of calls with their supplied request text. The existing `test/helpers/workbench-author.js` drives them through the running app. `authoring-measure.js` measures JSON Schema violations and call associations. Neither helper contains capability-specific acceptance branches.

The cases include ordinary proof requests, missing clone evidence, unresolved profile obligations, repeated calls to one checker, an artifact larger than an objective, and standard schema vocabulary. The existing ordinary and adversarial cases remain. New business subjects use the same mechanisms.

All observations remain in `contracts/manifest.json` and `contracts/boundaries.json` and run under the existing generic contract suite. Schema examples describe valid target results. Missing measurements, missing boundary values and incompatible results fail; there are no skips, expected-failure wrappers or case allowlists. Production behavior has deliberately not been changed to disguise these reds.

## Completion and ownership

The source review reproduced two concrete defects: the website's valid proof case is refused by the source component because its expectation fields have the wrong shape; and a result from a later call can be labelled exact evidence for an earlier request to the same capability. The current fixture mechanism had supplied successful answers without testing either relationship.

Completion requires the shared observations to pass for the actual implementation, plus source-verified/live evidence where ownership crosses the consumer boundary. A green schema check of a fake response proves only that exercised boundary. Retaining the same consumer files during a local crawl does not establish live admission, fulfilled obligations or full release independence.

The security coverage gap recorded for G3/G7/G11/G12 is still separate work: these observations do not claim to exercise every new post under hostile credentials or outages. The established API violation is also still open. Neither is waived by this record or by leaving a target observation red. A release cannot be called conformant while its required gates fail.

## Verified result

`node --test test`: **459 tests, 449 passing, 10 failing, zero skipped**. Four newly failing observation contracts expose the six review gaps: validation, evidence binding, boundary contract fidelity (request, profile and result), and transport. The existing permitted/exercised API surface, continuity, program-authority and authoring-independence failures remain; the failed observed-suite parent is included in the reported total.

Generation check, TypeScript check, the schema version gate against `HEAD` (388 authored contracts) and whitespace check pass. The generic observed runner reports every violating observation within a contract, rather than stopping at the first. Runtime source and public assets are unchanged.

`npm test` now targets `test/` explicitly. Unqualified `node --test` also discovered other checkouts under `.claude/worktrees`; those results are not this checkout's qualification. Tool self-tests remain separately invoked under the existing testing policy.
