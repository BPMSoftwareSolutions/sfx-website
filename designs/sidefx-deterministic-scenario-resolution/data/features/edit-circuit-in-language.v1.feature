@capability:edit-circuit-in-language.v1 @status:proposed-for-review
Feature: Edit a circuit expression in its runtime language
  As an engineer in Build
  I want to edit an SEJ expression in a language I use and debug the change on the same circuit
  So that I can see exactly which scenario changes before I accept an edit.

  The feature owns the obligation and the circuit owns its executable meaning. A versioned language profile maps a supported expression to source and back without inference. Each revision pins the feature, circuit, bindings and fixtures by digest. Every check uses the same revision and profile. A draft has no execution authority. Only an accepted SEJ change can advance the working revision. Assembly remains a separate action.

  Background:
    Given the input circuit-language-edit-request.v1
      | field    | type   | what it is                                                   | schema                                              |
      | revision | string | Digest of the starting project revision.                     | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"} |
      | circuit  | string | Stable circuit identity within that revision.                | {"type":"string","minLength":1}                     |
      | pointer  | string | Named SEJ pointer to the selected expression.                | {"type":"string","pattern":"^/"}                    |
      | profile  | string | Digest of the language profile and its toolchain references. | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"} |
    When Review one native expression against its feature and fixtures and apply only the change the engineer accepts.
    Then it ends at one of its outcomes in circuit-language-edit-result.v1
      | outcome   | classification | what it means                                                                  | decided by |
      | APPLIED   | success        | The accepted change produced a new working revision of the same circuit.       |            |
      | UNCHANGED | success        | The engineer discarded the draft or its normalized SEJ matched the original.   |            |
      | REFUSED   | failure        | The editor identifies the failed check and leaves the current revision intact. |            |
    And it calls its providers
      | step    | provider                     | kind       | takes                                                                        | spec                         | what it is asked for                                                              |
      | project | project-sej-expression       | capability | revision, circuit, pointer, profile                                          | project-sej-expression       | Return native source and a map from its ranges to named SEJ pointers.             |
      | edit    | sej-editor                   | module     | expression-projection.v1                                                     | sej-editor                   | Keep the draft separate and show the engineer the mapped expression.              |
      | read    | read-expression-into-sej     | capability | expression-draft.v1, profile                                                 | read-expression-into-sej     | Parse and type check the expression and return a single SEJ edit or a diagnostic. |
      | run     | run-scenario-circuit         | platform   | working-project.v1, sej-source                                               | run-scenario-circuit         | Replay the candidate on every fixture with recorded provider answers.             |
      | compare | verify-expression-projection | capability | expression-projection.v1, expression-change.v1, scenario-run.v1              | verify-expression-projection | Compare the projected expression with the SEJ evaluation at every observed input. |
      | apply   | apply-circuit-edit           | capability | revision, expression-change.v1, expression-verification.v1, edit-decision.v1 | apply-circuit-edit           | Apply only the approved edit whose evidence and starting revision still match.    |

  @scenario:read-projection @providers:project-sej-expression,sej-editor
  Scenario: Inspect an expression in the selected language
    Given the engineer selects an SEJ expression with a supported profile
    When the engineer opens the language view
    Then the editor highlights the source range for that expression

  @scenario:preserve-identity @providers:project-sej-expression,read-expression-into-sej,sej-editor
  Scenario: Read the projection back without an edit
    Given the editor shows an unchanged projection
    When the reader converts it back to SEJ
    Then the editor reports UNCHANGED with the original circuit digest

  @scenario:review-change @providers:sej-editor,read-expression-into-sej
  Scenario: Inspect a single proposed change
    Given the engineer edits a supported expression
    When the reader resolves the edited source
    Then the editor shows the old and new SEJ at the selected pointer

  @scenario:reject-unsupported @providers:read-expression-into-sej,sej-editor
  Scenario: Locate an unsupported construct
    Given the draft contains a call outside the language profile
    When the reader encounters the call
    Then the editor marks the unsupported range as REFUSED

  @scenario:protect-feature @providers:read-expression-into-sej,sej-editor
  Scenario: Keep a new provider out of an expression edit
    Given the draft requires a provider absent from the feature
    When the reader checks the referenced provider
    Then the editor directs the engineer to declare the provider in the feature first

  @scenario:replay-agent @providers:run-scenario-circuit,sej-editor
  Scenario: Debug a model response without asking a model
    Given a fixture supplies a recorded answer for a model port
    When the engineer replays the fixture to the mapped breakpoint
    Then the editor shows the recorded answer beside the expression that consumed it

  @scenario:missing-answer @providers:run-scenario-circuit,sej-editor
  Scenario: Stop at a missing fixture answer
    Given a provider call has no matching fixture answer
    When the scenario runner reaches the call
    Then the editor shows the unanswered call as a failed check

  @scenario:missed-outcome @providers:run-scenario-circuit,sej-editor
  Scenario: Identify an uncovered outcome
    Given a fixture reaches the end of the circuit without selecting an outcome
    When the engineer opens the failed fixture
    Then the editor shows the values tested by each outcome condition

  @scenario:compare-values @providers:verify-expression-projection,sej-editor
  Scenario: Locate a disagreement between languages
    Given the native expression and SEJ return different values for the same fixture input
    When the verifier compares the two results
    Then the editor shows both values at the first differing pointer

  @scenario:hold-failed-draft @providers:apply-circuit-edit,sej-editor
  Scenario: Keep a failing edit out of the working revision
    Given a fixture failed or a projected value disagreed with SEJ
    When the engineer attempts to accept the edit
    Then the editor reports REFUSED with the failing fixture and expression

  @scenario:refuse-stale @providers:apply-circuit-edit,sej-editor
  Scenario: Preserve a newer revision
    Given the project revision changed after verification
    When the engineer accepts the earlier edit
    Then the editor reports REFUSED with the two revision digests

  @scenario:accept-change @providers:apply-circuit-edit,sej-editor,project-sej-expression
  Scenario: Apply the verified expression
    Given all fixtures pass and both evaluations agree on the current revision
    When the engineer accepts the displayed SEJ change
    Then the editor shows the new working revision in every open language view

  @scenario:discard-change @providers:sej-editor
  Scenario: Discard a draft
    Given the engineer has reviewed the proposed change
    When the engineer discards the draft
    Then the editor reports UNCHANGED with the original circuit digest
