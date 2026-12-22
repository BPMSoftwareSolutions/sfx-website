@capability:transform-selection.v1
Feature: Transform a selected function into SEJ and compare it with the original
  As an engineer
  I want to transform a function I select into SEJ by rule and inspect its circuit beside the code
  So that I can trust what it does before it runs anywhere else.

  The code reader parses the function into its syntax tree and writes its SEJ by the rules of its language's profile, each form credited to the rule that wrote it, a plain read or the model, with nothing left as a hole. The circuit is drawn from that SEJ beside the code. Pressing a step shows the line it came from, its expression and what it read and handed on during the run in view. A step that calls a provider shows its request and the kernel it runs under. Run as Compare, the original and the circuit each run on the same input in a page of their own, and their result, changes and attributes are compared.

  Background:
    Given the input selection-transform-request.v1
      | field    | type   | what it is                          | schema            |
      | file     | string | The file that holds the selection.  | {"type":"string"} |
      | function | string | The function selected to transform. | {"type":"string"} |
    When Write the selected function as SEJ by rule, draw its circuit, and compare it with the original on the same input.
    Then it ends at one of its outcomes in selection-circuit.v1
      | outcome     | classification | what it means                                                                                              | decided by |
      | TRANSFORMED | success        | Every form is written by rule or read plainly, and the circuit agrees with the original on the same input. |            |
      | HOLE        | failure        | A form no rule writes is listed for the model, and no circuit is drawn until it's read.                    |            |
    And it calls its providers
      | step    | provider               | kind       | takes | spec | what it is asked for                                                                    |
      | read    | read-code-into-circuit | capability |       |      | Write the function as SEJ by the rules of its language's profile, crediting every form. |
      | draw    | circuit-view           | platform   |       |      | Draw the circuit beside the code, each part revealing its line, expression and values.  |
      | write   | page-write-attribute   | capability |       |      | Write an attribute of an element on the page, as the circuit's step requests it.        |
      | compare | compare-circuit-parity | capability |       |      | Run the original and the circuit on the same input and compare what each did.           |

  @scenario:transform-function @providers:read-code-into-circuit,circuit-view
  Scenario: Transform the selected function
    Given a source file holds a function the rules can read
    When the engineer transforms it
    Then the code reader writes its SEJ by rule and the circuit view draws it beside the code

  @scenario:read-sej @providers:circuit-view
  Scenario: Read the SEJ the rules wrote
    Given its SEJ is written
    When the engineer opens it
    Then the circuit view shows every form with what wrote it and nothing left to the model

  @scenario:inspect-step @providers:circuit-view
  Scenario: Inspect a step of the circuit
    Given its circuit stands beside the code
    When the engineer presses a step
    Then the circuit view shows its line, its expression and the value it handed on

  @scenario:inspect-provider-call @providers:circuit-view,page-write-attribute
  Scenario: Inspect a step that calls a provider
    Given one step reads the value an earlier step handed on
    When the engineer presses that step
    Then the circuit view shows the request it sends to the attribute writer under its kernel

  @scenario:compare-with-original @providers:compare-circuit-parity
  Scenario: Compare the circuit with the original
    Given the original and the circuit take the same input
    When the engineer runs them as Compare
    Then the comparison finds their result, changes and attributes alike
