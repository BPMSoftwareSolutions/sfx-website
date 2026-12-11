@capability:request-capability-from-objective-v2
Feature: Capture summary request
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
      | REFUSED              | failure        |               |            |
      | PROVIDER_UNAVAILABLE | failure        |               |            |
    And it calls its providers
      | step      | provider                    | kind      | takes | spec | what it is asked for |
      | relevance |                             | statement |       |      |                      |
      | resolve   |                             | statement |       |      |                      |
      | invoke    | ScenarioKernel.NodePlatform | platform  |       |      |                      |
