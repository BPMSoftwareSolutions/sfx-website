@capability:list-providers
Feature: List the declared providers
  As caller
  I want write a database-defined message to standard output
  So that the configured message is delivered through the sda-json-cli.v1 standard-output interface

  the caller observes the configured message

  Background:
    Given the input provider-catalogue-request.v1
      | field | type | what it is | schema |
    When write a database-defined message to standard output
    Then it ends at one of its outcomes in provider-catalogue-result.v1
      | outcome | classification | what it means | decided by |
    And it calls its providers
      | step | provider             | kind      | takes | spec | what it is asked for |
      | 0    | fixture-166-provider | statement |       |      |                      |
