@capability:execution-cursors
Feature: Where a run stands in its circuit
  As a view that plays a run live
  I want to know where it stands from its receipts
  So that every view lights the same part, and a nested call never moves the admission it is under

  Say where a run stands in its circuit, from its receipts alone.

  Background:
    Given the input execution-cursors-request.v1
      | field | type   | what it is                                                                           | schema |
      | deck  | object | The circuit's deck: its capability, nodes, snapshot and observation map.             |        |
      | run   | object | The run: its graph, its receipts in order, and whether it has ended or is ambiguous. |        |
    When Take a circuit's deck and a run, read the run's receipts in order, and answer a cursor for each that moves it: at the operation, event or outcome the deck draws, never from position, time or another operation's completion.
    Then it ends at one of its outcomes in execution-cursors-result.v1
      | outcome          | classification | what it means                                                                | decided by                             |
      | LOCATED          | success        | A receipt moved a cursor.                                                    | cursors.decision is "LOCATED"          |
      | NONE_LOCATED     | success        | No receipt moved one.                                                        | cursors.decision is "NONE_LOCATED"     |
      | NOT_THIS_CIRCUIT | success        | The run is of another circuit, ambiguous, or the map is of another snapshot. | cursors.decision is "NOT_THIS_CIRCUIT" |

  @scenario:a-run-with-a-nested-call
  Scenario: A run with a nested call
    Given a run of place-order whose price step invokes price-order-line
    When its cursors are read
    Then the price step is admitted, the nested read completes, the price step completes, and the order is placed
    And it ends at LOCATED

    Examples: the fixtures that prove it
      | fixture                                             |
      | A run with a nested call, playing live              |
      | The same run, ended                                 |
      | A run that has only just been admitted              |
      | A nested scenario returning before its call is seen |

  @scenario:a-run-of-another-circuit
  Scenario: A run of another circuit
    Given a run of quote-order and the deck of place-order
    When its cursors are read
    Then there are none
    And it ends at NOT_THIS_CIRCUIT

    Examples: the fixtures that prove it
      | fixture                   |
      | An ambiguous capture      |
      | A run of another circuit  |
      | A map of another snapshot |
      | No run                    |
