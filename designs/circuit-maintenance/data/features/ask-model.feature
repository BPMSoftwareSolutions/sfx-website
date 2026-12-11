@capability:ask-model
Feature: Ask model
  As caller
  I want Ask the selected model provider one governed model request through our own providers: the estate database resolves the provider from the declared rows of sidefx:model-providers (the request modelProvider, else the MODEL_SELECTION of its modelRole or requestId, else default) and writes the request in that provider dialect (statement of sql/inspect/model-providers/00-compose-model-request.sql); http-exchange sends it with the provider vault credential; the estate database reads the answer into governed model response evidence (statement of sql/inspect/model-providers/01-normalize-model-response.sql)
  So that Ask the selected model provider one governed model request through our own providers: the estate database resolves the provider from the declared rows of sidefx:model-providers (the request modelProvider, else the MODEL_SELECTION of its modelRole or requestId, else default) and writes the request in that provider dialect (statement of sql/inspect/model-providers/00-compose-model-request.sql); http-exchange sends it with the provider vault credential; the estate database reads the answer into governed model response evidence (statement of sql/inspect/model-providers/01-normalize-model-response.sql)

  governed-model-response-evidence.v1 with the disposition (MODEL_RESPONSE_OBTAINED, RESPONSE_FORMAT_NOT_SATISFIED, MODEL_RESPONSE_EMPTY, PROVIDER_RATE_LIMITED, PROVIDER_UNAUTHORIZED, PROVIDER_UNAVAILABLE or PROVIDER_REQUEST_REJECTED), the response text and structured value, the token usage, the resolved provider and model, and the receipt with the request lineage

  Background:
    Given the input model-ask-request.v1
      | field          | type   | what it is | schema |
      | requestId      | string |            |        |
      | requestLineage | array  |            |        |
      | modelRequest   | object |            |        |
      | modelRole      | string |            |        |
      | modelProvider  | string |            |        |
    When the provider request is composed from the selection, exchanged with the provider and its answer read
    Then it ends at one of its outcomes in model-ask-evidence.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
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
      | normalize         | sfx-estate-database-run-statement        | statement  |       |               |                      |

  @scenario:ask-model
  Scenario: Ask model
    Given the declared model providers and selections, the provider vault credential, http-exchange, the host vault and the estate database credential
    When the provider request is composed from the selection, exchanged with the provider and its answer read
    Then the outcome is governed model response evidence naming the provider, the model, the answer and the token usage, or the disposition that names why there is no answer
