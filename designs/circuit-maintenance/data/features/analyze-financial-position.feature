@capability:analyze-financial-position
Feature: Analyze financial position
  As caller
  I want Analyze one ticker's financial position over fetched evidence - normalize and score it (RapidAPI yahoo-finance15 first, the scraped Yahoo Finance pages as the fallback), compute its valuation, liquidity and leverage ratios, the DCF scenario grid and its convergence, and validate it against the declared checks, with every input's source and every source attempt's testimony
  So that Analyze one ticker's financial position over fetched evidence - normalize and score it (RapidAPI yahoo-finance15 first, the scraped Yahoo Finance pages as the fallback), compute its valuation, liquidity and leverage ratios, the DCF scenario grid and its convergence, and validate it against the declared checks, with every input's source and every source attempt's testimony

  financial-analysis-result.v2 VALIDATED when the position passes every declared check (current ratio at least 1, debt to equity at most 2.5, interest coverage at least 1, a scenario band with spread), REFUSED with a finding for each failed check, NO_EVIDENCE when no source gives a market price, with the FPA score and the evidence

  Background:
    Given the input financial-position-request.v2
      | field         | type    | what it is | schema |
      | ticker        | string  |            |        |
      | scenarioCount | integer |            |        |
    When the position is normalized from fetched evidence, scored, analyzed and checked
    Then it ends at one of its outcomes in financial-analysis-result.v2
      | outcome     | classification | what it means | decided by |
      | VALIDATED   | success        |               |            |
      | REFUSED     | failure        |               |            |
      | NO_EVIDENCE | failure        |               |            |
    And it calls its providers
      | step    | provider                            | kind      | takes | spec | what it is asked for |
      | prepare | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | score   | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | analyze | sda-declared-read-graph-provider.v1 | statement |       |      |                      |

  @scenario:analyze-financial-position
  Scenario: Analyze financial position
    Given a ticker
    When the position is normalized from fetched evidence, scored, analyzed and checked
    Then the analysis VALIDATED or REFUSED with findings, the FPA score and the evidence
