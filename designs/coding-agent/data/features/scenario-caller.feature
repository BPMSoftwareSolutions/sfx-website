@capability:scenario-caller
Feature: The cell that calls a scenario
  As a page that draws a run's graph
  I want each nested scenario placed under the step that called it
  So that every client nests a run's scenarios the same way

  Find the cell of a run's graph that calls a scenario.

  Background:
    Given the input scenario-caller-request.v1
      | field    | type   | what it is                                | schema |
      | graph    | object | The run's graph: its cells and its edges. |        |
      | scenario | object | The cell whose caller is asked for.       |        |
    When Take the scenario's one return edge and find the cell that invokes a scenario at the port it returns to; a shared or malformed return names no caller.
    Then it ends at one of its outcomes in scenario-caller-result.v1
      | outcome   | classification | what it means                                                 | decided by                     |
      | NO_CALLER | failure        | The cell isn't a scenario, or its return names no one caller. | caller.decision is "NO_CALLER" |
      | CALLED    | success        | One cell calls it.                                            | caller.decision is "CALLED"    |

  @scenario:a-scenario-with-one-return
  Scenario: A scenario with one return
    Given place-order's graph, whose price step invokes price-order-line
    When the caller of price-order-line is asked for
    Then it is the price step
    And it ends at CALLED

    Examples: the fixtures that prove it
      | fixture                                         |
      | The pricing, called by place-order's price step |

  @scenario:a-return-two-callers-share
  Scenario: A return two callers share
    Given a graph where price-order-line returns to two steps
    When its caller is asked for
    Then none is named
    And it ends at NO_CALLER

    Examples: the fixtures that prove it
      | fixture                    |
      | A step, not a scenario     |
      | A return two steps share   |
      | A return from another port |
