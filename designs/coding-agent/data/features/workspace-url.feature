@capability:workspace-url
Feature: A workspace read's address
  As a client that reads circuits from the workspace
  I want every route addressed the same way
  So that an ID is always one path segment, and a missing one is refused before anything is read

  Address a workspace read: each ID in its place, the rest as the query.

  Background:
    Given the input workspace-url-request.v1
      | field    | type   | what it is                                                                                      | schema |
      | template | string | The route, each ID's place named in braces.                                                     |        |
      | input    | object | The query, as a record of its names and values: each ID the route names, and what is forwarded. |        |
    When Take a route whose IDs are named in braces and a query, put each ID in its place as one path segment, forward what is left as the query, and refuse a route whose ID is missing or empty.
    Then it ends at one of its outcomes in workspace-url-result.v1
      | outcome    | classification | what it means                              | decided by                   |
      | BUILT      | success        | Every ID the route names is in its place.  | url.decision is "BUILT"      |
      | MISSING_ID | failure        | An ID the route names is missing or empty. | url.decision is "MISSING_ID" |

  @scenario:a-route-with-its-id
  Scenario: A route with its ID
    Given the route /workspace/circuits/{capabilityId}/scenario and a query naming the capability and its namespace
    When it is addressed
    Then the capability is in its place and the namespace is the query
    And it ends at BUILT

    Examples: the fixtures that prove it
      | fixture                                                     |
      | A circuit's detail read, as circuit-runtime.js addresses it |
      | An ID with a slash and a space, kept one segment            |
      | A route with no ID, its query forwarded                     |

  @scenario:a-route-whose-id-is-missing
  Scenario: A route whose ID is missing
    Given the same route and a query with no capabilityId
    When it is addressed
    Then it is refused, naming capabilityId
    And it ends at MISSING_ID

    Examples: the fixtures that prove it
      | fixture                         |
      | A query with no capabilityId    |
      | An empty capabilityId           |
      | A route that names one ID twice |
