@capability:run-ended
Feature: Whether a run has ended
  As a page that lists runs
  I want one answer to whether a run has ended
  So that every client agrees on which states end a run

  Say whether a run has ended, from its row.

  Background:
    Given the input run-ended-request.v1
      | field | type   | what it is                                 | schema |
      | row   | object | The run's row, as a list of runs holds it. |        |
    When Read the run's state from its row and say whether it is one of the states that end a run: ended, completed, returned or failed.
    Then it ends at one of its outcomes in run-ended-result.v1
      | outcome   | classification | what it means                                | decided by             |
      | ENDED     | success        | Its state ends a run.                        | ended.ended is "true"  |
      | NOT_ENDED | success        | Its state doesn't end a run, or it has none. | ended.ended is "false" |

  @scenario:a-run-that-completed
  Scenario: A run that completed
    Given a row whose state is completed
    When it is asked whether the run has ended
    Then it has
    And it ends at ENDED

    Examples: the fixtures that prove it
      | fixture                       |
      | A retained run that completed |

  @scenario:a-run-not-completed
  Scenario: A run not completed
    Given a row whose state is not completed
    When it is asked whether the run has ended
    Then it hasn't
    And it ends at NOT_ENDED

    Examples: the fixtures that prove it
      | fixture                           |
      | A retained run with no completion |
      | A live run still going            |
      | No row at all                     |
