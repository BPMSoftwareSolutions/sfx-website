@capability:find-defect.v1
Feature: Find a defect from a wrong answer
  As an engineer
  I want a wrong answer from a provider to show up as a difference between the original and the circuit
  So that a defect is never hidden behind a result that only looks right.

  A fixture can plant an answer a provider never gives. Run as Compare, the circuit writes exactly what it was answered, and the comparison names every member that differs, even when both sides return the same result. Run on the provider's real answer, the same fixture holds again.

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
      | draw    | circuit-view            | platform   |       |      | Show what each step of the circuit sent and was answered on the run.       |
      | invoke  | invoke-bound-capability | platform   |       |      | Invoke the bound capability on its kernel with the step's request.         |

  @scenario:plant-wrong-answer @providers:compare-circuit-parity
  Scenario: Plant a wrong answer
    Given a fixture plants an answer the bound kernel never gives
    When the engineer runs it as Compare
    Then the comparison names the member that differs

  @scenario:trace-difference @providers:circuit-view,invoke-bound-capability
  Scenario: Trace the difference to what was answered
    Given both sides returned the same result
    When the engineer presses the step that wrote the attribute
    Then the circuit view shows it sent exactly what the bound kernel answered

  @scenario:hold-on-real-answer @providers:compare-circuit-parity
  Scenario: Hold again on the real answer
    Given its answer is the one the bound kernel really gives
    When the engineer runs the fixture again
    Then the comparison finds the original and the circuit alike
