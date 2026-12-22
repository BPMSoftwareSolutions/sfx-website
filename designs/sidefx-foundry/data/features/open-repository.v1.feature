@capability:open-repository.v1
Feature: Open a repository and work in it
  As an engineer
  I want to open a repository and work in it as I would in my own editor
  So that I can read it, change it and keep my change before I adopt anything else.

  A repository opens at the commit its branch resolved to and reads at once from the provider's snapshot, with nothing installed or built. Its source reads in colour, and every other view of the editor says what it waits for. The first change typed makes the working copy, once, at that commit. A saved change is marked in the explorer, counted on the status line and kept when the file is closed and opened again, with its diff against the commit.

  Background:
    Given the input repository-open-request.v1
      | field      | type   | what it is                         | schema            |
      | repository | string | The repository to work in.         | {"type":"string"} |
      | commit     | string | The commit its branch resolved to. | {"type":"string"} |
    When Open the repository at its commit, read it from the provider's snapshot, and keep every change in a working copy made by the first one.
    Then it ends at one of its outcomes in working-copy.v1
      | outcome | classification | what it means                                                                                | decided by |
      | OPENED  | success        | The repository reads at its commit from the provider's snapshot, nothing installed or built. |            |
      | CHANGED | success        | A saved change is kept in the working copy and shown against its commit.                     |            |
    And it calls its providers
      | step   | provider            | kind       | takes | spec | what it is asked for                                                              |
      | show   | estate-foundry      | platform   |       |      | Show what the provider holds for a repository when its chip is pressed.           |
      | read   | read-source-file    | capability |       |      | Read a file of the repository at its commit from the provider's snapshot.         |
      | browse | repository-explorer | platform   |       |      | Open a file from the repository's folders and mark what the working copy changed. |
      | work   | workspace-editor    | platform   |       |      | Show the file in colour, its views, its changes and its diff against the commit.  |
      | copy   | make-working-copy   | capability |       |      | Make the working copy once, at the commit, when the first change is typed.        |

  @scenario:find-repository @providers:estate-foundry
  Scenario: Find a repository to work in
    Given the estate lists a repository the foundry holds a project for
    When the engineer presses its chip
    Then the foundry shows what the provider holds for it

  @scenario:open-snapshot @providers:workspace-editor
  Scenario: Open it at its commit
    Given its branch resolved to a commit
    When the engineer opens the repository to work in
    Then the workspace reads it from the provider's snapshot with nothing installed or built

  @scenario:read-source @providers:repository-explorer,workspace-editor
  Scenario: Read a source file in colour
    Given the repository is open to work in
    When the engineer opens a file in the explorer
    Then the workspace shows it in colour and each other view says what it waits for

  @scenario:start-working-copy @providers:make-working-copy
  Scenario: Make the working copy with the first change
    Given the file reads from the provider's snapshot
    When the engineer types the first change
    Then the working copy is made once at that commit

  @scenario:save-change @providers:repository-explorer,workspace-editor
  Scenario: Save the change
    Given an unsaved change is in the editor
    When the engineer saves the file
    Then the explorer marks it changed and the workspace counts the change

  @scenario:reopen-change @providers:workspace-editor
  Scenario: Find the change after reopening the file
    Given a saved change is kept in the working copy
    When the engineer closes the file and opens it again
    Then the workspace shows the change and its diff against the commit
