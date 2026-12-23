@capability:build-software.v1
Feature: Build software from a new SEJ project
  As an engineer
  I want to start a new SEJ project from canonical features and have the build agent build it into working software: a command line, a user interface, an API or an agent
  So that every behavior of the software is a verified scenario circuit from its first line, and nothing is written outside its features and SEJ.

  Software of every kind is built the same way, an agent included. A new project starts empty: a manifest and its folders, with no code. The engineer writes each canonical feature first, in Gherkin, and the project editor parses it as it is written. The scaffolder writes each feature’s circuit in SEJ by rule: the feature’s input as its given, a step for each provider it names in that order, and its outcomes, leaving open whatever the feature doesn’t settle. The build agent writes every open expression, and the circuit is drawn from that SEJ, never the other way round. The binder binds each provider by its port, the request and answer contracts of the capability that carries it out, under the kernel its profile names, else the run’s kernel through the generic capability invocation. A provider nothing carries out yet is built the same way first. The build agent writes a computational fixture for every declared outcome, mocking only provider answers, and the scenario runner runs each through its kernels. A request or answer a contract refuses, a call no fixture answers or a missed outcome is a failure. The engineer debugs any fixture as in any IDE: a breakpoint on a step, a condition the kernel evaluates, and each step’s request beside the contract that judges it. The build agent repairs the SEJ in its loop, shows each change before and after, and every fixture runs again. The assembler then writes the entry the interface declares from the feature’s input and outcome contracts: a command, a page, an endpoint or an agent’s turn. Its manifest names every feature, circuit, binding and fixture by digest, each kept in cloud storage. BUILT is answered only when every fixture reaches its outcome on those digests and the manifest holds its entry. Built software is a provider any feature can bind by its port.

  Background:
    Given the input software-build-request.v1
      | field     | type   | what it is                                                                                      | schema                                                                                                       |
      | project   | string | The new project’s identity, as identity issues it.                                              | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80}                                            |
      | interface | string | How its user reaches the software: a command line, a user interface, an API or an agent’s turn. | {"type":"string","enum":["cli","ui","api","agent"]}                                                          |
      | features  | array  | Its canonical features, each .feature file by its digest in cloud storage.                      | {"type":"array","minItems":1,"uniqueItems":true,"items":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}} |
    When Build the software from its canonical features: scaffold each circuit in SEJ, bind every provider under its kernel, test and debug every outcome on its fixtures and assemble the entry its interface declares.
    Then it ends at one of its outcomes in software-build-result.v1
      | outcome | classification | what it means                                                                                                                      | decided by |
      | BUILT   | success        | Every fixture of every feature reaches its outcome through its kernels, and the manifest names the entry and every file by digest. |            |
      | UNBUILT | failure        | A fixture missed its outcome or a contract caught it, or a provider has no kernel. Name which, and keep nothing as built.          |            |
    And it calls its providers
      | step     | provider                 | kind       | takes                                                                                      | spec                     | what it is asked for                                                                                                           |
      | create   | sej-editor               | module     | sej-source, circuit-selection.v1, scenario-run.v1, debug-pause.v1, software-manifest.v1    | sej-editor               | Create the empty project, parse each feature as it is written and show every file the build writes, by digest.                 |
      | request  | ide-js                   | module     | sej-source, feature-spec, scenario-run.v1                                                  | ide-js                   | Send Build as its request and draw each circuit from its SEJ, the kernel above each provider.                                  |
      | build    | build-agent              | agent      | software-build-request.v1, feature-spec, sej-source, scenario-run.v1, software-manifest.v1 | build-agent              | Take the request, write every open expression and fixture, repair what a run catches and end on the build’s outcome.           |
      | scaffold | scaffold-feature-circuit | capability | feature-spec                                                                               | scaffold-feature-circuit | Write each feature’s circuit in SEJ by rule, every expression the feature leaves open listed.                                  |
      | bind     | bind-provider-port       | capability | sej-source                                                                                 | bind-provider-port       | Bind each provider by its port, under the kernel its profile names.                                                            |
      | run      | run-scenario-circuit     | platform   | working-project.v1, sej-source, debug-session.v1, software-manifest.v1                     | run-scenario-circuit     | Run every fixture through its kernels, pause where the engineer debugs, and run the built software on the project’s own input. |
      | assemble | assemble-software        | capability | software-build-request.v1, feature-spec, sej-source, scenario-run.v1                       | assemble-software        | Write the entry the interface declares and the manifest of every file by digest.                                               |
      | display  | invocation-join          | module     | scenario-run.v1, run-output.v1, debug-pause.v1, software-build-result.v1                   | invocation-join          | Show each fixture’s outcome or the contract that caught it, and what the software’s user receives.                             |

  @scenario:new-project @providers:sej-editor
  Scenario: Start a new SEJ project
    Given an engineer has named a new project and chosen how its user reaches it
    When the engineer creates it in the project editor
    Then an empty SEJ project opens with only its manifest

  @scenario:write-feature @providers:sej-editor
  Scenario: Write the canonical feature first
    Given no feature is written yet
    When the engineer writes a canonical feature in the project editor
    Then the editor parses its input, outcomes and providers

  @scenario:request-build @providers:ide-js,build-agent
  Scenario: Ask for a build
    Given each canonical feature is written
    When the engineer asks for a build in the circuit view
    Then the build agent takes the request with each feature by its digest

  @scenario:scaffold-circuit @providers:scaffold-feature-circuit,sej-editor
  Scenario: Scaffold the circuit from its feature
    Given a canonical feature names its input, providers and outcomes
    When the scaffolder writes its circuit in SEJ
    Then the project editor shows one step per provider and every open expression

  @scenario:complete-circuit @providers:build-agent,ide-js
  Scenario: Write every open expression
    Given the scaffold leaves expressions open
    When the build agent writes each one in SEJ
    Then the circuit view draws the circuit from that SEJ

  @scenario:bind-providers @providers:bind-provider-port,ide-js
  Scenario: Bind every provider under its kernel
    Given every provider of the circuit is unbound
    When the binder binds each provider by its port
    Then the circuit view shows the kernel above each provider

  @scenario:inspect-step @providers:ide-js
  Scenario: Reveal a step’s SEJ and its feature
    Given the circuit has bound steps
    When the engineer selects a step in the circuit view
    Then the circuit view shows its SEJ beside its piece of the feature

  @scenario:write-fixtures @providers:build-agent,sej-editor
  Scenario: Write a fixture for every outcome
    Given each outcome of the circuit is declared
    When the build agent writes its computational fixtures
    Then the project editor shows a fixture for every outcome, mocking only provider answers

  @scenario:run-fixtures @providers:run-scenario-circuit,invocation-join
  Scenario: Run every fixture through its kernels
    Given every outcome has a fixture
    When the scenario runner runs each fixture through its kernels
    Then the run overlay shows each outcome reached or the contract that caught it

  @scenario:debug-caught-fixture @providers:sej-editor,run-scenario-circuit
  Scenario: Debug the caught fixture
    Given a contract caught a fixture before its outcome
    When the engineer debugs it in the project editor
    Then the scenario runner pauses where it was caught, its request beside the contract

  @scenario:repair-circuit @providers:build-agent,sej-editor,run-scenario-circuit
  Scenario: Repair what a contract caught
    Given a port’s contract refused a fixture’s request
    When the build agent repairs the SEJ in the project editor
    Then the scenario runner reruns every fixture to its outcome

  @scenario:pause-on-condition @providers:sej-editor,run-scenario-circuit
  Scenario: Pause where a condition holds
    Given every fixture reaches its outcome
    When the engineer debugs them under a conditional breakpoint in the project editor
    Then the scenario runner pauses only where the kernel finds it true

  @scenario:assemble-software @providers:assemble-software,sej-editor
  Scenario: Assemble the software
    Given all fixtures hold on the same digests
    When the assembler writes the entry its interface declares
    Then the project editor shows the manifest, every file named by its digest

  @scenario:run-software @providers:run-scenario-circuit,invocation-join
  Scenario: Run the built software
    Given the software is built
    When the scenario runner runs it on the project’s own input
    Then the run overlay shows what its user receives and its outcome

  @scenario:build-savings @providers:invocation-join
  Scenario: Review the build
    Given the build kept a record of each step
    When the engineer opens the comparison
    Then the run overlay counts the expressions, bindings and fixture runs the engineer didn’t do by hand
