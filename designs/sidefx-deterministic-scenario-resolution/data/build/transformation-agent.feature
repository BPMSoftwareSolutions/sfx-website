@capability:transformation-agent
Feature: Transform a repository revision in one turn of the SideFX agent
  As an engineer
  I want the SideFX agent to take my transformation request and call the catalogue’s capabilities in order
  So that every behavior of the revision becomes a scenario of a canonical feature, and only a choice no case can decide comes back.

  The agent reads the revision into SEJ and its facts, binds the declared features to the code, plans what to observe and has the bound kernel observe it. It infers a feature for each behavior no declaration explains, resolves every behavior by rule, names each scenario and writes the scenarios document. It answers TRANSFORMED only when no choice is open and every step is placed, and EXCEPTION when a choice no case can decide is open, bringing it back. When no choice is open yet a step is left unplaced, it answers UNTRANSFORMED and names each step. Each step keeps the document it makes in cloud storage and passes it on by its digest.

  Background:
    Given the input repository-transformation-request.v1
      | field      | type   | what it is                                                                      | schema                                                              |
      | repository | string | The repository to transform, as its owner and name on its host.                 | {"type":"string","pattern":"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$"}     |
      | revision   | string | The exact commit to transform, by its full hash, or the stored import’s digest. | {"type":"string","pattern":"^([0-9a-f]{40}\|sha256:[0-9a-f]{64})$"} |
    When Transform the repository revision into scenarios of canonical features, and account for every step.
    Then it ends at one of its outcomes in repository-transformation-result.v1
      | outcome       | classification | what it means                                             | decided by |
      | TRANSFORMED   | success        | No choice is open and every step is placed.               |            |
      | EXCEPTION     |                | One choice no case can decide comes back to the engineer. |            |
      | UNTRANSFORMED | failure        | No choice is open, yet steps are left unplaced.           |            |
    And it calls its providers
      | step      | provider                    | kind       | takes                                                            | spec                        | what it is asked for                                            |
      | read      | read-code-into-circuit      | capability | repository, revision                                             | read-code-into-circuit      | Read the revision into SEJ and its facts.                       |
      | bind      | bind-feature-obligation     | capability | sej                                                              | bind-feature-obligation     | Bind the declared features to the code.                         |
      | plan      | propose-project-scenarios   | capability | facts, obligations                                               | propose-project-scenarios   | Plan which behaviors to observe.                                |
      | observe   | bound-kernel                | platform   | requests, sej, obligations                                       | bound-kernel                | Observe each behavior on the kernel its binding names.          |
      | infer     | inference-model             | model      | facts, observations, sej, obligations                            | inference-model             | Infer a feature for each behavior no declaration explains.      |
      | decide    | resolve-scenario-obligation | capability | facts, observations, obligations                                 | resolve-scenario-obligation | Resolve every behavior by rule and count the choices left open. |
      | word      | wording-model               | model      | resolution                                                       | wording-model               | Name each scenario for the work it does.                        |
      | decompose | propose-project-scenarios   | capability | facts, observations, obligations, resolution, inference, wording | propose-project-scenarios   | Write the scenarios document and count the steps left unplaced. |

  @scenario:transform-revision @providers:read-code-into-circuit,bind-feature-obligation,propose-project-scenarios,bound-kernel,inference-model,resolve-scenario-obligation,wording-model
  Scenario: Transform a revision with nothing left open
    Given every choice the revision needs is kept
    When the SideFX agent takes the request
    Then it answers TRANSFORMED with every step placed

    Examples: the fixtures that prove it
      | fixture     |
      | Choice kept |

  @scenario:ask-once @providers:read-code-into-circuit,bind-feature-obligation,propose-project-scenarios,bound-kernel,inference-model,resolve-scenario-obligation,wording-model
  Scenario: Bring back the one choice
    Given one behavior of the revision is a choice no case can decide
    When the SideFX agent takes the request
    Then it answers EXCEPTION and brings back that choice

    Examples: the fixtures that prove it
      | fixture         |
      | One choice open |

  @scenario:leave-unplaced @providers:read-code-into-circuit,bind-feature-obligation,propose-project-scenarios,bound-kernel,inference-model,resolve-scenario-obligation,wording-model
  Scenario: Name the steps left unplaced
    Given no choice is open, yet steps of the revision are left unplaced
    When the SideFX agent takes the request
    Then it answers UNTRANSFORMED and names each step left unplaced

    Examples: the fixtures that prove it
      | fixture             |
      | Steps left unplaced |
