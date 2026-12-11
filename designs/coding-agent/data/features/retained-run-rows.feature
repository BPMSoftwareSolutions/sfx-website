@capability:retained-run-rows
Feature: Rows of the retained runs
  As a page that lists runs
  I want the host's retained runs as rows
  So that every client lists the same runs the same way

  Make one row of each run the API host retains, from its list of them.

  Background:
    Given the input retained-run-rows-request.v1
      | field | type   | what it is                                        | schema |
      | body  | object | The API host's answer to a list of retained runs. |        |
    When Check the answer is a retained run list that was read, keep each run that names itself and its capability, and make a row of it, never inferring that a run completed.
    Then it ends at one of its outcomes in retained-run-rows-result.v1
      | outcome        | classification | what it means                                       | decided by                         |
      | NOT_A_RUN_LIST | failure        | The answer isn't a retained run list that was read. | check.decision is "NOT_A_RUN_LIST" |
      | LISTED         | success        | Each run is a row.                                  | check.decision is "LISTED"         |

  @scenario:a-list-of-runs-one-without-a-completion
  Scenario: A list of runs, one without a completion
    Given a run list holding a completed run, a run that never completed and runs with no ID
    When it is made into rows
    Then each run with an ID and a capability is a row, and the one without a completion is not completed
    And it ends at LISTED

    Examples: the fixtures that prove it
      | fixture                                    |
      | A run list with a run that never completed |

  @scenario:a-read-that-failed
  Scenario: A read that failed
    Given a run list whose status is FAILED
    When it is made into rows
    Then there are none
    And it ends at NOT_A_RUN_LIST

    Examples: the fixtures that prove it
      | fixture                   |
      | A read that failed        |
      | Another contract's answer |
      | Runs that aren't a list   |
      | No answer at all          |
