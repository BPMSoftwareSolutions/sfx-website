@capability:author-provider-configuration-change
Feature: Author and preflight one provider binding change
  As caller
  I want write a database-defined message to standard output
  So that the configured message is delivered through the sda-json-cli.v1 standard-output interface

  the caller observes the configured message

  Background:
    Given the input provider-binding-change-request.v1
      | field      | type   | what it is | schema |
      | providerId | string |            |        |
      | input      | object |            |        |
    When write a database-defined message to standard output
    Then it ends at one of its outcomes in provider-binding-change-result.v1
      | outcome | classification | what it means | decided by |
    And it calls its providers
      | step | provider             | kind      | takes | spec | what it is asked for |
      | 0    | fixture-166-provider | statement |       |      |                      |
