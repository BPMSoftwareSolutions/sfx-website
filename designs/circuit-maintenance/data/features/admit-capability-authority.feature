@capability:admit-capability-authority
Feature: Admit Capability Authority
  As capability lifecycle operator
  I want admit exact proof-complete capability authority
  So that only an exactly reviewed, proof-complete and target-neutral candidate becomes eligible for sealing

  receive immutable admitted authority or attributable hold findings

  Background:
    Given the input admit-capability-authority-request.v1
      | field | type | what it is | schema |
    When admit exact proof-complete capability authority
    Then it ends at one of its outcomes
      | outcome                       | classification | what it means | decided by |
      | CAPABILITY_AUTHORITY_ADMITTED | success        |               |            |
      | CAPABILITY_AUTHORITY_HELD     | failure        |               |            |
