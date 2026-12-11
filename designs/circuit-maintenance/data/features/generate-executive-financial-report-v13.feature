@capability:generate-executive-financial-report-v13
Feature: Generate Executive Financial Report V13
  As a caller
  I want generate-executive-financial-report-v3
  So that generate-executive-financial-report-v3

  the outcome of apply-declared-change, as it answered it.

  Background:
    Given the input generate-executive-financial-report-v13-request.v1
      | field          | type   | what it is | schema |
      | objective      | string |            |        |
      | principalId    | string |            |        |
      | conversationId | string |            |        |
      | contractId     | string |            |        |
      | payload        | object |            |        |
    When generate-executive-financial-report-v3
    Then it ends at one of its outcomes in generate-executive-financial-report-v13-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step        | provider                             | kind       | takes | spec                                 | what it is asked for |
      | operation.1 | request-capability-from-objective-v3 | capability |       | request-capability-from-objective-v3 |                      |
      | operation.2 | ask-system-one                       | capability |       | ask-system-one                       |                      |
      | operation.3 | ask-model                            | capability |       | ask-model                            |                      |
      | operation.4 | generate-executive-financial-report  | capability |       | generate-executive-financial-report  |                      |
      | operation.5 | apply-declared-change                | capability |       | apply-declared-change                |                      |
      | operation.6 | read-dsl-authoring-fingerprint       | capability |       | read-dsl-authoring-fingerprint       |                      |
      | operation.7 | apply-declared-change                | capability |       | apply-declared-change                |                      |
