@capability:assess-invoice-late-fee
Feature: Invoice late fee
  As a billing clerk
  I want the late fee on an overdue invoice worked out the same way every time
  So that what we charge is what our terms say

  Tell what's owed on an overdue invoice: the late fee for the days past its grace period, up to a cap.

  Background:
    Given the input assess-invoice-late-fee-request.v1
      | field         | type    | what it is                                                | schema |
      | invoiceId     | string  | The invoice's id in the billing system.                   |        |
      | annualRateBps | integer | The annual interest rate on what's owed, in basis points. |        |
      | graceDays     | integer | The days past due before a fee runs.                      |        |
      | maxFeeCents   | integer | The most a late fee can be, in cents.                     |        |
    When Read one invoice from the billing API and work out its late fee at an annual rate for every day past the grace period, capped, in whole cents.
    Then it ends at one of its outcomes in assess-invoice-late-fee-result.v1
      | outcome             | classification | what it means                                      | decided by                          |
      | NOT_FOUND           | failure        | The billing API has no such invoice.               | read-invoice.statusCode is "404"    |
      | BILLING_UNAVAILABLE | failure        | The billing API answered with another error.       | read-invoice.status is "HTTP_ERROR" |
      | NOT_DUE             | success        | The invoice isn't open, or owes nothing.           | work-fee.assessment is "NOT_DUE"    |
      | IN_GRACE            | success        | It is no more days past due than the grace period. | work-fee.assessment is "IN_GRACE"   |
      | FEE_CAPPED          | success        | The fee works out over the cap.                    | work-fee.assessment is "FEE_CAPPED" |
      | FEE_DUE             | success        | A fee is due under the cap.                        | work-fee.assessment is "FEE_DUE"    |
    And it calls its providers
      | step         | provider      | kind       | takes | spec          | what it is asked for                                        |
      | read-invoice | http-exchange | capability |       | http-exchange | Reads the invoice from the billing API with its bearer key. |

  @scenario:overdue-past-its-grace-period
  Scenario: Overdue past its grace period
    Given an open invoice 35 days past due
    And a grace period of 10 days
    When its late fee is assessed
    Then the fee for 25 days at 18% a year is due, rounded to the cent as Math.Round rounds
    And it ends at FEE_DUE

    Examples: the fixtures that prove it
      | fixture                                |
      | Contoso, 27 days past due              |
      | Northwind Traders, 35 days past due    |
      | Wide World Importers, 35 days past due |
      | Northwind Traders, at 12%              |

  @scenario:a-fee-over-the-cap
  Scenario: A fee over the cap
    Given a fee that works out over $50
    When its late fee is assessed
    Then $50 is charged
    And it ends at FEE_CAPPED

    Examples: the fixtures that prove it
      | fixture                    |
      | Fabrikam, 70 days past due |

  @scenario:inside-the-grace-period
  Scenario: Inside the grace period
    Given an open invoice 6 days past due
    When its late fee is assessed
    Then no fee is due yet
    And it ends at IN_GRACE

    Examples: the fixtures that prove it
      | fixture                        |
      | Tailspin Toys, 6 days past due |

  @scenario:nothing-to-pay
  Scenario: Nothing to pay
    Given an invoice that is paid
    When its late fee is assessed
    Then it is NOT_DUE
    And it ends at NOT_DUE

    Examples: the fixtures that prove it
      | fixture               |
      | Adventure Works, paid |

  @scenario:no-such-invoice
  Scenario: No such invoice
    Given an invoice id the billing API answers 404 for
    When its late fee is assessed
    Then the outcome is NOT_FOUND
    And it ends at NOT_FOUND

    Examples: the fixtures that prove it
      | fixture                       |
      | An invoice that doesn't exist |

  @scenario:the-billing-api-is-down
  Scenario: The billing API is down
    Given the billing API answers 503
    When its late fee is assessed
    Then the outcome is BILLING_UNAVAILABLE
    And it ends at BILLING_UNAVAILABLE

    Examples: the fixtures that prove it
      | fixture              |
      | The billing API down |
