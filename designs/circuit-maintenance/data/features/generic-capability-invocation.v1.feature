@capability:generic-capability-invocation.v1
Feature: generic-capability-invocation.v1
  As a capability author
  I want invoke another declared capability from a cell or a for-each body, the target named at capabilityIdPath
  So that the resolver runs the target as a nested execution under the invoking cell and binds its outcome at resultPath; the same body in the C#, Node and Python registries, ADR-0019 section 7 (SDA a978472); scheduler profile generic-capability-invocation-provider.v1

  the resolver runs the target as a nested execution under the invoking cell and binds its outcome at resultPath; the same body in the C#, Node and Python registries, ADR-0019 section 7 (SDA a978472); scheduler profile generic-capability-invocation-provider.v1

  Background:
    Given the input generic-capability-invocation.v1-request.v1
      | field | type | what it is | schema |
    When invoke another declared capability from a cell or a for-each body, the target named at capabilityIdPath
    Then it ends at one of its outcomes
      | outcome | classification | what it means | decided by |
