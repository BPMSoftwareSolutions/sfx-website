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
  Scenario: Inspect what the editor saved
    Given the editor shows four items with the rectangle selected
    When the scenario runner executes Save
    Then the run overlay shows the saved drawing beside its circuit

  @scenario:execute-providers @providers:capture-drawing,read-project-file,write-project-file
  Scenario: Trace the two kernels
    Given Save needs the current drawing
    When Capture returns the drawing from the page kernel
    Then the file reader and file writer run on Node

  @scenario:flow @providers:read-project-file,harness
  Scenario: Follow the readback
    Given Save has written the drawing
    When the file reader returns the stored bytes
    Then Save’s comparison confirms that they match the original

  @scenario:reopen-drawing @providers:read-project-file,embody
  Scenario: Inspect the drawing restored from the saved file
    Given a verified drawing file is ready to open
    When the file reader returns the saved bytes
    Then the page provider restores all four items and the selection

  @scenario:inspect-save @providers:read-project-file,write-project-file
  Scenario: Inspect both reads
    Given the drawing has been saved
    When the engineer opens the Save circuit
    Then the file reader runs before and after the file writer

  @scenario:inspect-capture @providers:capture-drawing
  Scenario: Inspect the captured rows
    Given the drawing contains several items
    When the engineer follows the call to Capture
    Then the result shows the drawing’s rows in order

  @scenario:trace-collect @providers:embody,capture-drawing
  Scenario: Return the drawing to Save
    Given Save requested a snapshot of the drawing
    When the page provider collects the items in order
    Then Capture returns one row per item to Save

  @scenario:inspect-kernel @providers:embody,invocation-join
  Scenario: Trace the rows back to their kernel
    Given Save received the drawing’s rows
    When the engineer selects the page provider
    Then the run overlay shows which kernel supplied those rows to Save

  @scenario:execute-during-drag @providers:capture-drawing,invocation-join
  Scenario: Refuse a save during a drag
    Given the engineer is dragging the rectangle
    When the engineer executes Save
    Then Capture refuses and the run overlay shows the active drag with no file access

  @scenario:saved @providers:invocation-join
  Scenario: Review the execution
    Given the run has recorded each call
    When the engineer opens the comparison
    Then the run overlay shows how many visits the engineer avoided tracing
