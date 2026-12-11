@capability:sda-embodiment-plan-port.v1
Feature: sda-embodiment-plan-port.v1
  As caller
  I want sda-embodiment-plan-port.v1
  So that sda-embodiment-plan-port.v1

  Background:
    Given the input sda-embodiment-plan-port.v1-request.v1
      | field | type | what it is | schema |
    When sda-embodiment-plan-port.v1
    Then it ends at one of its outcomes
      | outcome | classification | what it means | decided by |
