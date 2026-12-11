@capability:generate-executive-financial-report-v9
Feature: generate-executive-financial-report-v9
  As a caller
  I want the executive financial report flow of run 321bffd5: handle the request, select the tooling, construct the tooling input, act, retain, remember and record, each step bound to its provider capability
  So that the executive financial report flow of run 321bffd5, each step bound to its provider capability

  the outcome of the record step, apply-declared-change, as it answered it.

  Background:
    Given the input generate-executive-financial-report-v9-request.v1
      | field | type | what it is | schema |
    When the executive financial report flow of run 321bffd5: handle the request, select the tooling, construct the tooling input, act, retain, remember and record, each step bound to its provider capability
    Then it ends at one of its outcomes
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step        | provider                    | kind     | takes | spec | what it is asked for |
      | operation.1 | ScenarioKernel.NodePlatform | platform |       |      |                      |
      | operation.2 | ScenarioKernel.NodePlatform | platform |       |      |                      |
      | operation.3 | ScenarioKernel.NodePlatform | platform |       |      |                      |
      | operation.4 | ScenarioKernel.NodePlatform | platform |       |      |                      |
      | operation.5 | ScenarioKernel.NodePlatform | platform |       |      |                      |
      | operation.6 | ScenarioKernel.NodePlatform | platform |       |      |                      |
      | operation.7 | ScenarioKernel.NodePlatform | platform |       |      |                      |
