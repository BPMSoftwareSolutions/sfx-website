@capability:place-order
Feature: Place an order for an item the shop stocks
  As a shopper
  I want to order an item in a quantity the shop can fill
  So that I get a receipt for what I ordered, or the reason it can't be placed.

  The circuit finds the item in the orders database and refuses a quantity under one, an item the shop doesn't stock, more than it holds and more than its per-order limit. Otherwise it places the order, taking the stock and keeping the order in one transaction. It answers the receipt either way.

  Background:
    Given the input order-request.v1
      | field    | type    | what it is                      | schema                                            |
      | sku      | string  | The item’s stock-keeping unit.  | {"type":"string","pattern":"^[A-Z]{3}-[0-9]{2}$"} |
      | quantity | integer | How many the shopper asks for.  | {"type":"integer","minimum":-1000,"maximum":1000} |
    When Place the order within the item’s stock and its per-order limit, and answer the receipt.
    Then it ends at one of its outcomes in order-receipt.v1
      | outcome          | classification | what it means                           | decided by |
      | PLACED           | success        | The order is kept and the stock taken.  |            |
      | INVALID_QUANTITY | failure        | The quantity is under one.              |            |
      | UNKNOWN_ITEM     | failure        | The shop stocks no item by that SKU.    |            |
      | OUT_OF_STOCK     | failure        | The shop holds fewer than asked.        |            |
      | OVER_LIMIT       | failure        | The item allows fewer in one order.     |            |
    And it calls its providers
      | step  | provider              | kind     | takes                     | spec      | what it is asked for                 |
      | item  | orders-db/find-item   | platform | sku                       | orders-db | Find the item by its SKU.            |
      | order | orders-db/place-order | platform | sku, quantity, totalCents | orders-db | Take the stock and keep the order.   |

  @scenario:place-order @providers:orders-db/find-item,orders-db/place-order
  Scenario: Place an order within stock and limit
    Given the shop stocks the item with enough left and no lower limit
    When the shopper orders it
    Then it answers PLACED with the order kept and its total

    Examples: the fixtures that prove it
      | fixture                |
      | One shirt              |
      | Ten pens, at the limit |

  @scenario:refuse-quantity @providers:orders-db/find-item
  Scenario: Refuse a quantity under one
    Given the shopper asks for none
    When the shopper orders it
    Then it answers INVALID_QUANTITY without asking the database

    Examples: the fixtures that prove it
      | fixture         |
      | Nothing ordered |

  @scenario:refuse-unknown @providers:orders-db/find-item
  Scenario: Refuse an item the shop doesn't stock
    Given the database holds no item by that SKU
    When the shopper orders it
    Then it answers UNKNOWN_ITEM

    Examples: the fixtures that prove it
      | fixture      |
      | No such item |

  @scenario:refuse-stock @providers:orders-db/find-item
  Scenario: Refuse more than the shop holds
    Given the shop holds fewer than the shopper asks for
    When the shopper orders it
    Then it answers OUT_OF_STOCK and takes nothing

    Examples: the fixtures that prove it
      | fixture                  |
      | More shirts than stocked |

  @scenario:refuse-limit @providers:orders-db/find-item
  Scenario: Refuse more than one order allows
    Given the item allows fewer in one order than the shopper asks for
    When the shopper orders it
    Then it answers OVER_LIMIT and takes nothing

    Examples: the fixtures that prove it
      | fixture             |
      | Pens past the limit |
