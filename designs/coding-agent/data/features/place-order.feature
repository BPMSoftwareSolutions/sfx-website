@capability:place-order
Feature: Orders
  As a café's buying system
  I want to place an order against what's in stock
  So that what I order is reserved and priced

  Place an order for one SKU: check it can be filled, price it, record it and reserve the units.

  Background:
    Given the input place-order-request.v1
      | field      | type    | what it is                                                 | schema |
      | orderRef   | string  | The order's own reference, as the café's system writes it. |        |
      | customerId | string  | The café the order is for.                                 |        |
      | sku        | string  | The SKU as the warehouse writes it.                        |        |
      | quantity   | integer | How many units.                                            |        |
    When Check the quantity, read the SKU's stock, turn down what can't be filled, price the order with the warehouse's own pricing, write the order's row and reserve its units.
    Then it ends at one of its outcomes in place-order-result.v1
      | outcome               | classification | what it means                                      | decided by                                 |
      | WAREHOUSE_UNAVAILABLE | failure        | The stock read failed.                             | read-stock.status is "FAILED"              |
      | INVALID_QUANTITY      | failure        | The quantity is under one or over 500.             | check-order.decision is "INVALID_QUANTITY" |
      | UNKNOWN_SKU           | failure        | The warehouse holds no row for the SKU.            | check-order.decision is "UNKNOWN_SKU"      |
      | DISCONTINUED          | failure        | The warehouse marks it discontinued, in any case.  | check-order.decision is "DISCONTINUED"     |
      | OUT_OF_STOCK          | failure        | More is ordered than is available.                 | check-order.decision is "OUT_OF_STOCK"     |
      | UNPRICED              | failure        | The price list holds no price for the SKU.         | price.status is "UNPRICED"                 |
      | PLACED                | success        | The order's row is written and its units reserved. | reserve-stock.status is "WROTE"            |
    And it calls its providers
      | step          | provider            | kind       | takes         | spec                | what it is asked for                                                     |
      | read-stock    | sql-database-reader | capability |               | sql-database-reader | Reads the SKU's stock row from the warehouse database.                   |
      | price         | price-order-line    | capability | sku, quantity | price-order-line    | Prices the order: the group's shared pricing.                            |
      | record-order  | sql-database-writer | capability |               | sql-database-writer | Writes the order's row and reserves its units in the warehouse database. |
      | reserve-stock | sql-database-writer | capability |               | sql-database-writer | Writes the order's row and reserves its units in the warehouse database. |

  @scenario:an-order-that-can-be-filled
  Scenario: An order that can be filled
    Given 90 units available and a list price of 18.49
    When 50 units are ordered
    Then it is PLACED for 950.74 and 50 units are reserved
    And it ends at PLACED

    Examples: the fixtures that prove it
      | fixture               |
      | Café Ritual's 50 bags |

  @scenario:more-than-is-available
  Scenario: More than is available
    Given 90 units available
    When 120 units are ordered
    Then it is OUT_OF_STOCK and nothing is written
    And it ends at OUT_OF_STOCK

    Examples: the fixtures that prove it
      | fixture                     |
      | 120 bags, with 90 available |

  @scenario:a-discontinued-sku
  Scenario: A discontinued SKU
    Given a SKU the warehouse marks DISCONTINUED
    When it is ordered
    Then it is DISCONTINUED
    And it ends at DISCONTINUED

    Examples: the fixtures that prove it
      | fixture                   |
      | Decaf beans, DISCONTINUED |

  @scenario:no-list-price
  Scenario: No list price
    Given a SKU in stock the price list doesn't hold
    When it is ordered
    Then it is UNPRICED and nothing is written
    And it ends at UNPRICED

    Examples: the fixtures that prove it
      | fixture                           |
      | Paper cups in stock, never priced |
