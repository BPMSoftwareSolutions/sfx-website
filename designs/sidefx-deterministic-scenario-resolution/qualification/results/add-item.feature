@capability:drawing.add-item.v1 @status:proposed-for-review
Feature: Add an item to a drawing
  As an editor
  I want to add one item of the chosen kind
  So that I can work on it immediately

  Create one selected item in an editable drawing, respecting capacity and active gestures.

  Background:
    Given the input drawing.add-item-request.v1
      | field      | type    | what it is                             | schema                                                                           |
      | drawing    | array   | The current ordered list of items.     | {"type":"array","maxItems":64}                                                   |
      | kind       | string  | The requested item kind.               | {"type":"string","enum":["Rectangle","Circle","Triangle","Diamond","Container"]} |
      | dragActive | boolean | Whether the editor is handling a drag. | {"type":"boolean"}                                                               |
    When Create and select one item of the requested kind.
    Then it ends at one of its outcomes in drawing.add-item-result.v1
      | outcome     | classification | what it means                                          | decided by |
      | added       | success        | A single new item of the requested kind is selected.   |            |
      | at_capacity |                | The drawing is unchanged and its capacity is reported. |            |
      | drag_active |                | The active gesture prevents an addition.               |            |
    And it calls its providers
      | step  | provider | kind     | takes | spec | what it is asked for                            |
      | apply | embody   | platform |       |      | Realize the page operations in the page kernel. |

  @scenario:add-item
  Scenario: Add an item
    Given A drawing and a requested kind.
    When The user requests that kind.
    Then The editor returns one addition result with a disposition.

