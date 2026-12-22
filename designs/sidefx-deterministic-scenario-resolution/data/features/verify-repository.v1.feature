@capability:verify-repository.v1
Feature: Verify the transformed circuits against the original code and computational fixtures
  As an engineer
  I want to verify every transformed circuit with computational fixtures and trace any component back to the original code with my team
  So that we can compare the inputs, operations, providers and outcomes with the exact implementation before publishing.

  Each scenario’s fixtures run through the kernel its bindings name, with every provider’s answer mocked and held to its contract. A fixture holds only by reaching the outcome it declares, and the handoff to each downstream consumer is checked too. The resolver’s own fixtures run in either declaration order. A fixture that misses is shown on its circuit, and nothing is published until it holds. Selecting a component opens the original code beside the circuit and the fixture result. Each review link identifies the source repository, immutable commit, file and line range. When several functions contribute, the team can inspect every location. A missing or changed source is identified without guessing a link.

  Background:
    Given the input scenario-verification-request.v1
      | field     | type   | what it is                                       | schema            |
      | revision  | string | The transformed revision, by its digest.         | {"type":"string"} |
      | scenarios | string | The scenarios document to verify, by its digest. | {"type":"string"} |
    When Run each fixture through its bound kernel, check downstream handoffs and trace the selected circuit component to its original source for team review.
    Then it ends at one of its outcomes in repository-transformation-result.v1
      | outcome    | classification | what it means                                                                                                      | decided by |
      | VERIFIED   | success        | Every fixture reached the outcome it declares through its kernel, and every handoff to a downstream consumer held. |            |
      | UNVERIFIED | failure        | A fixture missed the outcome it declares: shown on its circuit, and nothing is published until it holds.           |            |
    And it calls its providers
      | step    | provider                    | kind       | takes | spec | what it is asked for                                                                           |
      | verify  | verify-scenario             | platform   |       |      | Run each scenario’s fixtures through its kernel to the outcome it declares.                    |
      | observe | node-page                   | platform   |       |      | Run each fixture on the page kernel and record what it does.                                   |
      | decide  | resolve-scenario-obligation | capability |       |      | Run the rule’s own fixtures in either declaration order.                                       |
      | inspect | ide-js                      | platform   |       |      | Keep the selected component, fixture outcome and original source in view together.             |
      | locate  | scenarios-js                | platform   |       |      | Resolve every contributing source range and link to its file and lines at the original commit. |

  @scenario:verify @providers:verify-scenario
  Scenario: Verify the circuits
    Given the whole repository has been transformed
    When the engineer requests verification
    Then the verifier runs each fixture through its bound kernel

  @scenario:check-outcomes @providers:verify-scenario
  Scenario: Check the fixture results
    Given all fixtures have finished running
    When the verifier checks the results
    Then only cases that reached their declared outcome pass

  @scenario:verify-drag @providers:verify-scenario,node-page
  Scenario: Inspect the drag fixtures
    Given the drag feature has several cases
    When the verifier runs them through the page kernel
    Then each result appears on the drag circuit

  @scenario:drop-in-group @providers:embody
  Scenario: Drop an item into a group
    Given an item is being dragged
    When the page provider drops it on a group
    Then the item ends up inside that group

  @scenario:review-input @providers:ide-js,scenarios-js
  Scenario: Trace the pointer input
    Given the drag circuit has a pointer input
    When the engineer selects that input in the circuit view
    Then the scenario reader shows where the original code captures the pointer

  @scenario:review-provider @providers:embody,ide-js,scenarios-js
  Scenario: Review the provider’s source locations
    Given the drag circuit uses five functions
    When the engineer selects the page provider in the circuit view
    Then the scenario reader links each function to its original lines

  @scenario:review-outcome @providers:ide-js,scenarios-js
  Scenario: Check the grouped outcome against the code
    Given the fixture placed the item inside a group
    When the engineer selects the grouped outcome in the circuit view
    Then the scenario reader highlights the line that adds the item to the group

  @scenario:review-operation @providers:ide-js,scenarios-js
  Scenario: Share the original Drop operation in code review
    Given the team is reviewing the drag circuit
    When the engineer selects Drop in the circuit view
    Then the scenario reader gives the team a link to the exact file and lines at the original commit

  @scenario:verify-mismatch @providers:read-project-file,harness
  Scenario: Reject a mismatched readback
    Given the file store acknowledged the write
    When the file reader returns different bytes
    Then Save’s comparison reports an unverified file

  @scenario:trace-source @providers:ide-js,read-code-into-circuit
  Scenario: Check a part against the original code
    Given Move right’s circuit has passed its fixtures
    When the engineer opens Move it right in the circuit view
    Then the code reader’s recorded lines locate its original code for review

  @scenario:rules @providers:resolve-scenario-obligation
  Scenario: Check declaration order
    Given one candidate still lacks evidence
    When the resolver reverses the declaration order
    Then the missing evidence still prevents a unique match

  @scenario:verify-savings @providers:verify-scenario
  Scenario: Review the verification
    Given the agent has run the fixtures
    When the engineer opens the comparison
    Then the verifier’s recorded checks show the manual work avoided
