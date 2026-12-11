@capability:download-artifact
Feature: Download artifact
  As caller
  I want Download one owned artifact from the store - resolve the owner's artifact by its id and deliver its bytes on the calling channel under its name and media type, where the client listener writes the file and checks it against the content digest
  So that Download one owned artifact from the store - resolve the owner's artifact by its id and deliver its bytes on the calling channel under its name and media type, where the client listener writes the file and checks it against the content digest

  artifact-download.v1 with the artifact address, the delivery disposition and the artifact-delivery-receipt.v1 the client listener turns into the file

  Background:
    Given the input artifact-download-request.v1
      | field            | type   | what it is | schema |
      | ownerPrincipalId | string |            |        |
      | artifactId       | string |            |        |
    When the artifact is resolved from the store and its bytes are delivered on stdio
    Then it ends at one of its outcomes in artifact-download.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step    | provider                            | kind      | takes | spec | what it is asked for |
      | prepare | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | deliver | ScenarioKernel.NodePlatform         | platform  |       |      |                      |
      | return  | sda-declared-read-graph-provider.v1 | statement |       |      |                      |

  @scenario:download-artifact
  Scenario: Download artifact
    Given an owner principal and one of its artifact ids
    When the artifact is resolved from the store and its bytes are delivered on stdio
    Then the artifact address and the delivery receipt for the client listener
