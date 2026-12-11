@capability:price-order-line
Feature: Order line pricing
  As a buyer
  I want a quantity of a SKU priced the way the warehouse prices it
  So that quotes and orders always agree

  Price a quantity of one SKU: its list price for the quantity, less the volume discount, plus sales tax.

  Background:
    Given the input price-order-line-request.v1
      | field    | type    | what it is                          | schema |
      | sku      | string  | The SKU as the warehouse writes it. |        |
      | quantity | integer | How many units.                     |        |
    When Read the SKU's list price and sales tax from the warehouse's price list, take 5% off from 50 units and 10% from 200, and add sales tax on what is left, each rounded to the cent.
    Then it ends at one of its outcomes in price-order-line-result.v1
      | outcome               | classification | what it means                              | decided by                                |
      | WAREHOUSE_UNAVAILABLE | failure        | The read failed.                           | read-price.status is "FAILED"             |
      | INVALID_QUANTITY      | failure        | The quantity is under one.                 | work-price.decision is "INVALID_QUANTITY" |
      | UNPRICED              | failure        | The price list holds no price for the SKU. | work-price.decision is "UNPRICED"         |
      | PRICED                | success        | The quantity is priced.                    | work-price.decision is "PRICED"           |
    And it calls its providers
      | step       | provider            | kind       | takes | spec                | what it is asked for                                                      |
      | read-price | sql-database-reader | capability |       | sql-database-reader | Reads the SKU's list price and sales tax from the warehouse's price list. |

  @scenario:a-volume-discount-and-tax
  Scenario: A volume discount and tax
    Given a SKU listed at 18.49 with 8.25% tax
    When 50 units are priced
    Then the discount is 46.22 and the total 950.74
    And it ends at PRICED

    Examples: the fixtures that prove it
      | fixture                   |
      | 50 bags of espresso beans |
      | 10 bags, no discount      |
      | 200 bags, 10% off         |
      | 120 boxes of filters      |

  @scenario:no-list-price
  Scenario: No list price
    Given a SKU the price list doesn't hold
    When it is priced
    Then it is UNPRICED
    And it ends at UNPRICED

    Examples: the fixtures that prove it
      | fixture                  |
      | Paper cups, never priced |

  @scenario:under-one-unit
  Scenario: Under one unit
    Given a quantity of 0
    When it is priced
    Then it is INVALID_QUANTITY and the price list isn't read
    And it ends at INVALID_QUANTITY

    Examples: the fixtures that prove it
      | fixture  |
      | No units |

  @scenario:the-database-fails
  Scenario: The database fails
    Given the read fails
    When it is priced
    Then the outcome is WAREHOUSE_UNAVAILABLE
    And it ends at WAREHOUSE_UNAVAILABLE

    Examples: the fixtures that prove it
      | fixture              |
      | The database is down |
