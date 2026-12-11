@capability:bare-run-id
Feature: A run's own ID
  As a page that lists runs from the channel and the host
  I want a run's own ID without the host's prefix
  So that the same run is one row wherever it came from

  Say a run's own ID, without the API host's prefix.

  Background:
    Given the input bare-run-id-request.v1
      | field | type   | what it is                                      | schema |
      | id    | string | The ID the API host's channel names the run by. |        |
    When Take the ID the API host's channel names a run by and answer it without the host's prefix, or nothing where there is no ID.
    Then it ends at one of its outcomes in bare-run-id-result.v1
      | outcome | classification | what it means                           | decided by               |
      | BARE    | success        | The ID is a text: its prefix taken off. | bare.decision is "BARE"  |
      | NO_ID   | success        | There is no ID, or it is empty.         | bare.decision is "NO_ID" |

  @scenario:an-id-the-host-prefixed
  Scenario: An ID the host prefixed
    Given the ID sfx-api:abc-1
    When it is asked for the run's own ID
    Then it is abc-1
    And it ends at BARE

    Examples: the fixtures that prove it
      | fixture                          |
      | An ID sfx-api prefixed           |
      | An ID sda-api prefixed           |
      | An ID already bare               |
      | A prefix that isn't at the front |

  @scenario:no-id
  Scenario: No ID
    Given a record that names no run
    When it is asked for the run's own ID
    Then there is none
    And it ends at NO_ID

    Examples: the fixtures that prove it
      | fixture                    |
      | An empty ID                |
      | A record that names no run |
