@capability:execute-scenario-circuit.v1
Feature: Execute a published scenario circuit through its kernels
  As an engineer
  I want to execute a published scenario circuit on my own input through its kernels
  So that I see the actual outcome and effects of that run, never an earlier replay standing in for it.

  The engineer selects a published circuit, supplies its input and executes it. The SEJ runs through the kernel each provider’s binding names, every visit is kept, and the results reach the consumers of the outcome. A case that must fail ends at the failure outcome the circuit declares.

  Background:
    Given the input scenario-run-request.v1
      | field   | type   | what it is                                                             | schema            |
      | circuit | string | The published circuit, by its digest.                                  | {"type":"string"} |
      | input   | object | The input the engineer supplies, held to the circuit’s input contract. | {"type":"object"} |
    When Run the published circuit on the engineer’s input through the kernel each provider’s binding names, and keep every visit.
    Then it ends at one of its outcomes in repository-transformation-result.v1
      | outcome    | classification | what it means                                                                                                                                  | decided by |
      | EXECUTED   | success        | The circuit ran on the engineer’s input through the kernels its bindings name and reached one of its declared outcomes, with every visit kept. |            |
      | UNEXECUTED | failure        | No kernel a binding names could run a provider: nothing runs, and nothing stands in for the run.                                               |            |
    And it calls its providers
      | step    | provider             | kind     | takes | spec | what it is asked for                                                                                     |
      | execute | run-scenario-circuit | platform |       |      | Run a published scenario circuit through the kernel each provider’s binding names, and keep every visit. |

  @scenario:execute @providers:run-scenario-circuit
  Scenario: Execute Save
    Given the drawing is ready to save
    When the engineer executes Save
    Then the scenario runner invokes the published circuit on the current drawing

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

  @scenario:execute-during-drag @providers:capture-drawing
  Scenario: Refuse a save during a drag
    Given a drag is still active
    When the engineer executes Save
    Then Capture declines before any file operation runs

  @scenario:saved @providers:invocation-join
  Scenario: Review the execution
    Given the run has recorded each call
    When the engineer opens the comparison
    Then the run overlay shows how many visits the engineer avoided tracing
