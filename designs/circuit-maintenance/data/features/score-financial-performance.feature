@capability:score-financial-performance
Feature: Score financial performance
  As caller
  I want Score one ticker's financial performance with the StockScout FPA score - normalize its financial position, value it with the reference DCF (five projections at an 8% WACC and a 2.5% terminal growth), and weigh liquidity, leverage, profitability, growth, valuation, efficiency, stability and cash flow into a total and a letter grade, with the owner-approved deviations from the reference reported beside the reference values
  So that Score one ticker's financial performance with the StockScout FPA score - normalize its financial position, value it with the reference DCF (five projections at an 8% WACC and a 2.5% terminal growth), and weigh liquidity, leverage, profitability, growth, valuation, efficiency, stability and cash flow into a total and a letter grade, with the owner-approved deviations from the reference reported beside the reference values

  fpa-score.v1 with the status (SCORED, PARTIAL or NO_EVIDENCE), the score out of 7.75, the grade, every component, the overvaluation penalty, the DCF and its assumptions, the reference deviations and the sourced inputs

  Background:
    Given the input score-financial-performance-request.v1
      | field  | type   | what it is | schema |
      | ticker | string |            |        |
    When the financial position is normalized, valued by the DCF and weighed into the FPA score
    Then it ends at one of its outcomes in fpa-score.v1
      | outcome     | classification | what it means | decided by |
      | RETURNED    | success        |               |            |
      | SCORED      | success        |               |            |
      | PARTIAL     | failure        |               |            |
      | NO_EVIDENCE | failure        |               |            |
    And it calls its providers
      | step      | provider                            | kind      | takes | spec | what it is asked for |
      | prepare   | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | normalize | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | return    | sda-declared-read-graph-provider.v1 | statement |       |      |                      |

  @scenario:score-financial-performance
  Scenario: Score financial performance
    Given a ticker
    When the financial position is normalized, valued by the DCF and weighed into the FPA score
    Then the score, the grade, the components, the DCF and the sourced inputs
