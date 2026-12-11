@capability:serve-api-request
Feature: Serve api request
  As caller
  I want The declared API frontdoor: identify the caller from the digest the authenticated ingress presents (sfx-identity resolves the session), read sidefx-api-interface.v1 with the request, resolve the declared operation, admit the caller and bind its input in SEJ, run the operation's capability, and compose the api-response.v1. A refusal is answered as declared, through answer-api-response.
  So that The declared API frontdoor: identify the caller from the digest the authenticated ingress presents (sfx-identity resolves the session), read sidefx-api-interface.v1 with the request, resolve the declared operation, admit the caller and bind its input in SEJ, run the operation's capability, and compose the api-response.v1. A refusal is answered as declared, through answer-api-response.

  the api-response.v1 of the request: status, headers and body

  Background:
    Given the input serve-api-request-request.v1
      | field   | type   | what it is | schema |
      | request | object |            |        |
      | caller  | object |            |        |
    When The declared API frontdoor: identify the caller from the digest the authenticated ingress presents (sfx-identity resolves the session), read sidefx-api-interface.v1 with the request, resolve the declared operation, admit the caller and bind its input in SEJ, run the operation's capability, and compose the api-response.v1. A refusal is answered as declared, through answer-api-response.
    Then it ends at one of its outcomes in serve-api-request-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step      | provider                      | kind       | takes | spec                | what it is asked for |
      | identify  | sql-database-reader           | capability |       | sql-database-reader |                      |
      | interface | sql-database-reader           | capability |       | sql-database-reader |                      |
      | dispatch  | generic-capability-invocation | capability |       |                     |                      |
