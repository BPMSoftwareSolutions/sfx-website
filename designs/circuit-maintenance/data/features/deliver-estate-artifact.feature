@capability:deliver-estate-artifact
Feature: Deliver estate artifact
  As caller
  I want Deliver a retained estate artifact through an authorized output surface - artifact-estate (content-addressed retention, inspect by digest) or stdio (bytes on the calling channel) - with a readback digest at delivery time and named refusals for every unavailable surface or unauthorized destination
  So that Deliver a retained estate artifact through an authorized output surface - artifact-estate (content-addressed retention, inspect by digest) or stdio (bytes on the calling channel) - with a readback digest at delivery time and named refusals for every unavailable surface or unauthorized destination

  The artifact-delivery-receipt.v1 with surface, destinationRef, disposition DELIVERED, readbackDigest and the caller material for stdio; or a named refusal naming the missing provider or the authorized destination set

  Background:
    Given the input artifact-delivery-request.v1
      | field          | type   | what it is | schema |
      | artifactRef    | string |            |        |
      | surface        | string |            |        |
      | destinationRef | string |            |        |
      | name           | string |            |        |
      | mediaType      | string |            |        |
    When the delivery request is built against the authorized surfaces and destinations and the deliverer re-reads and re-hashes the artifact
    Then it ends at one of its outcomes in artifact-delivery-receipt.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step    | provider                            | kind      | takes | spec | what it is asked for |
      | build   | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | deliver | sda-declared-read-graph-provider.v1 | statement |       |      |                      |

  @scenario:deliver-estate-artifact
  Scenario: Deliver estate artifact
    Given a retained artifact digest and a requested output surface
    When the delivery request is built against the authorized surfaces and destinations and the deliverer re-reads and re-hashes the artifact
    Then the delivery receipt returns with the readback digest and the actual destination, or a refusal names the missing provider or the authorized destinations
