@capability:request-capability-from-objective-v4
Feature: Resolve one objective through the governed lane, summarized
  As caller
  I want turn one caller objective into exactly one admitted governed capability invocation
  So that turn one caller objective into exactly one admitted governed capability invocation

  the invoked capability result returns to the caller as the scenario outcome

  Background:
    Given the input agent-objective-request.v1
      | field      | type   | what it is | schema |
      | contractId | const  |            |        |
      | payload    | object |            |        |
    When turn one caller objective into exactly one admitted governed capability invocation
    Then it ends at one of its outcomes in invoke-database-capability-summary-result.v1
      | outcome              | classification | what it means | decided by |
      | ADMITTED             | success        |               |            |
      | PROVIDER_UNAVAILABLE | failure        |               |            |
      | REFUSED              | failure        |               |            |
    And it calls its providers
      | step         | provider                    | kind       | takes | spec | what it is asked for |
      | operation.1  |                             | statement  |       |      |                      |
      | operation.4  | google/gemini-select        | capability |       |      |                      |
      | operation.5  |                             | statement  |       |      |                      |
      | operation.7  | ScenarioKernel.NodePlatform | platform   |       |      |                      |
      | operation.10 | google/gemini-summary       | capability |       |      |                      |
