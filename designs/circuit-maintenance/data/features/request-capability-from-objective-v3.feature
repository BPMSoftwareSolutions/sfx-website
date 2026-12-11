@capability:request-capability-from-objective-v3
Feature: Request capability from objective v3
  As caller
  I want Pursue the unchanged objective: one System One selection per needed action, bounded generative arguments, direct capability invocation and outcome-driven completion. Retain actual results and resume completed work.
  So that Pursue the unchanged objective: one System One selection per needed action, bounded generative arguments, direct capability invocation and outcome-driven completion. Retain actual results and resume completed work.

  objective-pursuit.v1 with the actual capability result, retained request and turns, and an answer or continuation. No repeated initial ranking, pre-dispatch artifact call or post-outcome confidence vote.

  Background:
    Given the input objective-pursuit-request.v1
      | field          | type   | what it is | schema |
      | objective      | string |            |        |
      | principalId    | string |            |        |
      | conversationId | string |            |        |
      | contractId     | string |            |        |
      | payload        | object |            |        |
    When System One selects the capability once, bounded argument variation supplies its input, and the selected capability executes directly
    Then it ends at one of its outcomes in objective-pursuit-request.v1
      | outcome  | classification | what it means | decided by |
      | CONTINUE | success        |               |            |
      | STOP     | success        |               |            |
    And it calls its providers
      | step              | provider                            | kind      | takes | spec | what it is asked for |
      | compose           | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | select            | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | prepare-variation | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | compose-model     | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | model             | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | decide            | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | act               | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | observe           | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | retain            | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | route             | sda-declared-read-graph-provider.v1 | statement |       |      |                      |

  @scenario:request-capability-from-objective-v3
  Scenario: Request capability from objective v3
    Given a person's objective, before any model turn
    When the estate orders existing candidates deterministically and carries the original request into the turn loop
    Then the unchanged objective and supplied context reach the single System One selector; preparation makes no inference call
