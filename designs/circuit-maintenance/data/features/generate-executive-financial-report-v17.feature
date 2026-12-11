@capability:generate-executive-financial-report-v17
Feature: Generate Executive Financial Report V17
  As a caller
  I want generate-executive-financial-report-v17
  So that generate-executive-financial-report-v17

  the outcome of request-capability-from-objective-v3, as it answered it.

  Background:
    Given the input generate-executive-financial-report-v17-request.v1
      | field          | type   | what it is | schema |
      | objective      | string |            |        |
      | principalId    | string |            |        |
      | conversationId | string |            |        |
      | contractId     | string |            |        |
      | payload        | object |            |        |
    When generate-executive-financial-report-v17
    Then it ends at one of its outcomes in generate-executive-financial-report-v17-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step        | provider                             | kind       | takes | spec                                 | what it is asked for |
      | operation.1 | request-capability-from-objective-v3 | capability |       | request-capability-from-objective-v3 |                      |
      | operation.2 | request-capability-from-objective-v3 | capability |       | request-capability-from-objective-v3 |                      |
