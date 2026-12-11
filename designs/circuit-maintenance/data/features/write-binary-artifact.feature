@capability:write-binary-artifact
Feature: Write and verify the successor parent-produced complete WAV request
  As governed artifact producer
  I want write and verify one exact parent carrier
  So that write and independently read back exact bytes

  byte-identical bounded artifact evidence

  Background:
    Given the input binary-artifact-write-request.v1
      | field      | type   | what it is | schema |
      | contractId | const  |            |        |
      | payload    | object |            |        |
    When write and verify one exact parent carrier
    Then it ends at one of its outcomes in binary-artifact-write-outcome.v2
      | outcome   | classification | what it means | decided by |
      | SUCCEEDED |                |               |            |
      | HELD      |                |               |            |
