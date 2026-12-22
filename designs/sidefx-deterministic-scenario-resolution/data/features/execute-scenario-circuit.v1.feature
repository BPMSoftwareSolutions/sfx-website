@capability:execute-scenario-circuit.v1
Feature: Execute a published scenario circuit and inspect the result in the project’s own interface
  As an engineer
  I want to run a published circuit through its kernels on my input and inspect what the user sees beside the circuit
  So that I can compare the promised outcome with the application’s actual response and follow it back to the responsible provider.

  The transformed project determines the interface. For a UI project, show the application’s rendered state, including the user’s selection, visible changes and any refusal or error. For a CLI project, show the invoked command, standard output, standard error and exit status in the terminal. Preserve the output while the engineer inspects the circuit. Switching runs replaces both together. The result must belong to the selected run, revision, input and circuit. A trace, status, digest, earlier run or expected result alone cannot demonstrate what the user received. If the output is missing or belongs to another run, show that the outcome could not be confirmed.

  Background:
    Given the input scenario-run-request.v1
      | field   | type   | what it is                                                             | schema            |
      | circuit | string | The published circuit, by its digest.                                  | {"type":"string"} |
      | input   | object | The input the engineer supplies, held to the circuit’s input contract. | {"type":"object"} |
    When Run the published circuit on the engineer’s input through the bound kernels and show the resulting application or terminal beside the circuit.
    Then it ends at one of its outcomes in repository-transformation-result.v1
      | outcome    | classification | what it means                                                                                                                         | decided by |
      | EXECUTED   | success        | The declared outcome reached the consumer and the engineer can inspect what this invocation displayed in the application or terminal. |            |
      | UNEXECUTED | failure        | The circuit could not run or its user-facing output could not be confirmed. Show the reason and withhold confirmation.                |            |
    And it calls its providers
      | step    | provider             | kind     | takes | spec | what it is asked for                                                                                                           |
      | execute | run-scenario-circuit | platform |       |      | Run every provider through its bound kernel and retain each visit and the application or terminal output from this invocation. |
      | display | invocation-join      | platform |       |      | Show the user-facing output beside its circuit, linked to the run, revision, input and responsible visits.                     |

  @scenario:execute @providers:run-scenario-circuit,invocation-join
  Scenario: Inspect what the user received
    Given a published circuit has the engineer’s input
    When the scenario runner executes it
    Then the run overlay shows the application or terminal output beside the circuit

  @scenario:execute-providers @providers:run-scenario-circuit,invocation-join
  Scenario: Follow calls across kernels
    Given the circuit depends on several providers
    When the scenario runner calls each provider
    Then the run overlay shows which kernel ran it and what it returned

  @scenario:check-delivery @providers:run-scenario-circuit,invocation-join
  Scenario: Check what reached the consumer
    Given a provider reports a completed effect
    When the scenario runner compares the delivered result with the promised one
    Then the run overlay shows whether they match

  @scenario:inspect-output @providers:invocation-join
  Scenario: Inspect the returned result
    Given a run has produced an inspectable result
    When the engineer opens that result
    Then the run overlay shows exactly what the consumer received

  @scenario:inspect-visits @providers:ide-js,invocation-join
  Scenario: Distinguish repeated calls
    Given the circuit called the same provider more than once
    When the engineer opens the circuit view
    Then the run overlay shows each visit in order with its result

  @scenario:inspect-supplier @providers:invocation-join
  Scenario: Trace a result back to its supplier
    Given the consumer received an ordered result
    When the engineer follows the call to its supplier
    Then the run overlay shows the values in the order returned

  @scenario:trace-handoff @providers:run-scenario-circuit,invocation-join
  Scenario: Follow a request through its response
    Given a consumer requested a product
    When the scenario runner invokes the supplier
    Then the run overlay connects its response to the requesting consumer

  @scenario:inspect-kernel @providers:ide-js,invocation-join
  Scenario: Identify the kernel behind an effect
    Given the consumer received a result
    When the engineer selects the provider in the circuit view
    Then the run overlay identifies the kernel that supplied it

  @scenario:inspect-refusal @providers:run-scenario-circuit,invocation-join
  Scenario: Inspect a refused operation
    Given a required condition is missing
    When the scenario runner executes the circuit
    Then the run overlay shows the refusal and which downstream effects were prevented

  @scenario:review-execution @providers:invocation-join
  Scenario: Review the execution
    Given the run recorded each call
    When the engineer opens the comparison
    Then the run overlay shows how many visits the engineer avoided tracing
