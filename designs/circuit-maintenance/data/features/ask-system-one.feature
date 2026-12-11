@capability:ask-system-one
Feature: Ask system one
  As caller
  I want Ask TypeSafe's System One model (Jev) typed questions about a state and get typed answers back, with no text generation, through our own providers: the estate database composes the request {model, state, questions} for POST https://api.typesafe.ai/v1/systemone (statement of sql/inspect/typesafe/00-compose-system-one-request.sql on sfx-estate-database run-statement), http-exchange sends it with the vault credential TYPESAFE_AI_API_KEY injected as Authorization Bearer (the key never enters the run input or result), and the estate database reads the response into typed answers (sql/inspect/typesafe/01-read-system-one-answers.sql): choice with per-option probabilities and confidence, score with its legend, noul with the probability a statement is true, box; and the token usage
  So that Ask TypeSafe's System One model (Jev) typed questions about a state and get typed answers back, with no text generation, through our own providers: the estate database composes the request {model, state, questions} for POST https://api.typesafe.ai/v1/systemone (statement of sql/inspect/typesafe/00-compose-system-one-request.sql on sfx-estate-database run-statement), http-exchange sends it with the vault credential TYPESAFE_AI_API_KEY injected as Authorization Bearer (the key never enters the run input or result), and the estate database reads the response into typed answers (sql/inspect/typesafe/01-read-system-one-answers.sql): choice with per-option probabilities and confidence, score with its legend, noul with the probability a statement is true, box; and the token usage

  system-one-answers.v1 ANSWERED with the model, the typed answers keyed by question id and the token usage, or REFUSED, CONTEXT_EXCEEDED, UNAUTHORIZED, TOO_LARGE, RATE_LIMITED, OVERLOADED or FAILED with the HTTP status and the response body as detail; the caller context, when given, returns as context

  Background:
    Given the input system-one-request.v1
      | field     | type   | what it is | schema |
      | state     | string |            |        |
      | questions | object |            |        |
      | model     | string |            |        |
      | context   | object |            |        |
    When the request is composed, exchanged with System One and its response read
    Then it ends at one of its outcomes in system-one-answers.v1
      | outcome          | classification | what it means | decided by |
      | ANSWERED         | success        |               |            |
      | REFUSED          | failure        |               |            |
      | CONTEXT_EXCEEDED | failure        |               |            |
      | UNAUTHORIZED     | failure        |               |            |
      | TOO_LARGE        | failure        |               |            |
      | RATE_LIMITED     | failure        |               |            |
      | OVERLOADED       | failure        |               |            |
      | FAILED           | failure        |               |            |
    And it calls its providers
      | step              | provider                                 | kind       | takes | spec          | what it is asked for |
      | vault             | sfx-vault-file-host                      | platform   |       |               |                      |
      | credential        | sfx-estate-database-credential           | platform   |       |               |                      |
      | open              | sfx-vault-secret-service-reference-carry | platform   |       |               |                      |
      | compose           | sfx-estate-database-run-statement        | statement  |       |               |                      |
      | exchange          | http-exchange                            | capability |       | http-exchange |                      |
      | answer-vault      | sfx-vault-file-host                      | platform   |       |               |                      |
      | answer-credential | sfx-estate-database-credential           | platform   |       |               |                      |
      | answer-open       | sfx-vault-secret-service-reference-carry | platform   |       |               |                      |
      | answer            | sfx-estate-database-run-statement        | statement  |       |               |                      |

  @scenario:ask-system-one
  Scenario: Ask system one
    Given the vault credential TYPESAFE_AI_API_KEY, http-exchange, the host vault and the estate database credential
    When the request is composed, exchanged with System One and its response read
    Then the outcome is ANSWERED with the typed answers and the token usage, or the status that names why there are none
