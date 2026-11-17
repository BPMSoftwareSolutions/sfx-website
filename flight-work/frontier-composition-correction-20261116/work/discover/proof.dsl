capability compose-by-reference-proof
intent: Generate the executive financial report for a ticker by calling the capability that already does it, bound as the provider of one operation.
outcome: the report capability's own outcome, as it answered it.
inquiry: Generate the executive financial report for MSFT.
inquiry: What does the executive financial report say for this ticker?
input contract compose-by-reference-proof-request.v1 {"type":"object","additionalProperties":false,"required":["ticker"],"properties":{"ticker":{"type":"string","minLength":1,"maxLength":12}}}
output contract compose-by-reference-proof-result.v1 {"type":"object","additionalProperties":true,"required":["contractId","status"],"properties":{"contractId":{"type":"string"},"status":{"type":"string"}}}
cli display outcome as json
scenario compose-by-reference-proof root terminal
given: a ticker
when: the declared report capability is called with it
then: the outcome is what that capability answered
operation compose-by-reference-proof.report uses provider generate-executive-financial-report
outcome from compose-by-reference-proof.report $
