@capability:cross-boundary.v1
Feature: Cross the boundary to a bound kernel
  As an engineer
  I want to bind a step of a circuit to a kernel outside the page
  So that I see one real request cross the boundary and its answer become the step's value.

  A binding sends one step of the circuit to a capability on another kernel, and the circuit stands that kernel over the step's provider. A fixture run as Compare sends exactly the request the step makes, and the bound kernel's answer becomes the step's value, as the receipt it was recorded from says. When the circuit ends before that step, no call leaves the page.

  Background:
    Given the input binding-request.v1
      | field  | type   | what it is                               | schema            |
      | step   | string | The step of the circuit to bind.         | {"type":"string"} |
      | kernel | string | The kernel the bound capability runs on. | {"type":"string"} |
    When Run the circuit with its step bound to a capability on another kernel, sending only the requests the step makes.
    Then it ends at one of its outcomes in bound-run.v1
      | outcome    | classification | what it means                                                                  | decided by |
      | ANSWERED   | success        | One request reaches the bound kernel, and its answer becomes the step's value. |            |
      | NOT_CALLED | success        | The circuit ends before the bound step, and no call leaves the page.           |            |
    And it calls its providers
      | step   | provider                | kind     | takes | spec | what it is asked for                                               |
      | draw   | circuit-view            | platform |       |      | Stand the bound kernel over the step's provider in the circuit.    |
      | invoke | invoke-bound-capability | platform |       |      | Invoke the bound capability on its kernel with the step's request. |

  @scenario:bind-step-to-kernel @providers:circuit-view
  Scenario: Bind a step to another kernel
    Given a circuit's step runs on the page
    When the engineer binds the circuit to another kernel
    Then the circuit view stands that kernel over the step's provider

  @scenario:cross-with-one-request @providers:invoke-bound-capability
  Scenario: Cross with one request
    Given the step is bound to its kernel
    When the engineer runs a fixture as Compare
    Then one request reaches the bound kernel and its answer becomes the step's value

  @scenario:no-target-no-call @providers:invoke-bound-capability
  Scenario: Call nothing when the target is missing
    Given a fixture names a target the page doesn't hold
    When the engineer runs it as Compare
    Then the circuit ends before the step and the bound kernel receives no call
