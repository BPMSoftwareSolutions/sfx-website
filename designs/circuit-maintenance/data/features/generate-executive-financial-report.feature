@capability:generate-executive-financial-report
Feature: Generate executive financial report
  As caller
  I want Generate a professional executive financial report for one ticker - analyze its financial position from fetched evidence, name the company, and have the governed model lane write the analyst commentary and a second governed pass review it against every writing rule, validate every calculation and the mechanical writing rules deterministically, and run as a trial of candidate rules (headline, executive summary, insights, strengths, risks, what to watch, bottom line, data caveats) from that analysis only, around computed tables (scorecard, valuation, reference DCF, scenario grid, liquidity and leverage, health checks, inputs and sources, reference deviations, evidence chain, model testimony); the report is retained as an owned markdown artifact
  So that Generate a professional executive financial report for one ticker - analyze its financial position from fetched evidence, name the company, and have the governed model lane write the analyst commentary and a second governed pass review it against every writing rule, validate every calculation and the mechanical writing rules deterministically, and run as a trial of candidate rules (headline, executive summary, insights, strengths, risks, what to watch, bottom line, data caveats) from that analysis only, around computed tables (scorecard, valuation, reference DCF, scenario grid, liquidity and leverage, health checks, inputs and sources, reference deviations, evidence chain, model testimony); the report is retained as an owned markdown artifact

  executive-financial-report.v1 GENERATED with the report address (artifact id, content digest), the report file authored through author-workspace-file into the request's workspace with its delivery receipt, and the model testimony; PARTIAL when the model gives no narrative; NOT_RETAINED when the report is not stored

  Background:
    Given the input executive-financial-report-request.v3
      | field            | type    | what it is | schema |
      | ticker           | string  |            |        |
      | scenarioCount    | integer |            |        |
      | ownerPrincipalId | string  |            |        |
      | workspaceId      | string  |            |        |
      | rulesDigest      | string  |            |        |
      | trial            | boolean |            |        |
    When Generate a professional executive financial report for one ticker - analyze its financial position from fetched evidence, name the company, and have the governed model lane write the analyst commentary and a second governed pass review it against every writing rule, validate every calculation and the mechanical writing rules deterministically, and run as a trial of candidate rules (headline, executive summary, insights, strengths, risks, what to watch, bottom line, data caveats) from that analysis only, around computed tables (scorecard, valuation, reference DCF, scenario grid, liquidity and leverage, health checks, inputs and sources, reference deviations, evidence chain, model testimony); the report is retained as an owned markdown artifact
    Then it ends at one of its outcomes in executive-financial-report.v1
      | outcome      | classification | what it means | decided by |
      | GENERATED    | success        |               |            |
      | PARTIAL      | failure        |               |            |
      | NOT_RETAINED | failure        |               |            |
    And it calls its providers
      | step                 | provider                            | kind       | takes | spec      | what it is asked for |
      | prepare              | sda-declared-read-graph-provider.v1 | statement  |       |           |                      |
      | analyze              | ScenarioKernel.NodePlatform         | platform   |       |           |                      |
      | identify             | sda-declared-read-graph-provider.v1 | statement  |       |           |                      |
      | scrape               | ScenarioKernel.NodePlatform         | platform   |       |           |                      |
      | compose              | sda-declared-read-graph-provider.v1 | statement  |       |           |                      |
      | compose-model        | ask-model                           | capability |       | ask-model |                      |
      | model                | ScenarioKernel.NodePlatform         | platform   |       |           |                      |
      | review               | sda-declared-read-graph-provider.v1 | statement  |       |           |                      |
      | review-compose-model | ask-model                           | capability |       | ask-model |                      |
      | review-model         | ScenarioKernel.NodePlatform         | platform   |       |           |                      |
      | render               | sda-declared-read-graph-provider.v1 | statement  |       |           |                      |
      | validate             | sda-declared-read-graph-provider.v1 | statement  |       |           |                      |
      | validate-rules       | sda-declared-read-graph-provider.v1 | statement  |       |           |                      |
      | finish               | sda-declared-read-graph-provider.v1 | statement  |       |           |                      |
      | retain               | ScenarioKernel.NodePlatform         | platform   |       |           |                      |
      | deliver-prepare      | sda-declared-read-graph-provider.v1 | statement  |       |           |                      |
      | deliver              | ScenarioKernel.NodePlatform         | platform   |       |           |                      |
      | return               | sda-declared-read-graph-provider.v1 | statement  |       |           |                      |
