@capability:orchestrate-scoped-worker-flights
Feature: Orchestrate scoped worker flights
  As caller
  I want Route one event of a watcher profile to its assigned worker flights: the enabled assignments whose event type, source capability and scope (SUBTREE, EXACT, the root holding every path; a path-less event is not narrowed by scope) match the event bind their worker flights and record PENDING handoffs, once per profile, source run and event type, so the watcher hands each off asynchronously and keeps listening; kept in the sfx-identity identity schema by identity.orchestrate_scoped_worker_flights through sql-database-reader on the declared DATA_SOURCE sfx-identity-database
  So that Route one event of a watcher profile to its assigned worker flights: the enabled assignments whose event type, source capability and scope (SUBTREE, EXACT, the root holding every path; a path-less event is not narrowed by scope) match the event bind their worker flights and record PENDING handoffs, once per profile, source run and event type, so the watcher hands each off asynchronously and keeps listening; kept in the sfx-identity identity schema by identity.orchestrate_scoped_worker_flights through sql-database-reader on the declared DATA_SOURCE sfx-identity-database

  orchestrate-scoped-worker-flights-result.v1 ROUTED with the message and its handoffs (worker, flight recording, routing key, capability), NO_ROUTE when no assignment matches, NOT_FOUND without an enabled profile; a store failure is FAILED with the reader result

  Background:
    Given the input orchestrate-scoped-worker-flights-request.v1
      | field             | type   | what it is | schema |
      | principalId       | string |            |        |
      | watcherId         | string |            |        |
      | watcherProfileKey | string |            |        |
      | watcherProfileId  | string |            |        |
      | event             | object |            |        |
    When Route one event of a watcher profile to its assigned worker flights: the enabled assignments whose event type, source capability and scope (SUBTREE, EXACT, the root holding every path; a path-less event is not narrowed by scope) match the event bind their worker flights and record PENDING handoffs, once per profile, source run and event type, so the watcher hands each off asynchronously and keeps listening; kept in the sfx-identity identity schema by identity.orchestrate_scoped_worker_flights through sql-database-reader on the declared DATA_SOURCE sfx-identity-database
    Then it ends at one of its outcomes in orchestrate-scoped-worker-flights-result.v1
      | outcome   | classification | what it means | decided by |
      | ROUTED    | success        |               |            |
      | NO_ROUTE  | success        |               |            |
      | NOT_FOUND | failure        |               |            |
      | FAILED    | failure        |               |            |
    And it calls its providers
      | step    | provider                            | kind       | takes | spec                | what it is asked for |
      | prepare | sql-database-reader                 | capability |       | sql-database-reader |                      |
      | store   | sql-database-reader                 | platform   |       |                     |                      |
      | return  | sda-declared-read-graph-provider.v1 | statement  |       |                     |                      |
