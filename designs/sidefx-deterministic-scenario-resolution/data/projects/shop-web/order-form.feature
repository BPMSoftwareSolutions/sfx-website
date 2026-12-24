@capability:order-form
Feature: Order from the shop's page
  As a shopper
  I want to type the item and how many I want, and see at once what happened to my order
  So that I know it's placed, or why it isn't, without asking anyone.

  The form reads the quantity as a number and, when it reads, asks the place-order capability to place the order with the SKU as typed, spaces trimmed. The page shows the order and its total when it's placed, the reason when it isn't, and asks for a whole number when the quantity doesn't read.

  Background:
    Given the input order-form.v1
      | field    | type   | what it is                      | schema                           |
      | sku      | string | The item’s SKU, as typed.       | {"type":"string","maxLength":40} |
      | quantity | string | How many, as typed.             | {"type":"string","maxLength":12} |
    When Read the quantity, place the order through the place-order capability, and show what happened.
    Then it ends at one of its outcomes in order-notice.v1
      | outcome      | classification | what it means                                      | decided by |
      | CONFIRMED    | success        | The order is placed and the page shows its total.  |            |
      | DECLINED     | failure        | The order isn’t placed and the page shows why.     |            |
      | NOT_A_NUMBER | failure        | The quantity doesn’t read as a number.             |            |
    And it calls its providers
      | step   | provider        | kind       | takes                             | spec        | what it is asked for          |
      | order  | place-order     | capability | sku, quantity                     | place-order | Place the order.              |
      | notice | order-page/show | module     | tone, order, totalCents, refusal  | order-page  | Show the shopper what happened. |

  @scenario:confirm-order @providers:place-order,order-page/show
  Scenario: Confirm an order the shop places
    Given the shopper types an item the shop can fill
    When the shopper submits the form
    Then the page shows the order and its total

    Examples: the fixtures that prove it
      | fixture          |
      | One shirt typed  |

  @scenario:decline-order @providers:place-order,order-page/show
  Scenario: Say why an order isn't placed
    Given the shop refuses the order
    When the shopper submits the form
    Then the page shows the reason

    Examples: the fixtures that prove it
      | fixture                   |
      | Pens past the limit typed |

  @scenario:ask-for-number @providers:order-page/show
  Scenario: Ask for a whole number
    Given the quantity doesn’t read as a number
    When the shopper submits the form
    Then the page asks for a whole number without placing anything

    Examples: the fixtures that prove it
      | fixture           |
      | Quantity in words |
