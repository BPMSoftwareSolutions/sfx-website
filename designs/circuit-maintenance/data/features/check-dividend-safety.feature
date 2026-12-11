@capability:check-dividend-safety @status:proposed-for-review
Feature: Dividend safety check
  As a retail investor
  I want to know whether a company's dividend is safe
  So that I can tell a dependable payout from one that may be cut

  Read one company's latest annual statements, work out its payout ratio and free cash flow cover, give the dividend a verdict, and explain it from those ratios alone.

  Background:
    Given the input check-dividend-safety-request.v1
      | field  | type   | what it is                                                            | schema |
      | ticker | string | The stock symbol as its exchange lists it.                            |        |
      | peers  | array  | Up to ten peer tickers, checked when the verdict is watch or at risk. |        |
    When the dividend safety check runs
    Then it ends at one of its outcomes in check-dividend-safety-result.v1
      | outcome            | classification | what it means                                                                                            | decided by |
      | NO_STATEMENTS      | failure        | No statements could be found for the ticker                                                              |            |
      | STATEMENTS_PARTIAL | failure        | Only some of the statements could be read                                                                |            |
      | NOT_GROUNDED       | failure        | The explanation cites a figure that isn't one of the ratios                                              |            |
      | ZERO_PAYOUT        | success        | The company paid no dividend in the period                                                               |            |
      | PARTIAL            | failure        | A figure a ratio needs is missing, so the verdict can't be given                                         |            |
      | AT_RISK            | success        | The payout ratio is above 90%, or free cash flow covers the dividend less than once                      |            |
      | WATCH              | success        | The payout ratio is between 60% and 90%, or free cash flow covers the dividend between 1.0 and 1.5 times |            |
      | SAFE               | success        | The payout ratio is below 60% and free cash flow covers the dividend more than 1.5 times                 |            |
    And it calls its providers
      | step             | provider                        | kind       | takes  | spec                            | what it is asked for                                                                    |
      | fetch-statements | read-yahoo-financial-statements | capability | ticker | read-yahoo-financial-statements | read the income statement, the balance sheet and the cash flow statement for the ticker |
      | explain-verdict  | ask-model                       | model      |        | ask-model                       | explain the verdict in two or three plain sentences, citing the ratios it rests on      |
      | grounding-check  | ask-system-one                  | model      |        | ask-system-one                  | check that every figure in the explanation is one of the ratios it was given            |

  @scenario:a-well-covered-dividend-is-safe @status:proposed-for-review
  Scenario: A well covered dividend is safe
    Given the ticker "MSFT"
    And its latest annual statements give a payout ratio below 60%
    And free cash flow covers the dividend more than 1.5 times
    When the dividend safety check runs
    Then the verdict is SAFE
    And the result shows the payout ratio, free cash flow and its cover, with an explanation that cites them

  @scenario:a-thinly-covered-dividend-is-worth-watching @status:proposed-for-review
  Scenario: A thinly covered dividend is worth watching
    Given the ticker "MCD"
    And its payout ratio is under 60%
    And free cash flow covers the dividend between 1.0 and 1.5 times
    When the dividend safety check runs
    Then the verdict is WATCH

  @scenario:either-ratio-past-its-limit-puts-the-dividend-at-risk @status:proposed-for-review
  Scenario: Either ratio past its limit puts the dividend at risk
    Given a payout ratio above 90%, or free cash flow cover below 1.0 times
    When the dividend safety check runs
    Then the verdict is AT_RISK, the worse verdict winning

  @scenario:a-company-that-paid-no-dividend @status:proposed-for-review
  Scenario: A company that paid no dividend
    Given dividends paid of zero in the latest annual statements
    When the dividend safety check runs
    Then the outcome is ZERO_PAYOUT

  @scenario:a-figure-a-ratio-needs-is-missing @status:proposed-for-review
  Scenario: A figure a ratio needs is missing
    Given statements without net income
    When the dividend safety check runs
    Then the outcome is PARTIAL
    And the payout ratio is left empty

  @scenario:no-statements-for-the-ticker @status:proposed-for-review
  Scenario: No statements for the ticker
    Given a ticker the statements reader finds nothing for
    When the dividend safety check runs
    Then the outcome is NO_STATEMENTS

  @scenario:the-explanation-cites-only-the-ratios @status:proposed-for-review
  Scenario: The explanation cites only the ratios
    Given an explanation that cites a figure it wasn't given
    When System One checks every figure against the ratios
    Then the outcome is NOT_GROUNDED

  @scenario:the-peers-are-checked-when-the-dividend-isn-t-safe @status:proposed-for-review
  Scenario: The peers are checked when the dividend isn't safe
    Given the ticker "MCD" and the peers "YUM", "QSR" and "WEN"
    When the verdict is WATCH or AT_RISK
    Then each peer is checked with the same dividend safety check, ten at most
    And the result gives each peer's verdict

  @slo:verdict
  Scenario: its verdict service level is met
    Given the service level:
      | SLI                                                  | SLO target | baseline | measures |
      | p95 time of the run, from the request to its outcome | under 30 s | proposed | run      |

  @slo:statements-read
  Scenario: its statements-read service level is met
    Given the service level:
      | SLI                                                          | SLO target | baseline | measures              |
      | p95 time of the statements read, from the call to its answer | under 8 s  | proposed | step:fetch-statements |
