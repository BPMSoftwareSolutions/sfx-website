@capability:authoring-sla-assess-fulfillment-v1
Feature: Assess remaining fulfillment work
  As caller
  I want Use System One to compare the original promise with retained criterion and delivery evidence. Return assessment only; deterministic owners retain completion authority. Invoking this capability records a flight through start-workflow-run; it does not execute its stages or fulfill the original request.
  So that Use System One to compare the original promise with retained criterion and delivery evidence. Return assessment only; deterministic owners retain completion authority. Invoking this capability records a flight through start-workflow-run; it does not execute its stages or fulfill the original request.

  workflow-run.v1 with recorded plan identity/revision/digest, or the named failure.

  Background:
    Given the input authoring-sla-assess-fulfillment-v1-request.v1
      | field       | type   | what it is | schema |
      | principalId | string |            |        |
      | runKey      | string |            |        |
      | parameters  | object |            |        |
    When Use System One to compare the original promise with retained criterion and delivery evidence. Return assessment only; deterministic owners retain completion authority. Invoking this capability records a flight through start-workflow-run; it does not execute its stages or fulfill the original request.
    Then it ends at one of its outcomes in workflow-run.v1
      | outcome   | classification | what it means | decided by |
      | RECORDED  | success        |               |            |
      | NOT_FOUND | failure        |               |            |
    And it calls its providers
      | step               | provider                                 | kind      | takes | spec | what it is asked for |
      | start-vault        | sfx-vault-file-host                      | platform  |       |      |                      |
      | start-credential   | sfx-estate-database-credential           | platform  |       |      |                      |
      | start-open         | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | start-compose      | sfx-estate-database-run-statement        | statement |       |      |                      |
      | start              | ScenarioKernel.NodePlatform              | platform  |       |      |                      |
      | outcome-vault      | sfx-vault-file-host                      | platform  |       |      |                      |
      | outcome-credential | sfx-estate-database-credential           | platform  |       |      |                      |
      | outcome-open       | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | outcome            | sfx-estate-database-run-statement        | statement |       |      |                      |
