@capability:analysis-draw-seeded-range
Feature: Analysis draw seeded range
  As caller
  I want Invoke the existing stored procedure analysis.draw_seeded_range through a governed capability without rewriting its SQL logic
  So that Invoke the existing stored procedure analysis.draw_seeded_range through a governed capability without rewriting its SQL logic

  The rows analysis.draw_seeded_range returns, with row count and the promoted capability identity, or a named refusal

  Background:
    Given the input analysis-draw-seeded-range-request.v1
      | field | type    | what it is | schema |
      | seed  | integer |            |        |
      | count | integer |            |        |
      | low   | integer |            |        |
      | high  | integer |            |        |
    When Invoke the existing stored procedure analysis.draw_seeded_range through a governed capability without rewriting its SQL logic
    Then it ends at one of its outcomes in analysis-draw-seeded-range-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step       | provider                                 | kind      | takes | spec | what it is asked for |
      | vault      | sfx-vault-file-host                      | platform  |       |      |                      |
      | credential | sfx-estate-database-credential           | platform  |       |      |                      |
      | open       | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | read       | sfx-estate-database-run-statement        | statement |       |      |                      |
