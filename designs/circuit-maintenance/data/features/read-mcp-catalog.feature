@capability:read-mcp-catalog
Feature: Read mcp catalog
  As caller
  I want Read the MCP catalog - every capability declared as MCP tooling, with its capability identity and its relevant inquiry examples - by invoking the existing read_mcp_catalog stored procedure without rewriting its SQL logic
  So that Read the MCP catalog - every capability declared as MCP tooling, with its capability identity and its relevant inquiry examples - by invoking the existing read_mcp_catalog stored procedure without rewriting its SQL logic

  The MCP tooling capabilities with their ids and relevant inquiries as returned by the procedure, under the declared result contract, or a named refusal

  Background:
    Given the input read-mcp-catalog-request.v1
      | field | type | what it is | schema |
    When Read the MCP catalog - every capability declared as MCP tooling, with its capability identity and its relevant inquiry examples - by invoking the existing read_mcp_catalog stored procedure without rewriting its SQL logic
    Then it ends at one of its outcomes in read-mcp-catalog-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step       | provider                                 | kind      | takes | spec | what it is asked for |
      | vault      | sfx-vault-file-host                      | platform  |       |      |                      |
      | credential | sfx-estate-database-credential           | platform  |       |      |                      |
      | open       | sfx-vault-secret-service-reference-carry | platform  |       |      |                      |
      | read       | sfx-estate-database-run-statement        | statement |       |      |                      |
