@capability:fetch-finance15-module
Feature: Fetch finance15 module
  As caller
  I want Fetch one fundamentals module of one ticker from rapidapi/yahoo-finance15 (GET api/v1/markets/stock/modules, the endpoint the StockScout YahooFinanceService calls) through the RAPID_API_KEY vault credential, returning the parsed response with its provider testimony, or the named transport failure with the provider's redirect location
  So that Fetch one fundamentals module of one ticker from rapidapi/yahoo-finance15 (GET api/v1/markets/stock/modules, the endpoint the StockScout YahooFinanceService calls) through the RAPID_API_KEY vault credential, returning the parsed response with its provider testimony, or the named transport failure with the provider's redirect location

  The provider response is returned with its binding, endpoint digest and response hash; transport failure is explicit with the redirect location

  Background:
    Given the input fetch-finance15-module-request.v1
      | field  | type   | what it is | schema |
      | ticker | string |            |        |
      | module | enum   |            |        |
    When the named HTTP capability receives the module request and performs its vault-held credential exchange
    Then it ends at one of its outcomes in fetch-finance15-module-result.v1
      | outcome | classification | what it means | decided by |
      | FETCHED | success        |               |            |
      | FAILED  | failure        |               |            |
    And it calls its providers
      | step            | provider                    | kind       | takes | spec          | what it is asked for |
      | prepare-request | http-exchange               | capability |       | http-exchange |                      |
      | exchange        | ScenarioKernel.NodePlatform | platform   |       |               |                      |

  @scenario:fetch-finance15-module
  Scenario: Fetch finance15 module
    Given the estate-native http-exchange capability and the RAPID_API_KEY vault credential are configured
    When the named HTTP capability receives the module request and performs its vault-held credential exchange
    Then the parsed provider response with its testimony, or the explicit transport failure
