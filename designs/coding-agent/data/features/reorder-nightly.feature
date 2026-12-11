@capability:reorder-nightly
Feature: Nightly reorder
  As the warehouse
  I want what's low reordered every night
  So that nothing runs out before the next delivery

  Every night, order whatever has fallen to its reorder point, in whole cases, on one purchase order.

  Background:
    Given the input reorder-nightly-request.v1
      | field      | type    | what it is                                                   | schema |
      | safetyDays | integer | The days of demand kept as safety stock.                     |        |
      | coverDays  | integer | The days of demand an order covers beyond the reorder point. |        |
    When Read every SKU's stock, leave out what's discontinued or above its reorder point, bring the rest up to the reorder point and the cover days in whole cases, and send them to the roaster as one purchase order.
    Then it ends at one of its outcomes in reorder-nightly-result.v1
      | outcome               | classification | what it means                               | decided by                                  |
      | WAREHOUSE_UNAVAILABLE | failure        | The stock read failed.                      | read-stock.status is "FAILED"               |
      | NOTHING_TO_ORDER      | success        | No SKU is at or below its reorder point.    | work-run.decision is "NOTHING_TO_ORDER"     |
      | SUPPLIER_UNAVAILABLE  | failure        | The roaster didn't take the purchase order. | work-run.decision is "SUPPLIER_UNAVAILABLE" |
      | ORDERED               | success        | The roaster took the purchase order.        | work-run.decision is "ORDERED"              |
    And it calls its providers
      | step       | provider            | kind       | takes                                                                                         | spec                | what it is asked for                                     |
      | read-stock | sql-database-reader | capability |                                                                                               | sql-database-reader | Reads every SKU's stock row from the warehouse database. |
      | send-order | http-exchange       | capability | method, url, credentialReference, credentialHeader, credentialPrefix, accept, mediaType, body | http-exchange       | Sends the purchase order to the roaster's API.           |

  @scenario:some-skus-are-low
  Scenario: Some SKUs are low
    Given two SKUs at or below their reorder point
    When the reorder runs
    Then one purchase order holds a line for each, in whole cases
    And it ends at ORDERED

    Examples: the fixtures that prove it
      | fixture         |
      | Tonight's stock |

  @scenario:nothing-is-low
  Scenario: Nothing is low
    Given every SKU above its reorder point
    When the reorder runs
    Then nothing is sent
    And it ends at NOTHING_TO_ORDER

    Examples: the fixtures that prove it
      | fixture                            |
      | Everything above its reorder point |

  @scenario:the-roaster-doesn-t-take-it
  Scenario: The roaster doesn't take it
    Given the roaster's API answers 503
    When the reorder runs
    Then the outcome is SUPPLIER_UNAVAILABLE, with the lines it meant to order
    And it ends at SUPPLIER_UNAVAILABLE

    Examples: the fixtures that prove it
      | fixture                       |
      | The roaster's API answers 503 |
