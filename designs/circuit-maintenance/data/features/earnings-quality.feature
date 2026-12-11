@capability:earnings-quality
Feature: earnings-quality
  As caller
  I want earnings-quality
  So that NO_STATEMENTS / LOSS_MAKING / STRONG / ADEQUATE / WEAK

  NO_STATEMENTS / LOSS_MAKING / STRONG / ADEQUATE / WEAK

  Background:
    Given the input earnings-quality-request.v1
      | field        | type    | what it is | schema |
      | ticker       | string  |            |        |
      | strongAtPct  | integer |            |        |
      | weakBelowPct | integer |            |        |
    When earnings-quality
    Then it ends at one of its outcomes in earnings-quality-result.v1
      | outcome       | classification | what it means | decided by |
      | NO_STATEMENTS | failure        |               |            |
      | LOSS_MAKING   | success        |               |            |
      | STRONG        | success        |               |            |
      | ADEQUATE      | success        |               |            |
      | WEAK          | success        |               |            |
    And it calls its providers
      | step                    | provider                        | kind       | takes | spec                            | what it is asked for |
      | read-statements-request | read-yahoo-financial-statements | capability |       | read-yahoo-financial-statements |                      |
      | read-statements         | read-yahoo-financial-statements | capability |       | read-yahoo-financial-statements |                      |
