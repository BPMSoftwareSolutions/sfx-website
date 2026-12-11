@capability:generate-executive-financial-report-v7
Feature: Generate executive financial report v7
  As caller
  I want the executive financial report flow of run 321bffd5: handle the request, select the tooling, construct the tooling input, act, retain, remember and record, each step bound to its provider capability
  So that the executive financial report flow of run 321bffd5: handle the request, select the tooling, construct the tooling input, act, retain, remember and record, each step bound to its provider capability

  the outcome of the record step, apply-declared-change, as it answered it.

  Background:
    Given the input generate-executive-financial-report-v7-request.v1
      | field          | type   | what it is | schema |
      | objective      | string |            |        |
      | principalId    | string |            |        |
      | conversationId | string |            |        |
      | contractId     | string |            |        |
      | payload        | object |            |        |
    When the executive financial report flow of run 321bffd5: handle the request, select the tooling, construct the tooling input, act, retain, remember and record, each step bound to its provider capability
    Then it ends at one of its outcomes in generate-executive-financial-report-v7-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
