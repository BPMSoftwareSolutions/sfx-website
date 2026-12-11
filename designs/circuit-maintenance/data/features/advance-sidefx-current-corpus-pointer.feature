@capability:advance-sidefx-current-corpus-pointer
Feature: Advance the pointer only when expected state matches exactly
  As role
  I want advance the current SideFX semantic corpus pointer strictly
  So that the promised outcome

  the observable result

  Background:
    Given the input sidefx-current-pointer-advancement-record.v1
      | field                              | type   | what it is | schema |
      | contractId                         | const  |            |        |
      | scope                              | object |            |        |
      | expectedCurrentState               | object |            |        |
      | proposedNextState                  | object |            |        |
      | advancementDisposition             | enum   |            |        |
      | findingCodes                       | array  |            |        |
      | observedWinnerState                | object |            |        |
      | generationIdentityMintedByProvider | const  |            |        |
      | authorityClaims                    | object |            |        |
      | credentialMaterialPresent          | const  |            |        |
      | conflictObservation                | object |            |        |
      | openRefusal                        | object |            |        |
    When advance the current SideFX semantic corpus pointer strictly
    Then it ends at one of its outcomes in sidefx-current-pointer-advancement-record.v1
      | outcome | classification | what it means | decided by |
