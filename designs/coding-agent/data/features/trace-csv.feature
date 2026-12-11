@capability:trace-csv
Feature: A trace's receipts as CSV
  As a person reading a component's evidence
  I want its receipts as a CSV I can open in a spreadsheet
  So that I can sort and filter them, and no provider's text runs as a formula

  Write a component's receipts as a CSV trace, every formula made inert.

  Background:
    Given the input trace-csv-request.v1
      | field    | type  | what it is                                                                                                              | schema |
      | receipts | array | The receipts of a component's trace: each with its record, its times from the run's start and its candidate operations. |        |
    When Take the receipts of a component's trace and write them as CSV: a header, one row per receipt, every cell quoted, and any cell that begins like a formula made inert.
    Then it ends at one of its outcomes in trace-csv-result.v1
      | outcome | classification | what it means         | decided by                |
      | WRITTEN | success        | The trace is written. | csv.decision is "WRITTEN" |

  @scenario:receipts-in-a-trace
  Scenario: Receipts in a trace
    Given two receipts
    When the trace is written
    Then it is a header and a row for each, every cell quoted
    And it ends at WRITTEN

  @scenario:a-provider-s-text-that-looks-like-a-formula
  Scenario: A provider's text that looks like a formula
    Given a receipt whose address begins with =
    When the trace is written
    Then that cell begins with an apostrophe
    And it ends at WRITTEN
