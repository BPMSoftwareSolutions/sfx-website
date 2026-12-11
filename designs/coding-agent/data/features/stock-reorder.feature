@capability:advise-stock-reorder
Feature: Stock reorder
  As a buyer
  I want to know which SKUs to reorder and how much
  So that we don't run out before the next delivery

  Tell whether a SKU needs reordering, and how many units to order in whole cases.

  Background:
    Given the input advise-stock-reorder-request.v1
      | field      | type    | what it is                                                   | schema |
      | sku        | string  | The SKU as the warehouse writes it.                          |        |
      | safetyDays | integer | The days of demand kept as safety stock.                     |        |
      | coverDays  | integer | The days of demand an order covers beyond the reorder point. |        |
    When Read one SKU's stock from the warehouse database, compare what's available with its reorder point, and say how many whole cases bring it back up to its target.
    Then it ends at one of its outcomes in advise-stock-reorder-result.v1
      | outcome               | classification | what it means                                      | decided by                              |
      | WAREHOUSE_UNAVAILABLE | failure        | The read failed.                                   | read-stock.status is "FAILED"           |
      | UNKNOWN_SKU           | failure        | The warehouse holds no row for the SKU.            | work-reorder.decision is "UNKNOWN_SKU"  |
      | DISCONTINUED          | success        | The warehouse marks it discontinued, in any case.  | work-reorder.decision is "DISCONTINUED" |
      | IN_STOCK              | success        | More is available than its reorder point.          | work-reorder.decision is "IN_STOCK"     |
      | REORDER               | success        | What's available is at or below its reorder point. | work-reorder.decision is "REORDER"      |
    And it calls its providers
      | step       | provider            | kind       | takes | spec                | what it is asked for                                   |
      | read-stock | sql-database-reader | capability |       | sql-database-reader | Reads the SKU's stock row from the warehouse database. |

  @scenario:at-or-below-the-reorder-point
  Scenario: At or below the reorder point
    Given a SKU with 90 available and a reorder point of 120
    When its stock is checked
    Then it is REORDER for enough whole cases to reach its target
    And it ends at REORDER

    Examples: the fixtures that prove it
      | fixture                                           |
      | Espresso beans, 1 kg                              |
      | Cups, 12 oz, oversold                             |
      | Espresso beans, a day's safety and a week's cover |

  @scenario:above-the-reorder-point
  Scenario: Above the reorder point
    Given more available than its reorder point
    When its stock is checked
    Then it is IN_STOCK
    And it ends at IN_STOCK

    Examples: the fixtures that prove it
      | fixture            |
      | Paper filters, 100 |

  @scenario:discontinued-whatever-its-case
  Scenario: Discontinued, whatever its case
    Given a SKU the warehouse marks DISCONTINUED or discontinued
    When its stock is checked
    Then it is DISCONTINUED and nothing is ordered
    And it ends at DISCONTINUED

    Examples: the fixtures that prove it
      | fixture                     |
      | Decaf beans, 1 kg           |
      | Vanilla syrup, a legacy row |

  @scenario:a-sku-the-warehouse-doesn-t-hold
  Scenario: A SKU the warehouse doesn't hold
    Given a SKU with no row
    When its stock is checked
    Then it is UNKNOWN_SKU
    And it ends at UNKNOWN_SKU

    Examples: the fixtures that prove it
      | fixture                          |
      | A SKU the warehouse doesn't hold |

  @scenario:the-warehouse-database-fails
  Scenario: The warehouse database fails
    Given the read fails
    When its stock is checked
    Then the outcome is WAREHOUSE_UNAVAILABLE
    And it ends at WAREHOUSE_UNAVAILABLE

    Examples: the fixtures that prove it
      | fixture                     |
      | The warehouse database down |
