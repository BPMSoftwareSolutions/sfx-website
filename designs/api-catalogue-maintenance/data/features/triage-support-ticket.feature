@capability:triage-support-ticket
Feature: Support ticket triage
  As a support lead
  I want every ticket routed the moment it arrives
  So that an outage pages someone and the rest reach the right team

  Send a customer support ticket where it belongs: page whoever is on call, put it in its team's queue, or hand it to a person.

  Background:
    Given the input triage-support-ticket-request.v1
      | field     | type   | what it is                                                          | schema                             |
      | subject   | string | The ticket's subject line; it can't be blank.                       | {"type":"string","pattern":"\\S"}  |
      | body      | string | What the customer wrote.                                            | {"type":"string"}                  |
      | requester | string | The customer’s email address, the ticket’s identifier for who asked | {"type":"string","format":"email"} |
      | tier      | string | The customer's support tier.                                        | {"enum":["standard","enterprise"]} |
    When Ask a model what a ticket is about, how urgent it is and how sure it is, then choose its route by the team's rules.
    Then it ends at one of its outcomes in triage-support-ticket-result.v1
      | outcome      | classification | what it means                                               | decided by                           |
      | PAGE_ON_CALL | success        | An outage, or an enterprise customer's urgent ticket.       | route-ticket.route is "PAGE_ON_CALL" |
      | QUEUE        | success        | Any other ticket the model is sure of, in its team's queue. | route-ticket.route is "QUEUE"        |
      | MANUAL       | success        | The model is less than 60% sure, or doesn't answer.         | route-ticket.route is "MANUAL"       |
    And it calls its providers
      | step            | provider  | kind  | takes                   | spec      | what it is asked for                                                    |
      | classify-ticket | ask-model | model | modelRequest, modelRole | ask-model | Reads the ticket and says its category, its urgency and how sure it is. |

  @scenario:an-outage-pages-whoever-is-on-call
  Scenario: An outage pages whoever is on call
    Given a ticket the model reads as an outage
    When the ticket is triaged
    Then it pages whoever is on call
    And it ends at PAGE_ON_CALL

    Examples: the fixtures that prove it
      | fixture                      |
      | Checkout is down (synthetic) |

  @scenario:everything-else-goes-to-its-team-s-queue
  Scenario: Everything else goes to its team's queue
    Given a ticket the model reads as billing
    When the ticket is triaged
    Then it goes to the BILLING queue
    And a category no team owns goes to SUPPORT
    And it ends at QUEUE

    Examples: the fixtures that prove it
      | fixture                   |
      | Charged twice (synthetic) |

  @scenario:a-person-decides-when-the-model-isn-t-sure
  Scenario: A person decides when the model isn't sure
    Given the model is less than 60% sure, or doesn't answer
    When the ticket is triaged
    Then a person routes it
    And it ends at MANUAL

    Examples: the fixtures that prove it
      | fixture                         |
      | Something looks off (synthetic) |
