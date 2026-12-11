@capability:open-api-run-stream
Feature: Open api run stream
  As caller
  I want Open the live event stream of a run through the declared API: the run store confirms the run belongs to the caller and reads the caller session, and the answer instructs the hosting facade to stream the run's events as server-sent events from the given cursor until it ends, or until the session expires or a recheck through check-api-session, at the given interval, cannot confirm it. A run the caller does not own reads NOT_FOUND.
  So that Open the live event stream of a run through the declared API: the run store confirms the run belongs to the caller and reads the caller session, and the answer instructs the hosting facade to stream the run's events as server-sent events from the given cursor until it ends, or until the session expires or a recheck through check-api-session, at the given interval, cannot confirm it. A run the caller does not own reads NOT_FOUND.

  a host directive (application/vnd.sfx.host-directive+json) stream-run with the run id, cursor and stored state, or NOT_FOUND

  Background:
    Given the input open-api-run-stream-request.v1
      | field | type | what it is | schema |
    When Open the live event stream of a run through the declared API: the run store confirms the run belongs to the caller and reads the caller session, and the answer instructs the hosting facade to stream the run's events as server-sent events from the given cursor until it ends, or until the session expires or a recheck through check-api-session, at the given interval, cannot confirm it. A run the caller does not own reads NOT_FOUND.
    Then it ends at one of its outcomes in open-api-run-stream-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step         | provider                      | kind       | takes | spec                | what it is asked for |
      | read-prepare | sql-database-reader           | capability |       | sql-database-reader |                      |
      | read         | generic-capability-invocation | capability |       |                     |                      |
