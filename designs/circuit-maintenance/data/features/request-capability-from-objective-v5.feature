@capability:request-capability-from-objective-v5
Feature: Request capability from objective v5
  As caller
  I want Act on a person's natural-language objective the way an agent does: recall what the estate remembers for them, then turn by turn let the model look up, verify and act through one declared MCP capability at a time, read each actual result before the next action, and correct its input when a call is refused or finds nothing, until it answers the person with what it did and found; then remember what it learned and retain the conversation, every turn with its result
  So that Act on a person's natural-language objective the way an agent does: recall what the estate remembers for them, then turn by turn let the model look up, verify and act through one declared MCP capability at a time, read each actual result before the next action, and correct its input when a call is refused or finds nothing, until it answers the person with what it did and found; then remember what it learned and retain the conversation, every turn with its result

  objective-pursuit.v1 with the reply to the person, the last call in the objective-capability-result fields (capabilityId, childStatus, childDisposition, invocationResult, summary), every turn with its actual result status, what was remembered and the retained conversation

  Background:
    Given the input objective-pursuit-request.v1
      | field          | type   | what it is | schema |
      | objective      | string |            |        |
      | principalId    | string |            |        |
      | conversationId | string |            |        |
      | contractId     | string |            |        |
      | payload        | object |            |        |
    When Act on a person's natural-language objective the way an agent does: recall what the estate remembers for them, then turn by turn let the model look up, verify and act through one declared MCP capability at a time, read each actual result before the next action, and correct its input when a call is refused or finds nothing, until it answers the person with what it did and found; then remember what it learned and retain the conversation, every turn with its result
    Then it ends at one of its outcomes in objective-pursuit-request.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step             | provider                            | kind      | takes | spec | what it is asked for |
      | remember-prepare | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | remember         | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | record-prepare   | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | record           | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | return           | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
