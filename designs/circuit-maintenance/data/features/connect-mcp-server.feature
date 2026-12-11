@capability:connect-mcp-server
Feature: Connect mcp server
  As caller
  I want The Connect stage of the provider capability registry for MCP servers over Streamable HTTP: resolve a governed connection to a discovered surface (DISCOVERED_SURFACE, sidefx:registry-surfaces) through the estate's own exchanges. analysis.plan_mcp_connection asks the surface's endpoint to initialize and to list its tools, each a JSON-RPC request on http-exchange-public, or on http-exchange when the caller names a credential reference and its header (the reference only; the secret stays in the host vault), each after a read that echoes its context; analysis.compose_mcp_connection reads both answers from a JSON body or an event stream (analysis.fv_mcp_message) and composes one PROVIDER_CONNECTION (sidefx:registry-connections, keyed by the surface): the binding (mcp-remote) and the mechanism that calls it (call-mcp-tool), the endpoint, transport, exchange and credential reference, the server (name, title, version, protocol version, capabilities, instructions) and every tool it lists with its description, whether it is annotated read-only, its annotations, its input schema and that schema's digest, and the evidence of both requests; it is declared through model-declare-semantic-object, and analysis.summarize_semantic_declarations reads what the declaration did. A surface that does not resolve is NOT_FOUND, and a server that lists no tools UNANSWERED, with what each request observed
  So that The Connect stage of the provider capability registry for MCP servers over Streamable HTTP: resolve a governed connection to a discovered surface (DISCOVERED_SURFACE, sidefx:registry-surfaces) through the estate's own exchanges. analysis.plan_mcp_connection asks the surface's endpoint to initialize and to list its tools, each a JSON-RPC request on http-exchange-public, or on http-exchange when the caller names a credential reference and its header (the reference only; the secret stays in the host vault), each after a read that echoes its context; analysis.compose_mcp_connection reads both answers from a JSON body or an event stream (analysis.fv_mcp_message) and composes one PROVIDER_CONNECTION (sidefx:registry-connections, keyed by the surface): the binding (mcp-remote) and the mechanism that calls it (call-mcp-tool), the endpoint, transport, exchange and credential reference, the server (name, title, version, protocol version, capabilities, instructions) and every tool it lists with its description, whether it is annotated read-only, its annotations, its input schema and that schema's digest, and the evidence of both requests; it is declared through model-declare-semantic-object, and analysis.summarize_semantic_declarations reads what the declaration did. A surface that does not resolve is NOT_FOUND, and a server that lists no tools UNANSWERED, with what each request observed

  mcp-connection.v1 DECLARED with the connection's definition digest and its summary (server, version, protocol version, tools, how many are read-only, framing), or NOT_FOUND, UNANSWERED or FAILED

  Background:
    Given the input mcp-connection-request.v1
      | field               | type   | what it is |
      | surfaceId           | string |            |
      | credentialReference | string |            |
      | credentialHeader    | string |            |
      | credentialPrefix    | string |            |
    When The Connect stage of the provider capability registry for MCP servers over Streamable HTTP: resolve a governed connection to a discovered surface (DISCOVERED_SURFACE, sidefx:registry-surfaces) through the estate's own exchanges. analysis.plan_mcp_connection asks the surface's endpoint to initialize and to list its tools, each a JSON-RPC request on http-exchange-public, or on http-exchange when the caller names a credential reference and its header (the reference only; the secret stays in the host vault), each after a read that echoes its context; analysis.compose_mcp_connection reads both answers from a JSON body or an event stream (analysis.fv_mcp_message) and composes one PROVIDER_CONNECTION (sidefx:registry-connections, keyed by the surface): the binding (mcp-remote) and the mechanism that calls it (call-mcp-tool), the endpoint, transport, exchange and credential reference, the server (name, title, version, protocol version, capabilities, instructions) and every tool it lists with its description, whether it is annotated read-only, its annotations, its input schema and that schema's digest, and the evidence of both requests; it is declared through model-declare-semantic-object, and analysis.summarize_semantic_declarations reads what the declaration did. A surface that does not resolve is NOT_FOUND, and a server that lists no tools UNANSWERED, with what each request observed
    Then it ends at one of its outcomes in mcp-connection.v1
      | outcome    | classification | what it means | decided by |
      | DECLARED   | success        |               |            |
      | NOT_FOUND  | failure        |               |            |
      | UNANSWERED | failure        |               |            |
      | FAILED     | failure        |               |            |
    And it calls its providers
      | step              | provider                    | kind       | takes | spec                | what it is asked for |
      | plan-request      | sql-database-reader         | capability |       | sql-database-reader |                      |
      | plan              | sql-database-reader         | capability |       | sql-database-reader |                      |
      | exchange          | ScenarioKernel.NodePlatform | platform   |       |                     |                      |
      | compose-request   | sql-database-reader         | capability |       | sql-database-reader |                      |
      | compose           | sql-database-reader         | capability |       | sql-database-reader |                      |
      | declare           | ScenarioKernel.NodePlatform | platform   |       |                     |                      |
      | summarize-request | sql-database-reader         | capability |       | sql-database-reader |                      |
      | summarize         | sql-database-reader         | capability |       | sql-database-reader |                      |
