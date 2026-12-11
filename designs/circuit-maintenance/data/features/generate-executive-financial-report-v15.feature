@capability:generate-executive-financial-report-v15
Feature: Generate Executive Financial Report V15
  As a caller
  I want generate-executive-financial-report-v3
  So that generate-executive-financial-report-v3

  the outcome of apply-declared-change, as it answered it.

  Background:
    Given the input generate-executive-financial-report-v15-request.v1
      | field          | type   | what it is | schema |
      | objective      | string |            |        |
      | principalId    | string |            |        |
      | conversationId | string |            |        |
      | contractId     | string |            |        |
      | payload        | object |            |        |
    When generate-executive-financial-report-v3
    Then it ends at one of its outcomes in generate-executive-financial-report-v15-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step         | provider                             | kind       | takes | spec                                 | what it is asked for |
      | operation.1  | request-capability-from-objective-v3 | capability |       | request-capability-from-objective-v3 |                      |
      | operation.2  | request-capability-from-objective-v3 | capability |       | request-capability-from-objective-v3 |                      |
      | operation.3  | ask-system-one                       | capability |       | ask-system-one                       |                      |
      | operation.4  | ask-system-one                       | capability |       | ask-system-one                       |                      |
      | operation.5  | ask-model                            | capability |       | ask-model                            |                      |
      | operation.6  | ask-model                            | capability |       | ask-model                            |                      |
      | operation.7  | generate-executive-financial-report  | capability |       | generate-executive-financial-report  |                      |
      | operation.8  | generate-executive-financial-report  | capability |       | generate-executive-financial-report  |                      |
      | operation.9  | apply-declared-change                | capability |       | apply-declared-change                |                      |
      | operation.10 | apply-declared-change                | capability |       | apply-declared-change                |                      |
      | operation.11 | read-dsl-authoring-fingerprint       | capability |       | read-dsl-authoring-fingerprint       |                      |
      | operation.12 | read-dsl-authoring-fingerprint       | capability |       | read-dsl-authoring-fingerprint       |                      |
      | operation.13 | apply-declared-change                | capability |       | apply-declared-change                |                      |
      | operation.14 | apply-declared-change                | capability |       | apply-declared-change                |                      |
