@capability:quote-order
Feature: Quotes
  As a café buyer
  I want a quote before I order
  So that I know what the order will cost

  Quote a quantity of one SKU, priced as an order of it would be.

  Background:
    Given the input quote-order-request.v1
      | field    | type    | what it is                          | schema |
      | sku      | string  | The SKU as the warehouse writes it. |        |
      | quantity | integer | How many units.                     |        |
    When Price the quantity of the SKU with the warehouse's own pricing, and quote the unit price, the discount, the tax and the total.
    Then it ends at one of its outcomes in quote-order-result.v1
      | outcome               | classification | what it means                              | decided by                              |
      | WAREHOUSE_UNAVAILABLE | failure        | The database couldn't answer.              | price.status is "WAREHOUSE_UNAVAILABLE" |
      | INVALID_QUANTITY      | failure        | The quantity is under one.                 | price.status is "INVALID_QUANTITY"      |
      | UNPRICED              | failure        | The price list holds no price for the SKU. | price.status is "UNPRICED"              |
      | QUOTED                | success        | The quantity is priced.                    | price.status is "PRICED"                |
    And it calls its providers
      | step  | provider         | kind       | takes         | spec             | what it is asked for                                        |
      | price | price-order-line | capability | sku, quantity | price-order-line | Prices the quantity of the SKU: the group's shared pricing. |

  @scenario:a-quote-with-the-volume-discount
  Scenario: A quote with the volume discount
    Given a SKU listed at 18.49 with 8.25% tax
    When 200 units are quoted
    Then the total is 3,602.78
    And it ends at QUOTED

    Examples: the fixtures that prove it
      | fixture              |
      | A quote for 200 bags |
      | A quote for 50 bags  |

  @scenario:no-list-price
  Scenario: No list price
    Given a SKU the price list doesn't hold
    When it is quoted
    Then it is UNPRICED
    And it ends at UNPRICED

    Examples: the fixtures that prove it
      | fixture                  |
      | Paper cups, never priced |

  @scenario:the-database-fails
  Scenario: The database fails
    Given the database can't answer
    When it is quoted
    Then the outcome is WAREHOUSE_UNAVAILABLE
    And it ends at WAREHOUSE_UNAVAILABLE

    Examples: the fixtures that prove it
      | fixture              |
      | The database is down |
