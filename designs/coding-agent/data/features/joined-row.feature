@capability:joined-row
Feature: A run joined part-way
  As a page that lists every run the channel carries
  I want a row for a run whose start I didn't see
  So that it is listed by its own identity, and never replayed as if held

  Make the row of a run the page joined part-way.

  Background:
    Given the input joined-row-request.v1
      | field  | type   | what it is                                              | schema |
      | record | object | The channel's record of a run the page joined part-way. |        |
    When Take the channel's record of a run whose start came before the page subscribed and answer its row: named by its own ID, with the capability and namespace it names, when it was seen, and whether it has ended, never held.
    Then it ends at one of its outcomes in joined-row-result.v1
      | outcome | classification | what it means                   | decided by                |
      | RUNNING | success        | The record isn't the run's end. | row.decision is "RUNNING" |
      | ENDED   | success        | The record is the run's end.    | row.decision is "ENDED"   |
    And it calls its providers
      | step | provider    | kind       | takes | spec        | what it is asked for                                                |
      | bare | bare-run-id | capability |       | bare-run-id | Reads the run's own ID from the channel's: the group's own reading. |

  @scenario:a-record-part-way-through-a-run
  Scenario: A record part-way through a run
    Given an observation record of run r-9
    When its row is made
    Then it is r-9, running, joined and not held
    And it ends at RUNNING

    Examples: the fixtures that prove it
      | fixture                                          |
      | A record part-way through run r-9                |
      | A record the host doesn't name, only the channel |
      | No record at all                                 |

  @scenario:the-run-s-end
  Scenario: The run's end
    Given the run-end record of run r-9
    When its row is made
    Then it is r-9, ended
    And it ends at ENDED

    Examples: the fixtures that prove it
      | fixture                       |
      | The run-end record of run r-9 |
      | A record that names no run    |
