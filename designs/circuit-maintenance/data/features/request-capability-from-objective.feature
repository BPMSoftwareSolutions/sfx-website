@capability:request-capability-from-objective
Feature: Resolve one objective through the governed lane
  As caller
  I want write a database-defined message to standard output
  So that the configured message is delivered through the sda-json-cli.v1 standard-output interface

  the caller observes the configured message

  Background:
    Given the input agent-objective-request.v1
      | field      | type   | what it is | schema |
      | contractId | const  |            |        |
      | payload    | object |            |        |
    When write a database-defined message to standard output
    Then it ends at one of its outcomes in invoke-database-capability-result.v1
      | outcome | classification | what it means | decided by |
    And it calls its providers
      | step      | provider                    | kind      | takes | spec | what it is asked for |
      | relevance |                             | statement |       |      |                      |
      | resolve   |                             | statement |       |      |                      |
      | invoke    | ScenarioKernel.NodePlatform | platform  |       |      |                      |
