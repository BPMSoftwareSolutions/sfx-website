@capability:resume-work.v1
Feature: Change it, rebuild it and come back to it
  As an engineer
  I want to change the source, build and run it again, and find everything as I left it when I come back
  So that every result stays bound to the revision it ran on.

  A saved change moves the working revision, so the build that ran on the one before it is history and no longer what runs. The terminal keeps every run with the revision it ran on, and every launch keeps the artifact it ran. Built again, the artifact is a new digest, and a launch on it names it. Leaving for the estate and opening the repository again finds the working copy, the change and every run as they were left.

  Background:
    Given the input working-copy-resume.v1
      | field      | type   | what it is                                   | schema            |
      | repository | string | The repository whose working copy to resume. | {"type":"string"} |
    When Keep the working copy, its changes and every run bound to its revision across a rebuild and a return.
    Then it ends at one of its outcomes in working-copy.v1
      | outcome | classification | what it means                                                                           | decided by |
      | RESUMED | success        | The working copy, its change and every run are as left, each run bound to its revision. |            |
    And it calls its providers
      | step   | provider           | kind       | takes | spec | what it is asked for                                                       |
      | work   | workspace-editor   | platform   |       |      | Show the change, what runs and the working copy as it was left.            |
      | record | keep-run-identity  | capability |       |      | Keep every run with its revision and every launch with its artifact.       |
      | run    | run-project-task   | capability |       |      | Run the project's own build on the working revision.                       |
      | launch | launch-in-consumer | platform   |       |      | Run the operation in a fresh page of its consumer on the build that holds. |

  @scenario:change-after-build @providers:workspace-editor
  Scenario: Change the source after a build
    Given a build held and ran on this revision
    When the engineer changes the source and saves it
    Then the workspace marks that build stale and nothing runs until it's rebuilt

  @scenario:runs-keep-revisions @providers:keep-run-identity
  Scenario: Keep every run with its revision
    Given the source has moved on
    When the engineer reads the terminal
    Then the run record keeps every run with the revision it ran on

  @scenario:rebuild-new-digest @providers:run-project-task
  Scenario: Build again on the new revision
    Given the build is stale
    When the engineer has the task runner build again
    Then the build holds with a new artifact digest

  @scenario:rerun-new-artifact @providers:launch-in-consumer,keep-run-identity
  Scenario: Run the new artifact
    Given a new build holds
    When the engineer runs the operation again
    Then the consumer host behaves as before and the run record names the new artifact

  @scenario:come-back @providers:workspace-editor
  Scenario: Come back to the working copy
    Given the engineer has left for the estate
    When the engineer opens the repository to work in again
    Then the workspace finds the working copy, the change and every run as left
