# Authoring a figure for a new person of the world

A person an episode adds (the Scene Builder's `compose-world.mjs` names them in `designs/learning-studio-scene-builder/data/world/<episode>.figures.json`) needs a figure of their own before the episode can be drawn. Each figure is one file here, `<object>.json`, holding `{"types": {"<object>": TYPE}}`; `scripts/world.mjs` loads them beside `../cast.json`, and they are held to the same contract and rules. Several can be authored at once, one file each.

TYPE is a Learning Studio entity type, the shape of every entry of `types` in `../cast.json` (contract: `contracts/editor/content/workbench-learning-objects.schema.json`): family `people`, `label` (the role), `meaning`, `labelHeight`, `parts` and `rig` (`joints`, `actions`).

1. Start from the `warehouse-coordinator` type in `../cast.json` (Maya): proportions, how the body, head, arms and legs are built, the joints and their ranges, the four actions. Read the other characters too, so the new one looks like none of them.
2. Make it look like the person in the brief: build, hair, clothing colours, and the props the brief names (a vest, a hard hat, an apron, gloves, a scanner, a tape gun), each a part on the body, or on an arm's or a hand's joint so it moves with the arm. Colours are the palette names and mixes the other figures use; no hex.
3. Declare the four actions every character has: `run` (the role's own working motion, labelled in a few words), `walk` ("Walk in place"), `point` ("Point forward and hold") and `react` ("Worry").
4. Make it clearly different, in silhouette and in colour, from every other figure, the new ones made at the same time included.
5. Every rule of `test/helpers/rigs.js` (`rigProblems`) holds.

Check, and fix until no line names the new object:

```
node designs/business-world/scripts/check.mjs --only contracts-hold,cast-rigs-hold,cast-objects-distinct
```

Then `node designs/learning-studio-scene-builder/compose-world.mjs <episode> --from-record` assembles the episode with its people. The first three made this way (Jorge, Lena and Derek, for `warehouse-that-thinks`) were authored on 2026-11-21 by three agents at once, each from this brief.
