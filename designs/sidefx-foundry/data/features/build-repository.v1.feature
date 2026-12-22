@capability:build-repository.v1
Feature: Build a repository as it comes and repair its environment
  As an engineer
  I want to build and test the repository as it comes, find why a build fails and repair its environment without touching the tracked source
  So that only a build that holds is ever what runs.

  The project's own build runs in the working copy, its dependencies resolved to a lock it records. A build that exits with an error never supplies what runs, even when it wrote output, and passing tests never turn it green. Its problem is placed on the line that names it, and the agent reads why from the configuration, the commit and what the build wrote. A repair to the environment is attached outside the tracked source with its digest. A build that holds names its artifact by digest, and only that build is what runs.

  Background:
    Given the input task-run-request.v1
      | field    | type   | what it is                              | schema            |
      | task     | string | The project's own task to run.          | {"type":"string"} |
      | revision | string | The working copy's revision it runs on. | {"type":"string"} |
    When Run the project's own task in the working copy, record what it resolved, printed, reported and wrote, and supply what runs only from a build that holds.
    Then it ends at one of its outcomes in build-result.v1
      | outcome | classification | what it means                                                                                        | decided by |
      | HELD    | success        | The build exits clean on this revision, and its artifact is named by digest as what runs.            |            |
      | FAILED  | failure        | The build exits with an error, its output is never what runs, and its problem is placed on its line. |            |
    And it calls its providers
      | step   | provider                | kind       | takes | spec | what it is asked for                                                                     |
      | lock   | lock-dependencies       | capability |       |      | Resolve the project's dependencies and record the lock they resolved to.                 |
      | run    | run-project-task        | capability |       |      | Run the project's own task in the working copy and record its output, problems and exit. |
      | work   | workspace-editor        | platform   |       |      | Show the terminal, the problems, the tests and what runs, each from the run recorded.    |
      | attach | attach-environment-file | capability |       |      | Attach a file the environment needs outside the tracked source, with its digest.         |
      | record | keep-run-identity       | capability |       |      | Keep every run with the revision it ran on and the artifact it wrote, by digest.         |

  @scenario:build-as-it-comes @providers:lock-dependencies,run-project-task
  Scenario: Build it as it comes
    Given the working copy is at its commit with nothing attached
    When the engineer presses Build
    Then the dependency lock records what resolved and the task runner runs the project's own build

  @scenario:read-build-failure @providers:run-project-task
  Scenario: Read why the build exited
    Given a build has run in the working copy
    When the engineer opens the terminal
    Then the task runner shows its exit code and the error it printed

  @scenario:refuse-failed-build @providers:workspace-editor
  Scenario: Run nothing from a failed build
    Given the failed build still wrote its output
    When the engineer opens the preview
    Then the workspace says nothing runs until a build holds

  @scenario:tests-keep-build-failed @providers:run-project-task
  Scenario: Keep a failed build failed when its tests pass
    Given its tests never read what made the build fail
    When the engineer has the task runner run the tests
    Then they pass and the build stays failed

  @scenario:place-problem @providers:workspace-editor
  Scenario: Place the problem on its line
    Given the failed build reported a problem
    When the engineer opens it from the problems panel
    Then the workspace opens the file at the line the problem names

  @scenario:explain-failure @providers:foundry-agent
  Scenario: Learn why the build failed
    Given the problem is placed on its line
    When the SideFX agent reads the configuration, the commit and what the build wrote
    Then it explains why the build failed

  @scenario:attach-environment @providers:attach-environment-file
  Scenario: Repair the environment outside the tracked source
    Given its problem offers a configuration kept outside the repository
    When the engineer attaches it
    Then the environment store records its digest and the tracked source doesn't change

  @scenario:rebuild-holds @providers:run-project-task,keep-run-identity
  Scenario: Build again and hold
    Given its environment file is attached
    When the engineer has the task runner build again
    Then it exits clean and the run record names its artifact by digest

  @scenario:artifact-ready @providers:keep-run-identity
  Scenario: See what runs
    Given a build holds on this revision
    When the engineer opens the preview
    Then the run record lists every file the build wrote by digest

  @scenario:retest-unchanged @providers:run-project-task,workspace-editor
  Scenario: Test again with the tracked source unchanged
    Given that build holds on this revision
    When the engineer has the task runner run the tests again
    Then they pass and the workspace shows the tracked source unchanged
