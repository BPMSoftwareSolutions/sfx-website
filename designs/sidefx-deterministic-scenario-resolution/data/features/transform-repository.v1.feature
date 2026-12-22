@capability:transform-repository.v1
Feature: Transform, verify, publish and execute a repository’s canonical features
  As an engineer
  I want my AI agent to transform an entire repository of code into canonical features and monotonic scenario circuits, verify them with computational fixtures, publish them to cloud storage and execute them through the kernels
  So that the whole repository is understood, proven and kept, with very little friction, and I never see unresolved steps or meaningless circuits.

  The SideFX agent accounts for every behavior and code step. Each scenario runs forward from its input through its providers to one declared outcome. Computational fixtures verify the results and the handoffs to downstream consumers. One approval publishes the canonical features and their circuits to cloud storage. Each execution runs the published circuit on a new input through the kernels named by its bindings.

  Background:
    Given the input repository-transformation-request.v1
      | field         | type   | what it is                                                 | schema            |
      | repository    | string | The repository to transform.                               | {"type":"string"} |
      | revision      | string | The exact revision, by its digest.                         | {"type":"string"} |
      | authorization | string | The engineer’s approval to publish, given once by pattern. | {"type":"string"} |
    When Transform every behavior of the repository into scenarios of canonical features, verify each through its kernel on its fixtures, publish them on the engineer’s approval, and execute them through their kernels.
    Then it ends at one of its outcomes in repository-transformation-result.v1
      | outcome    | classification | what it means                                                                                                                                                                                                                    | decided by |
      | PUBLISHED  | success        | Every behavior of the revision is a verified scenario of a canonical feature, every step is accounted for, the features and their circuits are stored in cloud storage by digest, and each circuit executes through its kernels. |            |
      | EXCEPTION  |                | Only what no case can decide comes back: a choice, once, with the evidence on both sides.                                                                                                                                        |            |
      | UNVERIFIED | failure        | A fixture misses the outcome it declares: shown on its circuit, and nothing is published until it holds.                                                                                                                         |            |
    And it calls its providers
      | step      | provider                    | kind       | takes | spec | what it is asked for                                                                                                                |
      | read      | read-code-into-circuit      | capability |       |      | Read the code into SEJ by rule: every circuit, step and public behavior.                                                            |
      | decompose | propose-project-scenarios   | capability |       |      | Write the scenarios document from the rule’s answers, every step accounted for, and send what no declaration explains to inference. |
      | decide    | resolve-scenario-obligation | capability |       |      | Decide by rule which declared or inferred feature each behavior serves.                                                             |
      | verify    | verify-scenario             | platform   |       |      | Run each scenario’s fixtures through its kernel to the outcome it declares.                                                         |
      | declare   | declare-feature-obligation  | capability |       |      | Declare each feature the engineer publishes, through the catalogue’s authoring.                                                     |
      | publish   | publish-project-scenarios   | capability |       |      | Persist the canonical features and their scenario circuits in cloud storage, each by its digest.                                    |
      | execute   | run-scenario-circuit        | platform   |       |      | Run a published scenario circuit through the kernel each provider’s binding names, and keep every visit.                            |

  @scenario:transform
  Scenario: Transform the repository
    Given the engineer has selected a repository revision
    When the engineer asks for a transformation
    Then the agent starts with the entire repository

  @scenario:read-behavior
  Scenario: Find public behavior
    Given the selected revision is ready
    When the agent reads the code by rule
    Then it finds and observes each public behavior

  @scenario:decompose
  Scenario: Separate responsibilities
    Given several behaviors share a function
    When the agent separates their responsibilities
    Then each scenario runs forward to one outcome

  @scenario:infer
  Scenario: Explain a new behavior
    Given no feature explains a behavior
    When the agent tests competing explanations
    Then the rule keeps the one the cases support

  @scenario:account-for-steps
  Scenario: Account for every step
    Given each responsibility has a name
    When it binds each operation to the code
    Then every step belongs to a feature

  @scenario:exception
  Scenario: Identify the one choice
    Given two features fit the same behavior
    When every case supports both features
    Then the agent asks the engineer to decide

  @scenario:compare-container
  Scenario: Compare the alternatives
    Given the Container button fits two features
    When the engineer compares the evidence
    Then both adding an item and making a group fit

  @scenario:choose-container
  Scenario: Keep the decision
    Given the evidence supports either choice
    When the engineer chooses to make a group
    Then the agent keeps that choice while the evidence holds

  @scenario:inspect-assembly
  Scenario: Follow the connections
    Given every behavior has a feature
    When the engineer opens the assembly
    Then each call links its provider to its consumer

  @scenario:inspect-drag
  Scenario: Trace a drag across functions
    Given a drag spans five functions
    When the engineer opens the drag circuit
    Then one feature connects all five functions

  @scenario:inspect-move
  Scenario: Explain Move right
    Given the agent has proposed two explanations
    When the engineer opens Move right
    Then the circuit shows which explanation the rule kept

  @scenario:distinguish-move
  Scenario: Distinguish a nudge from alignment
    Given the item has room on its right
    When the engineer checks the observed move
    Then the item moves one step toward the edge

  @scenario:transform-savings
  Scenario: Review the transformation
    Given every step now serves a feature
    When the engineer opens the comparison
    Then the recorded work shows which decisions the agent handled

  @scenario:verify
  Scenario: Verify the circuits
    Given the whole repository has been transformed
    When the engineer requests verification
    Then each fixture runs through its bound kernel

  @scenario:check-outcomes
  Scenario: Check the fixture results
    Given all fixtures have finished running
    When the agent checks each expected outcome
    Then only fixtures that reach their declared outcome pass

  @scenario:verify-drag
  Scenario: Inspect the drag fixtures
    Given the drag feature has several cases
    When the engineer opens its circuit
    Then each case shows the result from the page kernel

  @scenario:drop-in-group
  Scenario: Drop an item into a group
    Given an item is being dragged
    When the engineer drops it on a group
    Then the item ends up inside that group

  @scenario:verify-mismatch
  Scenario: Reject a mismatched readback
    Given the file store acknowledged the write
    When the bytes read back differ
    Then Save reports the file as unverified

  @scenario:rules
  Scenario: Check declaration order
    Given one candidate still lacks evidence
    When the resolver reverses the declaration order
    Then the missing evidence still prevents a unique match

  @scenario:verify-savings
  Scenario: Review the verification
    Given the agent has run the fixtures
    When the engineer opens the comparison
    Then the recorded checks show the manual work avoided

  @scenario:publish
  Scenario: Approve the verified features
    Given every required fixture has passed
    When the engineer approves the pattern once
    Then that approval covers all the verified features

  @scenario:persist-features
  Scenario: Store the features and circuits
    Given the engineer has approved publication
    When the catalogue declares the features
    Then cloud storage keeps the features and circuits by digest

  @scenario:inspect-publication
  Scenario: Find a stored circuit
    Given the revision has been published
    When the engineer opens the publication record
    Then each circuit shows its digest and storage location

  @scenario:inspect-spec
  Scenario: Read the declared feature
    Given an inferred drag feature is now declared
    When the engineer opens its declaration
    Then the specification shows its scenarios in Gherkin

  @scenario:moved
  Scenario: Follow a change of location
    Given a new revision moves the same code
    When the agent follows each binding by content
    Then the circuits pass their fixtures again

  @scenario:compare-bindings
  Scenario: Compare the two revisions
    Given the same code has moved
    When the engineer compares the digests
    Then only the binding digest has changed

  @scenario:follow-apply
  Scenario: Find the steps behind Apply
    Given the steps behind Apply have moved
    When the engineer opens that operation
    Then the binding points to those steps in their new location

  @scenario:publish-binding
  Scenario: Reuse the stored circuits
    Given all verified circuits remain unchanged
    When the engineer publishes the new revision
    Then only the new binding needs storage

  @scenario:publish-savings
  Scenario: Review the publication
    Given the new binding has been published
    When the engineer opens the comparison
    Then the record shows how much work the agent handled

  @scenario:execute
  Scenario: Execute Save
    Given the drawing is ready to save
    When the engineer executes the published circuit
    Then Save runs on the current drawing through its bound kernels

  @scenario:execute-providers
  Scenario: Trace the two kernels
    Given Save needs the current drawing
    When the page kernel captures it
    Then the file providers run through Node

  @scenario:flow
  Scenario: Follow the readback
    Given Save has written the drawing
    When the file reader returns the stored bytes
    Then Save compares them with the bytes it wrote

  @scenario:inspect-save
  Scenario: Inspect both reads
    Given the drawing has been saved
    When the engineer opens the Save circuit
    Then both the initial check and the readback appear

  @scenario:inspect-capture
  Scenario: Inspect the captured rows
    Given the drawing contains several items
    When the engineer follows the call to Capture
    Then the result shows the drawing’s rows in order

  @scenario:trace-collect
  Scenario: Find the steps that ran
    Given Capture has collected the rows
    When the engineer opens Collect
    Then the steps that ran light up in the code

  @scenario:inspect-kernel
  Scenario: Identify the kernel
    Given the page kernel ran a step in Collect
    When the engineer inspects its expression
    Then the provider and the kernel that ran it appear together

  @scenario:execute-during-drag
  Scenario: Refuse a save during a drag
    Given a drag is still active
    When the engineer executes Save
    Then Capture declines and the file stays untouched

  @scenario:saved
  Scenario: Review the execution
    Given the run has recorded each call
    When the engineer opens the comparison
    Then the visits show how much tracing the engineer avoided
