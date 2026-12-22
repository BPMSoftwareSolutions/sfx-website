@capability:verify-repository.v1
Feature: Verify the transformed circuits with computational fixtures
  As an engineer
  I want every transformed scenario circuit verified with computational fixtures, from its input through its providers to its outcome and the consumers downstream
  So that I know each circuit does what its feature says before anything is published.

  Each scenario’s fixtures run through the kernel its bindings name, with every provider’s answer mocked and held to its contract. A fixture holds only by reaching the outcome it declares, and the handoff to each downstream consumer is checked too. The resolver’s own fixtures run in either declaration order. A fixture that misses is shown on its circuit, and nothing is published until it holds.

  Background:
    Given the input scenario-verification-request.v1
      | field     | type   | what it is                                       | schema            |
      | revision  | string | The transformed revision, by its digest.         | {"type":"string"} |
      | scenarios | string | The scenarios document to verify, by its digest. | {"type":"string"} |
    When Run each scenario’s fixtures through its kernel to the outcome it declares and to the consumers of that outcome.
    Then it ends at one of its outcomes in repository-transformation-result.v1
      | outcome    | classification | what it means                                                                                                      | decided by |
      | VERIFIED   | success        | Every fixture reached the outcome it declares through its kernel, and every handoff to a downstream consumer held. |            |
      | UNVERIFIED | failure        | A fixture missed the outcome it declares: shown on its circuit, and nothing is published until it holds.           |            |
    And it calls its providers
      | step    | provider                    | kind       | takes | spec | what it is asked for                                                        |
      | verify  | verify-scenario             | platform   |       |      | Run each scenario’s fixtures through its kernel to the outcome it declares. |
      | observe | node-page                   | platform   |       |      | Run each fixture on the page kernel and record what it does.                |
      | decide  | resolve-scenario-obligation | capability |       |      | Run the rule’s own fixtures in either declaration order.                    |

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

  @scenario:verify-mismatch @providers:read-project-file,harness
  Scenario: Reject a mismatched readback
    Given the file store acknowledged the write
    When the file reader returns different bytes
    Then Save’s comparison reports an unverified file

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
