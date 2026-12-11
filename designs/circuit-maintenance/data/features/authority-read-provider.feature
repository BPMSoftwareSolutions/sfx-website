@capability:authority-read-provider
Feature: authority-read-provider greeting
  As caller
  I want authority-read-provider greeting
  So that the declared outcome is returned

  the declared outcome is returned

  Background:
    Given the input authority-read-provider-request.v1
      | field | type | what it is | schema |
    When authority-read-provider greeting
    Then it ends at one of its outcomes in authority-read-provider-greeting.v1
      | outcome | classification | what it means | decided by |
    And it calls its providers
      | step                         | provider | kind      | takes | spec | what it is asked for |
      | authority-read-provider-port |          | statement |       |      |                      |
