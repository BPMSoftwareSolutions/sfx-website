@capability:generate-executive-financial-report-v6
Feature: Generate executive financial report v6
  As caller
  I want the executive financial report, composed of the seven operations of run 321bffd5, each pinned to its provider capability
  So that the executive financial report, composed of the seven operations of run 321bffd5, each pinned to its provider capability

  the outcome of apply-declared-change, as it answered it.

  Background:
    Given the input generate-executive-financial-report-v6-request.v1
      | field          | type   | what it is | schema |
      | objective      | string |            |        |
      | principalId    | string |            |        |
      | conversationId | string |            |        |
      | contractId     | string |            |        |
      | payload        | object |            |        |
    When the executive financial report, composed of the seven operations of run 321bffd5, each pinned to its provider capability
    Then it ends at one of its outcomes in generate-executive-financial-report-v6-result.v1
      | outcome   | classification | what it means | decided by |
      | COMMITTED | success        |               |            |
