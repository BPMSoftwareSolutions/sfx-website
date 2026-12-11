@capability:run-in-sandbox @status:proposed-for-review
Feature: A file runs in its own language on each of its examples, sandboxed, and what each did is kept
  As a coding agent checking code it was handed
  I want the file run in its own language on each of its examples, with no network
  So that what each example returned or raised is kept, held by the file's digest and the runtime that ran it

  Run a file in its own language on each example with no network, every call outside it answered by the example, and keep what each example returned or raised under the digest of the file and the runtime that ran it.

  Background:
    Given the input run-in-sandbox-request.v1
      | field    | type   | what it is                                                          | schema                                                                                     |
      | file     | string | The file to run, by its name                                        | {"type":"string","pattern":"^[A-Za-z0-9_.-]+$"}                                            |
      | sha256   | string | The file's digest, which holds it to exactly this code              | {"type":"string","pattern":"^[0-9a-f]{64}$"}                                               |
      | language | string | The language the file is written in                                 | {"enum":["node","python","csharp","java"]}                                                 |
      | export   | string | The function the file exports that each example calls               | {"type":"string","minLength":1}                                                            |
      | examples | array  | Each example, its arguments and the answer every outside call gives | {"type":"array","minItems":1,"items":{"type":"object","required":["id","args","answers"]}} |
    When each example is run on the language port with no network, and how each one ended is worked out
    Then it ends at one of its outcomes in run-in-sandbox-result.v1
      | outcome | classification | what it means                                                       | decided by |
      | RAN     | success        | Every example ended, returned or raised, and what each did is kept. |            |
      | NOT_RUN | failure        | An example did not end, so the file is not held to what it did.     |            |
    And it calls its providers
      | step | provider                     | kind     | takes                                                | spec              | what it is asked for                                                                                    |
      | run  | sfx-api-run-language-port.v1 | platform | language, entry, digest, arguments, network, answers | run-language-port | each example run in the file's own language with no network, every outside call answered by the example |

  @scenario:ran @status:proposed-for-review
  Scenario: Every example ends, so the run is kept
    Given the triage file in Node, held by its digest, with its eight examples
    When each example is run on the language port
    Then seven return and one raises a type error
    And it ends RAN

    Examples: the fixtures that prove it
      | fixture                               |
      | The triage file on its eight examples |

  @scenario:not-run @status:proposed-for-review
  Scenario: An example that never ends leaves the file unheld
    Given the same file with one example that times out
    When each example is run on the language port
    Then it ends NOT_RUN

    Examples: the fixtures that prove it
      | fixture                    |
      | An example that never ends |

  @scenario:contract-caught @status:proposed-for-review
  Scenario: A contract the port can't take is caught before it runs
    Given a request or an answer that breaks the port's contract
    When the fixture runs with the port mocked
    Then it is caught at that side
    And the port is never called

    Examples: the fixtures that prove it
      | fixture                            |
      | The digest pasted with its prefix  |
      | The port answering with no runtime |

  @slo:run-time
  Scenario: its run-time service level is met
    Given the service level:
      | SLI                                                             | SLO target                    | baseline | measures |
      | p95 time of the run step, from its request to the port's answer | under 30 s for eight examples | proposed | step:run |
