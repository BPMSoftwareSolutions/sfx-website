@capability:normalize-financial-position
Feature: Normalize financial position
  As caller
  I want Gather and normalize one ticker's financial position into the FPA score inputs the way the StockScout reference does - RapidAPI yahoo-finance15 financial-data and statistics first, the scraped Yahoo Finance statements, chart price and key statistics as the fallback when RapidAPI is unavailable or rate-limited, and the reference's own ratios from the statements - naming every input's source and listing any missing input
  So that Gather and normalize one ticker's financial position into the FPA score inputs the way the StockScout reference does - RapidAPI yahoo-finance15 financial-data and statistics first, the scraped Yahoo Finance statements, chart price and key statistics as the fallback when RapidAPI is unavailable or rate-limited, and the reference's own ratios from the statements - naming every input's source and listing any missing input

  financial-position-inputs.v1 with the status (NORMALIZED, PARTIAL or NO_EVIDENCE), the ticker, whether a fallback was used, every input with its value and source, the missing inputs and one attempt per source

  Background:
    Given the input normalize-financial-position-request.v1
      | field  | type   | what it is | schema |
      | ticker | string |            |        |
    When each source is read in turn and the inputs are normalized with their sources
    Then it ends at one of its outcomes in financial-position-inputs.v1
      | outcome     | classification | what it means | decided by |
      | RETURNED    | success        |               |            |
      | NORMALIZED  | success        |               |            |
      | PARTIAL     | failure        |               |            |
      | NO_EVIDENCE | failure        |               |            |
    And it calls its providers
      | step                  | provider                            | kind      | takes | spec | what it is asked for |
      | prepare               | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | fetch-financial-data  | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | keep-financial-data   | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | fetch-statistics      | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | keep-statistics       | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | read-statements       | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | keep-statements       | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | scrape-price          | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | keep-price            | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | scrape-key-statistics | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | return                | sda-declared-read-graph-provider.v1 | statement |       |      |                      |

  @scenario:normalize-financial-position
  Scenario: Normalize financial position
    Given a ticker, the RapidAPI fundamentals modules and the Yahoo Finance pages
    When each source is read in turn and the inputs are normalized with their sources
    Then the FPA score inputs with their sources, the missing inputs and the attempts
