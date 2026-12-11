@capability:open-pull-request @status:proposed-for-review
Feature: Open the pull request on the proof of parity
  As a coding agent proposing a change
  I want the pull request opened on the proof of parity
  So that a change whose tests end differently opens only as a draft

  Run the codebase's own tests on the code as it was and as replaced, show behavioral parity only when every test ends alike, and open the pull request on the repository the code came from with the vault's credential, as a draft when parity does not hold.

  Background:
    Given the input open-pull-request-request.v1
      | field      | type   | what it is                               | schema                                                                    |
      | repository | string | The repository the code came from        | {"type":"string","minLength":1}                                           |
      | folder     | string | The folder the replaced code is in       | {"type":"string","minLength":1}                                           |
      | base       | string | The commit the code is read at           | {"type":"string","pattern":"^[0-9a-f]{7,40}$"}                            |
      | credential | string | The vault's credential for pull requests | {"type":"string","pattern":"^vault:[a-z-]+$"}                             |
      | tests      | array  | The codebase's own tests, by their names | {"type":"array","minItems":1,"items":{"type":"object","required":["id"]}} |
    When parity is proved, then the pull request is opened through the exchange
    Then it ends at one of its outcomes in open-pull-request-result.v1
      | outcome         | classification | what it means                                                              | decided by |
      | OPENED          | success        | Every test ends alike and the pull request is created ready for review.    |            |
      | OPENED_AS_DRAFT | success        | The pull request is created as a draft, because a test ends differently.   |            |
      | ALREADY_OPEN    | failure        | A pull request for the branch is already open, so no second one is opened. |            |
      | REFUSED         | failure        | The exchange did not create the pull request.                              |            |
    And it calls its providers
      | step  | provider               | kind       | takes                           | spec                   | what it is asked for                                                   |
      | proof | show-behavioral-parity | capability | repository, folder, base, tests | show-behavioral-parity | the proof that every test ends alike                                   |
      | open  | http-exchange          | capability | method, path, credential, body  | http-exchange          | the pull request opened on the repository, with the vault's credential |

  @scenario:opened @status:proposed-for-review
  Scenario: Parity holds, so it opens ready for review
    Given the six tests ending alike
    When the exchange creates it
    Then it ends OPENED

    Examples: the fixtures that prove it
      | fixture                                  |
      | Parity holds and the exchange creates it |

  @scenario:draft @status:proposed-for-review
  Scenario: A test that ends differently opens it as a draft
    Given one test failing on the replaced code
    When the exchange creates it
    Then it ends OPENED_AS_DRAFT

    Examples: the fixtures that prove it
      | fixture                                         |
      | A test ends differently, so it opens as a draft |

  @scenario:refused @status:proposed-for-review
  Scenario: An exchange that refuses leaves nothing opened
    Given a credential the repository doesn't accept
    When the exchange answers 403
    Then it ends REFUSED

    Examples: the fixtures that prove it
      | fixture                             |
      | The exchange refuses the credential |

  @scenario:already-open @status:proposed-for-review
  Scenario: A branch that already has a pull request opens no second one
    Given the exchange answers 422, a pull request already exists for the branch
    When the pull request is opened on the exchange
    Then nothing new is opened
    And it ends ALREADY_OPEN

    Examples: the fixtures that prove it
      | fixture                                       |
      | A pull request for the branch is already open |
