@capability:invoice-late-fee
Feature: invoice-late-fee
  As caller
  I want invoice-late-fee
  So that NOT_FOUND / NOT_DUE / IN_GRACE / FEE_CAPPED / FEE_DUE

  NOT_FOUND / NOT_DUE / IN_GRACE / FEE_CAPPED / FEE_DUE

  Background:
    Given the input invoice-late-fee-request.v1
      | field         | type    | what it is | schema |
      | invoiceId     | string  |            |        |
      | annualRateBps | integer |            |        |
      | graceDays     | integer |            |        |
      | maxFeeCents   | integer |            |        |
    When invoice-late-fee
    Then it ends at one of its outcomes in invoice-late-fee-result.v1
      | outcome    | classification | what it means | decided by |
      | NOT_FOUND  | failure        |               |            |
      | NOT_DUE    | success        |               |            |
      | IN_GRACE   | success        |               |            |
      | FEE_CAPPED | success        |               |            |
      | FEE_DUE    | success        |               |            |
    And it calls its providers
      | step                 | provider      | kind       | takes | spec          | what it is asked for |
      | read-invoice-request | http-exchange | capability |       | http-exchange |                      |
      | read-invoice         | http-exchange | capability |       | http-exchange |                      |
