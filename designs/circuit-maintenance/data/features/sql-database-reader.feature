@capability:sql-database-reader
Feature: Sql database reader
  As caller
  I want Run one declared statement on a declared DATA_SOURCE and return its result, through our own providers: the host vault is read (sfx-vault-file), the estate database credential is opened (sfx-vault-secret-service) to resolve the DATA_SOURCE the request names (sfx-estate-database), its credential is opened, and the statement runs on its connection with the request input bound to @input and its declared command timeout (sql-server-client)
  So that Run one declared statement on a declared DATA_SOURCE and return its result, through our own providers: the host vault is read (sfx-vault-file), the estate database credential is opened (sfx-vault-secret-service) to resolve the DATA_SOURCE the request names (sfx-estate-database), its credential is opened, and the statement runs on its connection with the request input bound to @input and its declared command timeout (sql-server-client)

  sql-database-reader-result.v1 READ with the value of the result column; a data source or statement failure is the runtime's named refusal

  Background:
    Given the input sql-database-reader-request.v1
      | field        | type   | what it is | schema |
      | dataSource   | string |            |        |
      | statement    | string |            |        |
      | resultColumn | string |            |        |
      | input        | any    |            |        |
    When Run one declared statement on a declared DATA_SOURCE and return its result, through our own providers: the host vault is read (sfx-vault-file), the estate database credential is opened (sfx-vault-secret-service) to resolve the DATA_SOURCE the request names (sfx-estate-database), its credential is opened, and the statement runs on its connection with the request input bound to @input and its declared command timeout (sql-server-client)
    Then it ends at one of its outcomes in sql-database-reader-result.v1
      | outcome | classification | what it means | decided by |
      | READ    | success        |               |            |
    And it calls its providers
      | step             | provider                                 | kind     | takes | spec | what it is asked for |
      | vault            | sfx-vault-file-host                      | platform |       |      |                      |
      | credential       | sfx-estate-database-credential           | platform |       |      |                      |
      | open             | sfx-vault-secret-service-reference-carry | platform |       |      |                      |
      | data-source      | sfx-estate-database-resolve-data-source  | platform |       |      |                      |
      | open-data-source | sfx-vault-secret-service-reference-carry | platform |       |      |                      |
      | read             | sql-server-client-statement              | platform |       |      |                      |
