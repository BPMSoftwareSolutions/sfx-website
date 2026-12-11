@capability:accept-worker-handoff
Feature: Accept worker handoff
  As caller
  I want Record the receipt of one worker flight handoff: ACCEPTED with the run the watcher admitted for the worker (or FAILED with the admission refusal), the accepted run attached to the worker flight recording through evidence.attach_run_to_recording once it is registered; ACCEPTED means admitted, not finished; kept in the sfx-identity identity schema by identity.accept_worker_handoff through sql-database-reader on the declared DATA_SOURCE sfx-identity-database
  So that Record the receipt of one worker flight handoff: ACCEPTED with the run the watcher admitted for the worker (or FAILED with the admission refusal), the accepted run attached to the worker flight recording through evidence.attach_run_to_recording once it is registered; ACCEPTED means admitted, not finished; kept in the sfx-identity identity schema by identity.accept_worker_handoff through sql-database-reader on the declared DATA_SOURCE sfx-identity-database

  accept-worker-handoff-result.v1 RECORDED with the handoff status, run and whether the run is attached; NOT_FOUND for an unknown handoff; CONFLICT when it already holds another receipt; a store failure is FAILED with the reader result

  Background:
    Given the input accept-worker-handoff-request.v1
      | field       | type   | what it is | schema |
      | principalId | string |            |        |
      | handoffId   | string |            |        |
      | runId       | string |            |        |
      | status      | enum   |            |        |
      | detail      | any    |            |        |
    When Record the receipt of one worker flight handoff: ACCEPTED with the run the watcher admitted for the worker (or FAILED with the admission refusal), the accepted run attached to the worker flight recording through evidence.attach_run_to_recording once it is registered; ACCEPTED means admitted, not finished; kept in the sfx-identity identity schema by identity.accept_worker_handoff through sql-database-reader on the declared DATA_SOURCE sfx-identity-database
    Then it ends at one of its outcomes in accept-worker-handoff-result.v1
      | outcome   | classification | what it means | decided by |
      | RECORDED  | success        |               |            |
      | NOT_FOUND | failure        |               |            |
      | CONFLICT  | failure        |               |            |
      | FAILED    | failure        |               |            |
    And it calls its providers
      | step    | provider                            | kind       | takes | spec                | what it is asked for |
      | prepare | sql-database-reader                 | capability |       | sql-database-reader |                      |
      | store   | sql-database-reader                 | capability |       | sql-database-reader |                      |
      | return  | sda-declared-read-graph-provider.v1 | statement  |       |                     |                      |
