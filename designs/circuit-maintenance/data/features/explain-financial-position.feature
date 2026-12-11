@capability:explain-financial-position @status:proposed-for-review
Feature: A company's financial position is explained in plain words, every figure grounded in its analysis
  As an analyst reading a company for the first time
  I want its financial position explained in plain words, from the estate's own analysis
  So that I can trust every figure, because each one is checked against that analysis

  It analyzes the company's financial position with the estate's own analysis, asks a model to explain it in plain words, and has System One judge whether every figure in the explanation is taken from the analysis.

  Background:
    Given the input explain-financial-position-request.v1
      | field   | type   | what it is                            | schema                      |
      | ticker  | string | The company, as its exchange lists it |                             |
      | horizon | enum   | A quarter or a year                   | {"enum":["quarter","year"]} |
    When the position is analyzed, explained by a model and judged grounded by System One
    Then it ends at one of its outcomes in explain-financial-position-result.v1
      | outcome      | classification | what it means                                              | decided by |
      | NO_EVIDENCE  | failure        | The analysis finds no evidence for the company             |            |
      | EXPLAINED    | success        | Every figure in the explanation is taken from the analysis |            |
      | NOT_GROUNDED | failure        | The explanation cites a figure the analysis doesn't hold   |            |
    And it calls its providers
      | step             | provider                   | kind       | takes                                      | spec                       | what it is asked for                                               |
      | prepare          | sql-database-reader        | capability | dataSource, statement, resultColumn, input | sql-database-reader        | the ticker as the estate database reads it                         |
      | analyze          | analyze-financial-position | capability | ticker                                     | analyze-financial-position | the company's financial position, scored and valued                |
      | explain-position | ask-model                  | model      | modelRole, modelRequest                    | ask-model                  | an explanation of the analysis in plain words                      |
      | grounding-check  | ask-system-one             | model      | state, questions                           | ask-system-one             | whether every figure in the explanation is taken from the analysis |

  @scenario:explained @status:proposed-for-review
  Scenario: A grounded explanation
    Given McDonald's analysis, scored and valued
    When a model explains it and System One judges every figure taken from the analysis
    Then it ends EXPLAINED

  @scenario:not-grounded @status:proposed-for-review
  Scenario: An explanation with a figure the analysis doesn't hold
    Given McDonald's analysis, scored and valued
    When System One judges a figure of the explanation not taken from the analysis
    Then it ends NOT_GROUNDED

  @scenario:no-evidence @status:proposed-for-review
  Scenario: A company the analysis finds no evidence for
    Given a ticker the analysis finds no evidence for
    When the position is analyzed
    Then it ends NO_EVIDENCE

  @slo:explained
  Scenario: its explained service level is met
    Given the service level:
      | SLI                                                  | SLO target | baseline | measures |
      | p95 time of the run, from the request to its outcome | under 20 s | proposed | run      |

  @slo:analysis
  Scenario: its analysis service level is met
    Given the service level:
      | SLI                                                        | SLO target | baseline | measures     |
      | p95 time of the analysis call, from the call to its answer | under 8 s  | proposed | step:analyze |
