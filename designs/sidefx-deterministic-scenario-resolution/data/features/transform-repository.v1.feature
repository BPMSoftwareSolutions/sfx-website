@capability:transform-repository.v1
Feature: Transform a repository into canonical features and monotonic scenario circuits
  As an engineer
  I want my AI agent to transform an entire repository of code into canonical features and monotonic scenario circuits
  So that every behavior and every step of the code is accounted for, with very little friction, and I never see unresolved steps or meaningless circuits.

  The SideFX agent reads the code by rule, finds every public behavior and observes it, and separates the responsibilities it finds into scenarios of canonical features. A behavior no declaration explains goes to inference, which must propose alternatives and justify a default the resolver confirms. Each scenario runs forward from its input through its providers to one declared outcome, and every step is accounted for by the feature it serves. Only a choice no case can decide comes back to the engineer, once.

  Background:
    Given the input repository-transformation-request.v1
      | field      | type   | what it is                         | schema            |
      | repository | string | The repository to transform.       | {"type":"string"} |
      | revision   | string | The exact revision, by its digest. | {"type":"string"} |
    When Transform every behavior of the repository into scenarios of canonical features, and account for every step of its code.
    Then it ends at one of its outcomes in repository-transformation-result.v1
      | outcome     | classification | what it means                                                                                                                                              | decided by |
      | TRANSFORMED | success        | Every behavior of the revision is a scenario of a canonical feature, each scenario is a monotonic circuit to one outcome, and every step is accounted for. |            |
      | EXCEPTION   |                | Only what no case can decide comes back: a choice, once, with the evidence on both sides.                                                                  |            |
    And it calls its providers
      | step      | provider                    | kind       | takes | spec | what it is asked for                                                                                                                |
      | read      | read-code-into-circuit      | capability |       |      | Read the code into SEJ by rule: every circuit, step and public behavior.                                                            |
      | observe   | node-page                   | platform   |       |      | Run each public behavior on the page kernel and record what it does.                                                                |
      | decompose | propose-project-scenarios   | capability |       |      | Write the scenarios document from the rule’s answers, every step accounted for, and send what no declaration explains to inference. |
      | infer     | inference-model             | model      |       |      | Propose the alternatives for a behavior no declaration explains, select a default and justify it case by case.                      |
      | decide    | resolve-scenario-obligation | capability |       |      | Decide by rule which declared or inferred feature each behavior serves.                                                             |
      | word      | wording-model               | model      |       |      | Name each scenario and step for the work it does.                                                                                   |
      | bind      | bind-feature-obligation     | capability |       |      | Bind each feature’s operations to the code that carries them out.                                                                   |
      | keep      | retain-scenario-identity    | capability |       |      | Keep the engineer’s choice while the evidence behind it holds.                                                                      |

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

  @scenario:account-for-steps @providers:bind-feature-obligation
  Scenario: Account for every step
    Given each responsibility has a name
    When the binding service connects operations to code
    Then every step belongs to a feature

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
