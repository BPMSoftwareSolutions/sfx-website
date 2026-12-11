@capability:milliseconds
Feature: A duration in words
  As a page that lists a run's intervals, calls and receipts
  I want each duration said the same way
  So that a person reads milliseconds and seconds at a glance

  Say a duration in words, in milliseconds or seconds.

  Background:
    Given the input milliseconds-request.v1
      | field | type   | what it is                     | schema |
      | value | number | The duration, in milliseconds. |        |
    When Take a duration in milliseconds and say it: to a tenth of a millisecond below a second, to a hundredth of a second from one, and Not captured where there is no number.
    Then it ends at one of its outcomes in milliseconds-result.v1
      | outcome      | classification | what it means               | decided by                     |
      | SAID         | success        | There is a duration to say. | say.decision is "SAID"         |
      | NOT_CAPTURED | success        | There is no number.         | say.decision is "NOT_CAPTURED" |

  @scenario:under-a-second
  Scenario: Under a second
    Given 12.34 milliseconds
    When the duration is said
    Then it is 12.3 ms
    And it ends at SAID

  @scenario:a-second-or-more
  Scenario: A second or more
    Given 1500 milliseconds
    When the duration is said
    Then it is 1.50 s
    And it ends at SAID

  @scenario:no-time-captured
  Scenario: No time captured
    Given an interval with no duration
    When the duration is said
    Then it is Not captured
    And it ends at NOT_CAPTURED

    Examples: the fixtures that prove it
      | fixture                      |
      | An interval with no duration |
