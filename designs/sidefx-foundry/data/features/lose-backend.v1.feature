@capability:lose-backend.v1
Feature: Lose the kernel and stay unverified
  As an engineer
  I want a run whose kernel never answers to read as unverified
  So that I'm never told a circuit matches the original when nothing proved it.

  A run that never reaches its end claims nothing: Compare reads unverified, never same, and the circuit's page stays blank. The run that held before it stays below as history, bound to its own fixture. With the connection back, the fixture runs again and holds.

  Background:
    Given the input fixture-run-request.v1
      | field   | type   | what it is                     | schema            |
      | fixture | string | The fixture to run as Compare. | {"type":"string"} |
    When Run the fixture on the original and the circuit, each in a page of its own, and compare what each did.
    Then it ends at one of its outcomes in comparison.v1
      | outcome    | classification | what it means                                                   | decided by |
      | SAME       | success        | The original and the circuit return, change and leave the same. |            |
      | DIFFERS    | failure        | A member differs, and the comparison names it.                  |            |
      | UNVERIFIED | failure        | The run never reached its end, so nothing is claimed for it.    |            |
    And it calls its providers
      | step    | provider                | kind       | takes | spec | what it is asked for                                                       |
      | compare | compare-circuit-parity  | capability |       |      | Run the original and the circuit on the fixture and compare what each did. |
      | invoke  | invoke-bound-capability | platform   |       |      | Invoke the bound capability on its kernel with the step's request.         |

  @scenario:verify-on-kernel @providers:compare-circuit-parity
  Scenario: Verify on the bound kernel
    Given the step is bound to a kernel that answers
    When the engineer runs the fixture as Compare
    Then the comparison finds the original and the circuit alike

  @scenario:drop-connection @providers:compare-circuit-parity
  Scenario: Drop the connection
    Given a fixture drops the connection to the bound kernel
    When the run reaches the bound step
    Then the comparison reads unverified and the circuit's page stays blank

  @scenario:keep-history @providers:compare-circuit-parity
  Scenario: Keep the run that held as history
    Given an earlier run held on this fixture
    When the engineer points at the earlier run
    Then the comparison keeps it as history bound to its own fixture

  @scenario:verify-again @providers:compare-circuit-parity
  Scenario: Verify again with the connection back
    Given its connection is back
    When the engineer runs that fixture again
    Then the comparison finds them alike once more
