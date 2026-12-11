@capability:call-mcp-tool
Feature: Call mcp tool
  As caller
  I want The estate's binding for MCP servers over Streamable HTTP: call one tool of a server the registry connects. The connection (PROVIDER_CONNECTION, sidefx:registry-connections) names the endpoint and the exchange that reaches it, so every connected server is called by this one capability and a new server is a new connection row, not new code. analysis.plan_mcp_call plans the JSON-RPC tools/call with the caller's arguments on http-exchange-public, or on http-exchange with the credential reference the connection names (the secret stays in the host vault), after a read that echoes its context; the context also says whether the connection lists the tool and whether an admission (CAPABILITY_ADMISSION, sidefx:registry-admissions) admits it. analysis.read_mcp_call reads the server's answer from a JSON body or an event stream (analysis.fv_mcp_message, which passes over the server's notifications) and names the outcome
  So that The estate's binding for MCP servers over Streamable HTTP: call one tool of a server the registry connects. The connection (PROVIDER_CONNECTION, sidefx:registry-connections) names the endpoint and the exchange that reaches it, so every connected server is called by this one capability and a new server is a new connection row, not new code. analysis.plan_mcp_call plans the JSON-RPC tools/call with the caller's arguments on http-exchange-public, or on http-exchange with the credential reference the connection names (the secret stays in the host vault), after a read that echoes its context; the context also says whether the connection lists the tool and whether an admission (CAPABILITY_ADMISSION, sidefx:registry-admissions) admits it. analysis.read_mcp_call reads the server's answer from a JSON body or an event stream (analysis.fv_mcp_message, which passes over the server's notifications) and names the outcome

  mcp-tool-result.v1 ANSWERED with the tool's content and structured content, or TOOL_ERROR, RPC_ERROR, HTTP_ERROR, NO_ANSWER, NOT_REACHED, NOT_CONNECTED or FAILED; with the framing, the request, response and structured content digests, the exchange and when it was observed

  Background:
    Given the input mcp-tool-call-request.v1
      | field        | type   | what it is | schema |
      | connectionId | string |            |        |
      | tool         | string |            |        |
      | arguments    | object |            |        |
      | requestId    | string |            |        |
    When The estate's binding for MCP servers over Streamable HTTP: call one tool of a server the registry connects. The connection (PROVIDER_CONNECTION, sidefx:registry-connections) names the endpoint and the exchange that reaches it, so every connected server is called by this one capability and a new server is a new connection row, not new code. analysis.plan_mcp_call plans the JSON-RPC tools/call with the caller's arguments on http-exchange-public, or on http-exchange with the credential reference the connection names (the secret stays in the host vault), after a read that echoes its context; the context also says whether the connection lists the tool and whether an admission (CAPABILITY_ADMISSION, sidefx:registry-admissions) admits it. analysis.read_mcp_call reads the server's answer from a JSON body or an event stream (analysis.fv_mcp_message, which passes over the server's notifications) and names the outcome
    Then it ends at one of its outcomes in mcp-tool-result.v1
      | outcome       | classification | what it means | decided by |
      | ANSWERED      | success        |               |            |
      | TOOL_ERROR    | failure        |               |            |
      | RPC_ERROR     | failure        |               |            |
      | HTTP_ERROR    | failure        |               |            |
      | NO_ANSWER     | failure        |               |            |
      | NOT_REACHED   | failure        |               |            |
      | NOT_CONNECTED | failure        |               |            |
      | FAILED        | failure        |               |            |
    And it calls its providers
      | step         | provider                    | kind       | takes | spec                | what it is asked for |
      | plan-request | sql-database-reader         | capability |       | sql-database-reader |                      |
      | plan         | sql-database-reader         | capability |       | sql-database-reader |                      |
      | exchange     | ScenarioKernel.NodePlatform | platform   |       |                     |                      |
      | read-request | sql-database-reader         | capability |       | sql-database-reader |                      |
      | read         | sql-database-reader         | capability |       | sql-database-reader |                      |
