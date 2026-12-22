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

  @scenario:transform @providers:transformation-agent
  Scenario: Transform the repository
    Given the engineer has selected a repository revision
    When the engineer asks for a transformation
    Then the SideFX agent starts with the entire repository

  @scenario:read-behavior @providers:read-code-into-circuit,node-page
  Scenario: Find public behavior
    Given the selected revision is ready
    When the code reader finds each public behavior
    Then the page kernel records what it does

  @scenario:decompose @providers:propose-project-scenarios
  Scenario: Separate responsibilities
    Given several behaviors share a function
    When scenario discovery separates the responsibilities
    Then each circuit runs forward to one outcome

  @scenario:infer @providers:inference-model,resolve-scenario-obligation
  Scenario: Explain a new behavior
    Given no feature explains a behavior
    When the inference model proposes alternatives and justifies a default
    Then the resolver confirms the choice against every case

  @scenario:account-for-steps @providers:bind-feature-obligation
  Scenario: Account for every step
    Given each responsibility has a name
    When the binding service connects operations to code
    Then every step belongs to a feature

  @scenario:exception @providers:resolve-scenario-obligation,transformation-agent
  Scenario: Identify the one choice
    Given two features fit the same behavior
    When the resolver finds no case that distinguishes them
    Then the SideFX agent asks the engineer to decide

  @scenario:compare-container @providers:resolve-scenario-obligation
  Scenario: Compare the alternatives
    Given the Container button fits two features
    When the resolver compares the evidence
    Then adding an item and making a group both fit

  @scenario:choose-container @providers:retain-scenario-identity
  Scenario: Keep the decision
    Given the evidence supports either choice
    When the engineer chooses to make a group
    Then the identity service keeps that choice while the evidence holds

  @scenario:inspect-assembly @providers:console-layout-js
  Scenario: Follow the connections
    Given every behavior has a feature
    When the engineer opens the assembly
    Then each call connects a provider to its consumer

  @scenario:inspect-drag @providers:ide-js
  Scenario: Trace a drag across functions
    Given a drag spans five functions
    When the engineer opens the circuit view
    Then one feature connects all five functions

  @scenario:inspect-move @providers:resolve-scenario-obligation
  Scenario: Explain Move right
    Given the agent has proposed two explanations
    When the resolver tests the recommended nudge against alignment
    Then only a single step fits the evidence

  @scenario:distinguish-move @providers:resolve-scenario-obligation
  Scenario: Distinguish a nudge from alignment
    Given the item has room on its right
    When the resolver checks the observed move
    Then the item stops one step closer to the edge

  @scenario:transform-savings @providers:console-layout-js
  Scenario: Review the transformation
    Given every step now serves a feature
    When the engineer opens the comparison
    Then the assembly shows how many decisions the agent handled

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

  @scenario:publish @providers:publish-project-scenarios
  Scenario: Approve the verified features
    Given every required fixture has passed
    When the engineer approves the pattern once
    Then the publisher includes every verified feature

  @scenario:persist-features @providers:declare-feature-obligation,publish-project-scenarios
  Scenario: Store the features and circuits
    Given the engineer has approved publication
    When the catalogue declares the features
    Then the publisher stores them and their circuits in cloud storage by digest

  @scenario:inspect-publication @providers:publish-project-scenarios
  Scenario: Find a stored circuit
    Given the revision has been published
    When the engineer opens the publisher’s record
    Then each circuit shows its digest and storage location

  @scenario:inspect-spec @providers:declare-feature-obligation
  Scenario: Read the declared feature
    Given an inferred drag feature is now declared
    When the engineer opens its catalogue entry
    Then the specification shows the drag scenario in Gherkin

  @scenario:moved @providers:bind-feature-obligation,verify-scenario
  Scenario: Follow a change of location
    Given a new revision moves the same code
    When the binding service follows the code
    Then the verifier checks the new revision again

  @scenario:compare-bindings @providers:scenarios-js
  Scenario: Compare the two revisions
    Given the same code has moved
    When the scenario reader compares the digests
    Then only the binding digest has changed

  @scenario:follow-apply @providers:scenarios-js
  Scenario: Find the steps behind Apply
    Given the steps behind Apply have moved
    When the engineer opens that operation
    Then the scenario reader locates those steps in their new location

  @scenario:publish-binding @providers:publish-project-scenarios
  Scenario: Reuse the stored circuits
    Given all verified circuits remain unchanged
    When the engineer publishes the new revision
    Then the publisher stores only the new binding

  @scenario:publish-savings @providers:publish-project-scenarios
  Scenario: Review the publication
    Given the new binding has been published
    When the engineer opens the comparison
    Then the publisher’s record shows how much work the agent handled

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

  @scenario:trace-collect @providers:embody
  Scenario: Find the steps that ran
    Given Capture needs the drawing’s rows
    When the page provider collects the rows
    Then the steps it ran light up in the project code

  @scenario:inspect-kernel @providers:embody
  Scenario: Identify the kernel
    Given the page kernel ran a step in Collect
    When the engineer inspects its expression
    Then the page provider appears beside the kernel that ran it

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
