@capability:assess-earnings-quality
Feature: Earnings quality
  As an analyst
  I want to know how much of a company's profit arrives as cash
  So that I can tell earnings I can trust from earnings on paper

  Tell how much of a company's profit arrives as cash: strong, adequate or weak earnings quality, or a loss.

  Background:
    Given the input assess-earnings-quality-request.v1
      | field        | type    | what it is                                                              | schema |
      | ticker       | string  | The stock symbol as its exchange lists it.                              |        |
      | strongAtPct  | integer | The conversion at or above which earnings are strong, in whole percent. |        |
      | weakBelowPct | integer | The conversion below which earnings are weak, in whole percent.         |        |
    When Read one company's latest annual statements, work out its cash conversion and free cash flow, and grade its earnings quality against two thresholds.
    Then it ends at one of its outcomes in assess-earnings-quality-result.v1
      | outcome            | classification | what it means                                                           | decided by                                |
      | NO_STATEMENTS      | failure        | The statements reader finds nothing for the ticker.                     | read-statements.status is "NO_STATEMENTS" |
      | STATEMENTS_PARTIAL | failure        | The statements came back without a figure the grade needs.              | read-statements.status is "PARTIAL"       |
      | LOSS_MAKING        | success        | Net income is zero or less.                                             | grade-earnings.quality is "LOSS_MAKING"   |
      | STRONG             | success        | The conversion is at or above the strong threshold.                     | grade-earnings.quality is "STRONG"        |
      | ADEQUATE           | success        | The conversion is at or above the weak threshold, under the strong one. | grade-earnings.quality is "ADEQUATE"      |
      | WEAK               | success        | The conversion is under the weak threshold.                             | grade-earnings.quality is "WEAK"          |
    And it calls its providers
      | step            | provider                        | kind       | takes  | spec                            | what it is asked for                               |
      | read-statements | read-yahoo-financial-statements | capability | ticker | read-yahoo-financial-statements | Reads the latest annual statements for the ticker. |

  @scenario:cash-at-or-above-profit-is-strong
  Scenario: Cash at or above profit is strong
    Given the ticker "MCD"
    And its operating cash flow is at least its net income
    When its earnings quality is graded
    Then it is STRONG, with the conversion in percent
    And it ends at STRONG

    Examples: the fixtures that prove it
      | fixture    |
      | McDonald's |
      | Microsoft  |

  @scenario:most-of-the-profit-as-cash-is-adequate
  Scenario: Most of the profit as cash is adequate
    Given a conversion of at least 80% but under 100%
    When its earnings quality is graded
    Then it is ADEQUATE
    And it ends at ADEQUATE

    Examples: the fixtures that prove it
      | fixture                   |
      | McDonald's, strong at 1.2 |
      | Sample Retail             |

  @scenario:less-of-it-is-weak
  Scenario: Less of it is weak
    Given a conversion under 80%
    When its earnings quality is graded
    Then it is WEAK
    And it ends at WEAK

    Examples: the fixtures that prove it
      | fixture        |
      | Sample Widgets |

  @scenario:a-loss-is-graded-as-a-loss
  Scenario: A loss is graded as a loss
    Given a net income of zero or less
    When its earnings quality is graded
    Then it is LOSS_MAKING, with its free cash flow and no conversion
    And it ends at LOSS_MAKING

    Examples: the fixtures that prove it
      | fixture     |
      | Sample Labs |

  @scenario:no-statements-for-the-ticker
  Scenario: No statements for the ticker
    Given a ticker the statements reader finds nothing for
    When its earnings quality is graded
    Then the outcome is NO_STATEMENTS
    And it ends at NO_STATEMENTS

    Examples: the fixtures that prove it
      | fixture       |
      | No statements |

  @scenario:statements-that-came-back-partial
  Scenario: Statements that came back partial
    Given statements missing the net income
    When its earnings quality is graded
    Then the outcome is STATEMENTS_PARTIAL
    And it ends at STATEMENTS_PARTIAL

    Examples: the fixtures that prove it
      | fixture            |
      | Partial statements |
