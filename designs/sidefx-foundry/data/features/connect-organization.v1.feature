@capability:connect-organization.v1
Feature: Connect an organization and account for every repository it lists
  As an engineer
  I want to connect my organization's source repositories through the vault and see every one of them accounted for
  So that any repository the organization lists can become a source of capabilities, and I know where each one stands before anything changes.

  The foundry reads every repository an organization lists through a read-only token kept in the security vault. The agent and every model see the token's reference only, and the host puts its value in place when the foundry calls the source provider. Each repository stands as a chip in a lane by its language, with the reading profiles that language has. A repository chosen is read at once: every file placed in exactly one area by the first rule its path matches, every way into its behavior found, and every operation it depends on named with the files that call it. Nothing in a repository changes until a replacement is authorized.

  Background:
    Given the input organization-connection.v1
      | field        | type   | what it is                                       | schema            |
      | organization | string | The organization the source provider lists.      | {"type":"string"} |
      | provider     | string | The source provider the organization is kept on. | {"type":"string"} |
    When List every repository the organization holds, read the one chosen, and account for every file in it.
    Then it ends at one of its outcomes in organization-estate.v1
      | outcome     | classification | what it means                                                                                                    | decided by |
      | CONNECTED   | success        | Every repository the organization lists stands on the estate, and the one chosen is read with every file placed. |            |
      | NOT_GRANTED | failure        | Read access isn't granted, so nothing is listed and no token reaches the agent or a model.                       |            |
    And it calls its providers
      | step    | provider                 | kind       | takes | spec | what it is asked for                                                                                         |
      | show    | estate-foundry           | platform   |       |      | Stand the estate, its lanes and the record of whatever is pressed, each read from the data it is drawn from. |
      | grant   | security-vault           | platform   |       |      | Keep the read-only token and hand the foundry its reference, never its value.                                |
      | list    | list-source-repositories | capability |       |      | List every repository the organization holds, with its language and size.                                    |
      | account | account-repository-files | capability |       |      | Place every file of a repository in exactly one area by the first rule its path matches.                     |
      | enter   | find-ways-in             | capability |       |      | Find every way into a repository's behavior and the capability each one reaches.                             |
      | browse  | repository-explorer      | platform   |       |      | Show every path of the repository as the listing holds it, each file marked with what the reading did.       |
      | measure | measure-modernization    | capability |       |      | Work out each measure from the estate and the reading, with every item it counts.                            |

  @scenario:estate-empty @providers:estate-foundry
  Scenario: See an empty estate
    Given no organization is connected yet
    When the engineer opens the estate
    Then the foundry offers to connect a source organization

  @scenario:request-access @providers:security-vault
  Scenario: Ask for read access
    Given an engineer wants an organization's repositories as sources
    When the engineer presses Connect
    Then the vault asks for read access and names where the token is kept

  @scenario:grant-access @providers:security-vault
  Scenario: Grant read access through the vault
    Given the vault holds a read-only token for the organization
    When the engineer grants read access
    Then the vault hands the foundry its reference and never the token's value

  @scenario:list-repositories @providers:foundry-agent,list-source-repositories,estate-foundry
  Scenario: List every repository by language
    Given read access is granted
    When the SideFX agent lists the organization through the repository lister
    Then the foundry stands every repository in a lane by its language

  @scenario:inspect-lane @providers:estate-foundry
  Scenario: Inspect a lane and its reading profiles
    Given every lane holds the repositories of one language
    When the engineer presses a lane
    Then the foundry shows how many repositories it holds and which profiles read them

  @scenario:inspect-source-coverage @providers:measure-modernization
  Scenario: Inspect source coverage on the estate
    Given each repository is listed
    When the engineer presses source coverage
    Then the measures show what was counted and the data behind it

  @scenario:ask-agent @providers:foundry-agent
  Scenario: Ask the agent where to start
    Given the engineer has chosen a repository to start with
    When the engineer asks the SideFX agent to reconstruct one of its capabilities
    Then the request stands in the dock as the engineer's turn

  @scenario:read-repository @providers:foundry-agent,account-repository-files,find-ways-in
  Scenario: Read the chosen repository
    Given a repository is chosen for reading
    When the SideFX agent reads the chosen repository
    Then the file accounting places every file and the entry finder finds each way in

  @scenario:inspect-dependency @providers:estate-foundry
  Scenario: Inspect what the repository depends on
    Given its reading named every operation it calls
    When the engineer presses the repository's dependency
    Then the foundry lists each operation with the files that call it

  @scenario:open-repository-record @providers:estate-foundry
  Scenario: Open the repository from its record
    Given the repository is marked reconstructed
    When the engineer opens it from its record
    Then the foundry shows the areas and ways in

  @scenario:browse-files @providers:repository-explorer
  Scenario: Browse the repository's files
    Given the repository is open beside its explorer
    When the engineer opens a test file from its folders
    Then the explorer shows the file's record and its content

  @scenario:inspect-area @providers:account-repository-files
  Scenario: Inspect the files of one area
    Given every file is placed in exactly one area
    When the engineer presses an area
    Then the file accounting lists every file its rule put there

  @scenario:files-accounted @providers:measure-modernization
  Scenario: See every file accounted for
    Given its last file has been placed
    When the engineer presses source coverage on the repository
    Then the measures count every file placed out of every file listed
