@capability:http-exchange
Feature: Http exchange
  As caller
  I want Exchange one HTTP request that carries a credential with an endpoint: the credential is named by reference, released inside the graph by read-vault-credential from the host vault and injected as the declared header (with an optional prefix such as Bearer), and the request is exchanged through the declared mechanic sfx-http-exchange-port.v1 whose provider is the DEPENDENCY http-client; the estate-native replacement of the kernel-shipped governed HTTP exchange and its credential binding
  So that Exchange one HTTP request that carries a credential with an endpoint: the credential is named by reference, released inside the graph by read-vault-credential from the host vault and injected as the declared header (with an optional prefix such as Bearer), and the request is exchanged through the declared mechanic sfx-http-exchange-port.v1 whose provider is the DEPENDENCY http-client; the estate-native replacement of the kernel-shipped governed HTTP exchange and its credential binding

  http-exchange-result.v1 EXCHANGED for a 2xx status or HTTP_ERROR otherwise, with the status, content type, body text, base64 body bytes, body hash and the allowed response headers (content-type, retry-after, location); a vault failure is refused as VAULT_CREDENTIAL_FAILED; the credential value never enters the run input or result

  Background:
    Given the input http-exchange-request.v1
      | field               | type   | what it is | schema |
      | method              | enum   |            |        |
      | url                 | string |            |        |
      | credentialReference | string |            |        |
      | credentialHeader    | string |            |        |
      | credentialPrefix    | string |            |        |
      | safeHeaderName      | string |            |        |
      | safeHeaderValue     | string |            |        |
      | accept              | string |            |        |
      | body                | string |            |        |
      | mediaType           | string |            |        |
      | context             | object |            |        |
    When the credential is released and the request is exchanged with the endpoint
    Then it ends at one of its outcomes in http-exchange-result.v1
      | outcome    | classification | what it means | decided by |
      | EXCHANGED  | success        |               |            |
      | HTTP_ERROR | failure        |               |            |
    And it calls its providers
      | step       | provider                            | kind      | takes | spec | what it is asked for |
      | credential | sfx-vault-file-reference            | platform  |       |      |                      |
      | assign     | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | exchange   | http-client-vault-exchange          | platform  |       |      |                      |
      | return     | sda-declared-read-graph-provider.v1 | statement |       |      |                      |

  @scenario:http-exchange
  Scenario: Http exchange
    Given read-vault-credential is bound to the provider port http-exchange-credential and the mechanic sfx-http-exchange-port.v1 is bound to the DEPENDENCY http-client
    When the credential is released and the request is exchanged with the endpoint
    Then the response returns with its status, headers and body, and the members of the caller context
