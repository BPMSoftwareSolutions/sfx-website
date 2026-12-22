@capability:replace-original.v1
Feature: Prove the modules against the original and replace it
  As an engineer
  I want every case the tests and branches give run on the original and the composition, a difference traced and mended by rule, and the original replaced only when every case holds
  So that the replacement changes nothing anyone relies on.

  Every assertion the tests make about the capability becomes a case, and every branch no test reaches gets one of its own. The original runs as its own application and the composition through its kernel, each case in isolation with only the providers' answers mocked, and they are compared on where they end, the requests they send and the rows they write. A difference is traced to the reading behind it and mended in the rules, never in the SEJ: the rule is kept with the case that proved it, everything is written again, and every case runs again. Only when every case holds is the replacement authorized: the method keeps its head, so every caller calls it as before, and its body runs the composition pinned by digest.

  Background:
    Given the input replacement-request.v1
      | field       | type   | what it is                                  | schema            |
      | capability  | string | The capability to replace.                  | {"type":"string"} |
      | composition | string | The composition proposed for it, by digest. | {"type":"string"} |
    When Run every case on the original and the composition in isolation, mend every difference in the rules, and replace the original only when every case holds.
    Then it ends at one of its outcomes in replacement.v1
      | outcome  | classification | what it means                                                                                  | decided by |
      | REPLACED | success        | Every case holds on both, and the original's body runs the composition pinned by digest.       |            |
      | DIFFERS  | failure        | A case differs, so nothing is replaced, and the difference is traced to the reading behind it. |            |
    And it calls its providers
      | step    | provider                     | kind       | takes | spec | what it is asked for                                                                            |
      | cases   | derive-cases-from-tests      | capability |       |      | Turn every assertion the tests make into a case, and add one for every branch no test reaches.  |
      | origin  | run-original-program         | capability |       |      | Run the original as its own application on a case, its providers stubbed by the case's answers. |
      | invoke  | invoke-bound-capability      | platform   |       |      | Run the composition through its kernel on a case, only the providers' answers mocked.           |
      | parity  | compare-original-and-circuit | capability |       |      | Compare where each ends, the requests each sends and the rows each writes.                      |
      | learn   | learn-reading-rule           | capability |       |      | Propose the rule a difference teaches, kept with the case that proved it.                       |
      | read    | read-code-into-circuit       | capability |       |      | Write everything again with the rule learned.                                                   |
      | board   | verification-board           | platform   |       |      | Show each case and tie over the circuit, and what each module handed back.                      |
      | measure | measure-modernization        | capability |       |      | Work out behavioral coverage and retirement readiness from the runs.                            |
      | replace | commit-replacement           | capability |       |      | Write the replacement with the method's head kept and the composition pinned.                   |

  @scenario:cases-from-tests @providers:foundry-agent,derive-cases-from-tests
  Scenario: Turn the tests into cases
    Given the tests assert what the capability does
    When the SideFX agent has the case finder read them
    Then every assertion becomes a case and each branch no test reaches gets one

  @scenario:branch-case @providers:derive-cases-from-tests
  Scenario: Inspect a case no test reaches
    Given no test reaches one of its branches
    When the engineer points at that branch's case
    Then the case finder shows the answer that reaches it

  @scenario:run-in-isolation @providers:run-original-program,invoke-bound-capability
  Scenario: Run every case in isolation
    Given every case is ready to run in isolation
    When the engineer runs them
    Then the original runner and the bound kernel each run every case with only answers mocked

  @scenario:tie-ends @providers:compare-original-and-circuit
  Scenario: Compare where each side ends
    Given some cases differ from the original
    When the engineer presses the ends tie
    Then the parity check shows where the original and the circuit each end

  @scenario:tie-rows @providers:compare-original-and-circuit
  Scenario: Compare the rows each side writes
    Given a case differs on where it ends
    When the engineer presses the rows tie
    Then the parity check shows the rows each side wrote

  @scenario:trace-shared-cause @providers:compare-original-and-circuit
  Scenario: Find a second case with the same cause
    Given a second case ends alike on both sides
    When the engineer presses its rows tie
    Then the parity check shows a row the circuit leaves out

  @scenario:explain-difference @providers:foundry-agent,learn-reading-rule
  Scenario: Explain the difference
    Given every difference traces to one reading
    When the SideFX agent compares the model's reading with the code
    Then the rule learner proposes the rule that reads it

  @scenario:learn-rule @providers:read-code-into-circuit
  Scenario: Learn the rule
    Given a rule is proposed with the case that proved it
    When the engineer accepts the rule
    Then the code reader writes everything again and every case runs again

  @scenario:every-case-holds @providers:compare-original-and-circuit
  Scenario: Hold on every case
    Given everything is written with the learned rule
    When the engineer presses the ends tie
    Then the parity check shows every case holding and no form left to the model

  @scenario:inspect-handoff @providers:verification-board
  Scenario: Inspect what a module handed back
    Given the composition holds on every case
    When the engineer presses a module's step on the circuit
    Then the verification board shows what it handed back on this run

  @scenario:ready-to-replace @providers:measure-modernization
  Scenario: See the composition ready to replace the code
    Given every outcome is verified
    When the engineer reads behavioral coverage
    Then the measures show the composition ready to replace the code

  @scenario:authorize-replacement @providers:commit-replacement
  Scenario: Authorize the replacement
    Given every case holds on the composition
    When the engineer authorizes the replacement
    Then the replacement writer keeps the method's head and runs the composition pinned by digest

  @scenario:tests-on-both @providers:verification-board
  Scenario: Run the tests on both
    Given the replacement is written
    When the engineer presses one of its tests
    Then the verification board shows it passing on the code before and after

  @scenario:retired @providers:measure-modernization
  Scenario: See the original retired
    Given the original is replaced
    When the engineer presses retirement readiness
    Then the measures read it replaced
