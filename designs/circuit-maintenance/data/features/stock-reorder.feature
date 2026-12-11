@capability:stock-reorder
Feature: stock-reorder
  As caller
  I want stock-reorder
  So that UNKNOWN_SKU / DISCONTINUED / IN_STOCK / REORDER

  UNKNOWN_SKU / DISCONTINUED / IN_STOCK / REORDER

  Background:
    Given the input stock-reorder-request.v1
      | field      | type    | what it is | schema |
      | sku        | string  |            |        |
      | safetyDays | integer |            |        |
      | coverDays  | integer |            |        |
    When stock-reorder
    Then it ends at one of its outcomes in stock-reorder-result.v1
      | outcome      | classification | what it means | decided by |
      | UNKNOWN_SKU  | failure        |               |            |
      | DISCONTINUED | success        |               |            |
      | IN_STOCK     | success        |               |            |
      | REORDER      | success        |               |            |
    And it calls its providers
      | step               | provider            | kind       | takes | spec                | what it is asked for |
      | read-stock-request | sql-database-reader | capability |       | sql-database-reader |                      |
      | read-stock         | sql-database-reader | capability |       | sql-database-reader |                      |
