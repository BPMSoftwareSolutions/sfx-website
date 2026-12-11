@capability:apply-declared-change
Feature: Apply declared change
  As caller
  I want Execute one admitted declared change against the selected estate through the governed writer and return the mutation receipt: model.apply_declared_change runs the change as the declared-change authority sda-kernel-boot-data-access.v1 declares it (admission, admission read, verification recipe, installer in a serializable transaction, guard suspensions and grants) on the estate DATA_SOURCE through the execute operation of the DEPENDENCY sql-server-client, and analysis.fv_declared_change_receipt composes the receipt from every result set
  So that Execute one admitted declared change against the selected estate through the governed writer and return the mutation receipt: model.apply_declared_change runs the change as the declared-change authority sda-kernel-boot-data-access.v1 declares it (admission, admission read, verification recipe, installer in a serializable transaction, guard suspensions and grants) on the estate DATA_SOURCE through the execute operation of the DEPENDENCY sql-server-client, and analysis.fv_declared_change_receipt composes the receipt from every result set

  declared-change-receipt.v1 COMMITTED with the admission row, the installer result sets and the digests; a refused change is the named refusal

  Background:
    Given the input declared-change.v1
      | field      | type   | what it is | schema |
      | contractId | const  |            |        |
      | changeKind | string |            |        |
      | payload    | object |            |        |
    When model.apply_declared_change runs the change on the estate DATA_SOURCE through the execute operation of the DEPENDENCY sql-server-client
    Then it ends at one of its outcomes in declared-change-receipt.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step              | provider                            | kind      | takes | spec | what it is asked for |
      | data-source       | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | credential        | sfx-vault-file-reference            | platform  |       |      |                      |
      | credential-assign | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | execute           | sql-server-client-execute           | platform  |       |      |                      |

  @scenario:apply-declared-change
  Scenario: Apply declared change
    Given a declared-change.v1 envelope naming an admitted change kind and its payload
    When model.apply_declared_change runs the change on the estate DATA_SOURCE through the execute operation of the DEPENDENCY sql-server-client
    Then the declared-change receipt returns with every installer result set, or the named refusal
