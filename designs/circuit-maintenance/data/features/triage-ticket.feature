@capability:triage-ticket
Feature: triage-ticket
  As caller
  I want triage-ticket
  So that PAGE_ON_CALL / QUEUE / MANUAL

  PAGE_ON_CALL / QUEUE / MANUAL

  Background:
    Given the input triage-ticket-request.v1
      | field   | type   | what it is | schema |
      | subject | string |            |        |
      | body    | string |            |        |
      | tier    | enum   |            |        |
    When triage-ticket
    Then it ends at one of its outcomes in triage-ticket-result.v1
      | outcome      | classification | what it means | decided by |
      | PAGE_ON_CALL | success        |               |            |
      | QUEUE        | success        |               |            |
      | MANUAL       | success        |               |            |
    And it calls its providers
      | step                    | provider  | kind       | takes | spec      | what it is asked for |
      | classify-ticket-request | ask-model | capability |       | ask-model |                      |
      | classify-ticket         | ask-model | capability |       | ask-model |                      |
