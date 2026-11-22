# Authoring a figure for a new person of the world

A person an episode adds (the Scene Builder's `compose-world.mjs` names them in `designs/learning-studio-scene-builder/data/world/<episode>.figures.json`) needs a figure of their own before the episode can be drawn. Each figure is one file here, `<object>.json`, holding `{"types": {"<object>": TYPE}}`; `scripts/world.mjs` loads them beside `../cast.json`, and they are held to the same contract and rules. Several can be authored at once, one file each. The scene layer (`designs/scene-layer`) reads them where they are and plays them.

TYPE is an object type of a scene, the shape of every entry of `types` in `../cast.json` (contract: the scene layer's type, `designs/scene-layer/contracts/objects.draft.schema.json` `$defs/type`, the grammar every Spatial object moves by, which borrows no bound of a diagram's objects): family `people`, `label` (the role), `meaning`, `labelHeight`, `parts` and `rig` (`joints`, `actions`). A person who talks has nine joints and five actions, past the eight and four a diagram's object keeps.

1. Start from the `warehouse-coordinator` type in `../cast.json` (Maya): proportions, how the body, head, arms and legs are built, the joints and their ranges, the mouth, the five actions. Read the other characters too, so the new one looks like none of them.
2. Make it look like the person in the brief: build, hair, clothing colours, and the props the brief names (a vest, a hard hat, an apron, gloves, a scanner, a tape gun), each a part on the body, or on an arm's or a hand's joint so it moves with the arm. Colours are the palette names and mixes the other figures use; no hex.
3. Give it a mouth, as Maya's: a lip on the head joint (a box, `{"mix": ["dark", "stop", 0.45]}`) three fifths of the way from the eyes to the chin, on the face (a beard's front, if it has one), about as wide as the eyes are apart; and a `mouth` joint after the others (prismatic, axis `-y`, parent `head`, 0 to 0.018), carrying the darker inside (`{"mix": ["dark", "stop", 0.2]}`) a little narrower and just behind the lip, so it shows as the mouth slides open.
4. Declare the five actions every character has: `run` (the role's own working motion, labelled in a few words), `walk` ("Walk in place"), `point` ("Point forward and hold"), `react` ("Worry") and `talk` ("Talk": the head and the mouth only, as Maya's, so it plays over whatever else they are doing while they say a line; where the line is spoken, the voice moves the mouth and the head instead, as loud as it is: designs/scene-layer/data/layer.json say.moves).
5. Make it clearly different, in silhouette and in colour, from every other figure, the new ones made at the same time included.
6. Every rule of `test/helpers/rigs.js` (`rigProblems`) holds.

Check, and fix until no line names the new object:

```
node designs/business-world/scripts/check.mjs --only contracts-hold,cast-rigs-hold,cast-objects-distinct
```

Then `node designs/learning-studio-scene-builder/compose-world.mjs <episode> --from-record` assembles the episode with its people. The first three made this way (Jorge, Lena and Derek, for `warehouse-that-thinks`) were authored on 2026-11-21 by three agents at once, each from this brief.
