@capability:argv-provider
Feature: Read the process arguments
  As caller
  I want Read the process arguments through the declared port
  So that Read the process arguments through the declared port

  the declared outcome is returned

  Background:
    Given the input argv-provider-request.v1
      | field      | type  | what it is | schema |
      | contractId | const |            |        |
    When Read the process arguments through the declared port
    Then it ends at one of its outcomes in argv-provider-result.v1
      | outcome | classification | what it means | decided by |
    And it calls its providers
      | step | provider                       | kind     | takes | spec | what it is asked for |
      | 0    | argv-provider.provideArguments | platform |       |      |                      |
