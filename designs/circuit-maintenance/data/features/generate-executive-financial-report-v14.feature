@capability:generate-executive-financial-report-v14
Feature: Generate Executive Financial Report V14
  As a caller
  I want Executive financial report: the runâ€™s own capability
  So that Executive financial report: the runâ€™s own capability

  the outcome of request-capability-from-objective-v3, as it answered it.

  Background:
    Given the input generate-executive-financial-report-v14-request.v1
      | field          | type   | what it is | schema |
      | objective      | string |            |        |
      | principalId    | string |            |        |
      | conversationId | string |            |        |
      | contractId     | string |            |        |
      | payload        | object |            |        |
    When Executive financial report: the runâ€™s own capability
    Then it ends at one of its outcomes in generate-executive-financial-report-v14-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step        | provider                             | kind       | takes | spec                                 | what it is asked for |
      | operation.1 | request-capability-from-objective-v3 | capability |       | request-capability-from-objective-v3 |                      |
      | operation.2 | request-capability-from-objective-v3 | capability |       | request-capability-from-objective-v3 |                      |
