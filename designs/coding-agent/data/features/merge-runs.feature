@capability:merge-runs
Feature: The runs, live and retained
  As a page that lists every run across the estate
  I want the live runs and the retained ones as one list
  So that each run is one row, with its newest state, and the newest runs first

  List the runs live and retained as one, a row per run, newest first.

  Background:
    Given the input merge-runs-request.v1
      | field    | type  | what it is                                          | schema |
      | live     | array | The rows of the runs the channel carries live.      |        |
      | retained | array | The rows of the runs the identity database retains. |        |
    When Take the runs the channel carries live and the runs the identity database retains, make one row per run with the live row's state over the retained one and the capabilities of both, and list them newest first.
    Then it ends at one of its outcomes in merge-runs-result.v1
      | outcome | classification | what it means        | decided by                 |
      | MERGED  | success        | The runs are listed. | merge.decision is "MERGED" |

  @scenario:a-run-that-is-live-and-retained
  Scenario: A run that is live and retained
    Given run a retained as running and live as ended
    When the runs are listed
    Then a is one row, ended, with the retained start and both rows' capabilities
    And it ends at MERGED

  @scenario:runs-with-no-time
  Scenario: Runs with no time
    Given a run with no start and none seen
    When the runs are listed
    Then it is last
    And it ends at MERGED
