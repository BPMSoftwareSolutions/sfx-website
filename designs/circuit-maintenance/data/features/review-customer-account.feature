@capability:review-customer-account @status:proposed-for-review
Feature: A cafe chain customer is reviewed as a priority account or a standard one
  As an account manager at a coffee supplier
  I want one cafe chain customer reviewed each week, from their ticket, their invoice, their stock and their parent company's earnings
  So that I know which customers need attention this week

  It triages the customer's ticket, works out the fee their overdue invoice owes, asks whether the beans they buy need reordering and grades their parent company's earnings, each answered by a provider in its own language.

  Background:
    Given the input review-customer-account-request.v1
      | field     | type   | what it is                                     | schema                                                           |
      | subject   | string | The ticket's subject line                      | {"description":"The ticket's subject line"}                      |
      | body      | string | What the customer wrote                        | {"description":"What the customer wrote"}                        |
      | invoiceId | string | The customer's overdue invoice                 | {"description":"The customer's overdue invoice"}                 |
      | sku       | string | The beans they buy, by stock number            | {"description":"The beans they buy, by stock number"}            |
      | ticker    | string | Their parent company, as its exchange lists it | {"description":"Their parent company, as its exchange lists it"} |
    When the ticket is triaged, the invoice's fee worked out, the stock checked and the parent company's earnings graded
    Then it ends at one of its outcomes in review-customer-account-result.v1
      | outcome          | classification | what it means                                                             | decided by |
      | PRIORITY_ACCOUNT | success        | A billing ticket, a fee due, beans to reorder and a strong parent company |            |
      | STANDARD         | success        | Any other account                                                         |            |
    And it calls its providers
      | step     | provider         | kind       | takes                                            | spec             | what it is asked for                                             |
      | triage   | triage-ticket    | capability | subject, body, tier                              | triage-ticket    | where the ticket should go, answered in Node                     |
      | late-fee | invoice-late-fee | capability | invoiceId, annualRateBps, graceDays, maxFeeCents | invoice-late-fee | the fee the overdue invoice owes, answered in C#                 |
      | reorder  | stock-reorder    | capability | sku, safetyDays, coverDays                       | stock-reorder    | whether the beans need reordering, answered in Java              |
      | credit   | earnings-quality | capability | ticker, strongAtPct, weakBelowPct                | earnings-quality | how strong the parent company's earnings are, answered in Python |

  @scenario:priority @status:proposed-for-review
  Scenario: A billing ticket with a fee due and beans to reorder is a priority account
    Given a ticket about a double charge
    And an overdue invoice past its grace days
    And beans running below their safety stock
    And a parent company with strong earnings
    When the four providers answer
    Then it ends PRIORITY_ACCOUNT

  @scenario:standard @status:proposed-for-review
  Scenario: A customer with nothing due is a standard account
    Given a ticket about a delivery
    And an invoice that is not yet due
    When the four providers answer
    Then it ends STANDARD

  @slo:review
  Scenario: its review service level is met
    Given the service level:
      | SLI                                                  | SLO target | baseline | measures |
      | p95 time of the run, from the request to its outcome | under 5 s  | proposed | run      |
