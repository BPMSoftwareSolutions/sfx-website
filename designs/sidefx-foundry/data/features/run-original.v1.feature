@capability:run-original.v1
Feature: Run the original in the application that consumes it
  As an engineer
  I want to run the build that holds in the application that consumes it
  So that I see what the original code really does before anything is transformed.

  Only the build that holds on the working revision runs. A library has no page of its own, so it runs in the page that consumes it, a fresh page for every launch. Each launch calls one operation with its arguments and keeps what it returned, what it changed and the attributes the page observed, with the artifact that ran by its digest. Restart gives a fresh page, and every launch stays in the record.

  Background:
    Given the input launch-request.v1
      | field     | type   | what it is                                 | schema            |
      | operation | string | The operation the consumer calls.          | {"type":"string"} |
      | arguments | object | The arguments it calls the operation with. | {"type":"object"} |
    When Run the operation on the build that holds, in a fresh page of its consumer, and record what the page observed.
    Then it ends at one of its outcomes in launch-result.v1
      | outcome  | classification | what it means                                                                          | decided by |
      | LAUNCHED | success        | The operation ran on the build that holds, and the page's result and changes are kept. |            |
      | NO_BUILD | failure        | No build holds on this revision, so nothing runs.                                      |            |
    And it calls its providers
      | step   | provider           | kind       | takes | spec | what it is asked for                                                       |
      | launch | launch-in-consumer | platform   |       |      | Run the operation in a fresh page of its consumer on the build that holds. |
      | record | keep-run-identity  | capability |       |      | Keep each launch with the artifact that ran and what the page observed.    |

  @scenario:run-in-consumer @providers:launch-in-consumer
  Scenario: Run the build in its consumer
    Given a build holds on this revision
    When the engineer opens the preview
    Then the consumer host stands a fresh page for every launch

  @scenario:launch-original @providers:launch-in-consumer
  Scenario: Run an operation and see the page change
    Given the consumer page is fresh
    When the engineer runs an operation with its arguments
    Then the consumer host runs the build and the page changes

  @scenario:observe-launch @providers:keep-run-identity
  Scenario: Read what the launch observed
    Given that launch has run
    When the engineer presses its result
    Then the run record shows the artifact that ran and what the page observed

  @scenario:change-argument @providers:launch-in-consumer
  Scenario: Change an argument and run it again
    Given the operation ran with one set of arguments
    When the engineer changes an argument and runs it again
    Then the consumer host shows the new result on a fresh page

  @scenario:restart-page @providers:launch-in-consumer,keep-run-identity
  Scenario: Restart the page
    Given its page holds the last launch's change
    When the engineer presses Restart
    Then the consumer host starts a fresh page and the run record keeps every launch
