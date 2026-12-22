@capability:reconstruct-capability.v1
Feature: Reconstruct a capability from its ways in to its modules
  As an engineer
  I want the agent to reconstruct a capability from every way into it, read it by rule and write its responsibilities as modules
  So that I can see what it does and how it's put together before anything replaces it.

  Every way into the capability is drawn as a circuit of its own, bound to the capability by reference and never a copy of it. The capability is read by rule into SEJ, and the original, the circuit and the SEJ are one selection: a line finds its part, a part finds its lines, and every form says what wrote it, a rule, a plain read or the model. A request is named as the collaborator it goes to names it, and a classified value shows only as its vault reference. A boundary names the lines of each responsibility, and the module writer writes each one as a circuit of its own, given what it reads and handing back what is read after it. A merge is accepted and a split declined on the ties that decide them, and no effect is ever reordered.

  Background:
    Given the input capability-reconstruction-request.v1
      | field      | type   | what it is                                | schema            |
      | repository | string | The repository that holds the capability. | {"type":"string"} |
      | capability | string | The capability its ways in reach.         | {"type":"string"} |
    When Draw every way in, read the capability by rule as one selection with its original, and write its responsibilities as modules.
    Then it ends at one of its outcomes in capability-modules.v1
      | outcome       | classification | what it means                                                                                                    | decided by |
      | RECONSTRUCTED | success        | Every way in binds the capability by reference, it's written by rule, and its responsibilities stand as modules. |            |
      | UNREAD        | failure        | A form neither a rule nor the model reads is a hole, and no circuit is drawn for it.                             |            |
    And it calls its providers
      | step      | provider                     | kind       | takes | spec | what it is asked for                                                                  |
      | enter     | find-ways-in                 | capability |       |      | Draw each way into the capability as a circuit bound to it by reference.              |
      | draw      | circuit-view                 | platform   |       |      | Show the circuit over the original, each part with its SEJ, its credit and its lines. |
      | read      | read-code-into-circuit       | capability |       |      | Write the capability as SEJ by the rules of its language's profile.                   |
      | interpret | name-source-reading          | model      |       |      | Read the forms no rule covers yet, named by line.                                     |
      | sign      | read-collaborator-signatures | capability |       |      | Name each request as the collaborator it goes to names its parameters.                |
      | classify  | classify-personal-data       | capability |       |      | Mark every classified value and show a secret only as its vault reference.            |
      | bound     | write-module-boundary        | capability |       |      | Write each responsibility's lines as a module, and a merge once for every site.       |
      | board     | modules-board                | platform   |       |      | Show each module as a chip holding its own circuit, with its handoffs.                |
      | tie       | tie-module-proposals         | capability |       |      | Tie each proposal on the sites and effects that decide it.                            |
      | measure   | measure-modernization        | capability |       |      | Count the structure before and after, item by item.                                   |

  @scenario:ways-in-as-circuits @providers:find-ways-in
  Scenario: Draw every way in as a circuit
    Given several ways in reach one capability
    When the engineer points at each way in
    Then the entry finder draws each one as a circuit of its own

  @scenario:open-capability @providers:circuit-view
  Scenario: Open the capability they share
    Given every way in binds the capability by reference
    When the engineer opens the capability
    Then the circuit view shows its circuit over the original code

  @scenario:credit-rules @providers:circuit-view,read-code-into-circuit
  Scenario: See what the rules wrote
    Given its circuit stands over the original
    When the engineer points at the rules' credit
    Then the circuit view counts the forms the code reader wrote by rule

  @scenario:credit-plain @providers:circuit-view
  Scenario: See what was read plainly
    Given names and literals say themselves as written
    When the engineer points at the plain credit
    Then the circuit view counts the forms read plainly

  @scenario:credit-model @providers:name-source-reading,circuit-view
  Scenario: See what the model read
    Given no rule covers a form yet
    When the engineer points at the model's credit
    Then the circuit view shows each form the model read and its line

  @scenario:inspect-decided-value @providers:circuit-view
  Scenario: Inspect a value its catches decide
    Given a step's value is decided by the catches around it
    When the engineer presses that step
    Then the circuit view shows its expression, the catches that decide it and the lines it came from

  @scenario:inspect-request @providers:read-collaborator-signatures,classify-personal-data
  Scenario: Inspect a request to another service
    Given a step calls an operation on another service
    When the engineer presses that step
    Then the signature reader names its fields and the classifier shows a secret only as its vault reference

  @scenario:inspect-table-update @providers:circuit-view
  Scenario: Inspect a line that updates a table
    Given one line of the original updates a table
    When the engineer presses that line
    Then the circuit view shows the update read column by column in its own transaction

  @scenario:inspect-outcome @providers:circuit-view
  Scenario: Inspect an outcome thrown in two places
    Given an outcome is thrown at more than one place
    When the engineer presses that outcome
    Then the circuit view shows the condition that selects it and every line that throws it

  @scenario:ask-for-modules @providers:write-module-boundary
  Scenario: Ask for its modules
    Given its method carries several responsibilities
    When the engineer asks for its modules
    Then the module writer proposes a boundary over its lines

  @scenario:write-modules @providers:foundry-agent,write-module-boundary
  Scenario: Write each responsibility as a module
    Given a boundary names each responsibility's lines
    When the SideFX agent has the module writer write them
    Then each responsibility becomes its own circuit and the method their composition

  @scenario:inspect-module @providers:modules-board
  Scenario: Inspect a module's whole source
    Given each module is written from its own lines
    When the engineer presses a module
    Then the modules board shows its whole source from what it's given to what it hands back

  @scenario:tie-merge-site @providers:tie-module-proposals
  Scenario: Tie a merge on one of its sites
    Given one check stands in several modules
    When the engineer presses its tie at a site
    Then the tie checker shows the call, the values and the failure at that site

  @scenario:accept-merge @providers:write-module-boundary
  Scenario: Accept the merge
    Given every site of the check matches
    When the engineer accepts the merge
    Then the module writer writes the check once and each site runs it

  @scenario:tie-split @providers:tie-module-proposals
  Scenario: Tie a split on the effect it would move
    Given a split would move one effect after another
    When the engineer presses its tie
    Then the tie checker shows the line that orders them

  @scenario:decline-split @providers:measure-modernization
  Scenario: Decline a split that reorders an effect
    Given that split would reorder an effect
    When the engineer declines it
    Then the measures count each shared check written once
