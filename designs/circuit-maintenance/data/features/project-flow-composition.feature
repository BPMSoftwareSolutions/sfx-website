@capability:project-flow-composition
Feature: Preserve flow mechanics for projection
  As projection-compiler
  I want preserve flow mechanics for portable projection
  So that flow mechanics are retained as portable facts without premature container selection

  axis, direction, wrapping, children, elements, order, visibility, mechanic, and lineage are preserved without a language container decision

  Background:
    Given the input project-flow-composition-input.v1
      | field      | type   | what it is | schema |
      | contractId | const  |            |        |
      | payload    | object |            |        |
    When preserve flow mechanics for portable projection
    Then it ends at one of its outcomes in flow-composition-projection-evidence.v1
      | outcome   | classification | what it means | decided by |
      | projected | success        |               |            |
