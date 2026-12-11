@capability:read-dsl-authoring-fingerprint
Feature: Read dsl authoring fingerprint
  As caller
  I want Report, for every capability authored through capability-from-dsl, whether it still carries the authoring fingerprint (no label, the scaffold transformation, a terminal outcome reusing the capability identity, a terminal outcome without a terminal variant) and the retained source to re-author it from
  So that Report, for every capability authored through capability-from-dsl, whether it still carries the authoring fingerprint (no label, the scaffold transformation, a terminal outcome reusing the capability identity, a terminal outcome without a terminal variant) and the retained source to re-author it from

  A count-paired list of fingerprinted capabilities with one flag per finding and the latest retained source digest

  Background:
    Given the input read-dsl-authoring-fingerprint-request.v1
      | field        | type   | what it is | schema |
      | capabilityId | string |            |        |
    When every capability with a retained DSL source is read for the four authoring findings from base tables
    Then it ends at one of its outcomes in read-dsl-authoring-fingerprint-result.v1
      | outcome | classification | what it means | decided by |
      | READ    | success        |               |            |
    And it calls its providers
      | step | provider                            | kind      | takes | spec | what it is asked for |
      | read | sda-declared-read-graph-provider.v1 | statement |       |      |                      |

  @scenario:read-dsl-authoring-fingerprint
  Scenario: Read dsl authoring fingerprint
    Given the selected estate and an optional capability identity
    When every capability with a retained DSL source is read for the four authoring findings from base tables
    Then the fingerprinted capabilities return with counts, flags and the source to re-author from
