@capability:captured-timestamp
Feature: The instant a receipt was captured at
  As a replay that puts every receipt on one clock
  I want the instant each captured time names, fraction and zone kept
  So that every operation's interval reads the same time wherever it is drawn

  Say the instant a captured time names, to the fraction of a millisecond.

  Background:
    Given the input captured-timestamp-request.v1
      | field | type   | what it is                                         | schema |
      | value | string | The time a receipt was captured at, with its zone. |        |
    When Take a time a receipt was captured at, read its zone and every fractional digit it carries, and answer the instant in milliseconds, or nothing where the text names no instant.
    Then it ends at one of its outcomes in captured-timestamp-result.v1
      | outcome    | classification | what it means                                            | decided by                       |
      | READ       | success        | The value names an instant.                              | instant.decision is "READ"       |
      | NOT_A_TIME | success        | The value isn't a text with a zone, or names no instant. | instant.decision is "NOT_A_TIME" |

  @scenario:a-time-with-a-fraction-and-a-zone
  Scenario: A time with a fraction and a zone
    Given the time 2026-12-03T17:51:41.4316Z
    When its instant is read
    Then it is that instant in milliseconds, its fraction kept
    And it ends at READ

    Examples: the fixtures that prove it
      | fixture                                  |
      | A time with four fractional digits       |
      | A host time with seven fractional digits |
      | A time with an offset and no fraction    |

  @scenario:no-time
  Scenario: No time
    Given a receipt that carries no time
    When its instant is read
    Then there is none
    And it ends at NOT_A_TIME

    Examples: the fixtures that prove it
      | fixture                        |
      | A time with no zone            |
      | A text that names no instant   |
      | A receipt that carries no time |
