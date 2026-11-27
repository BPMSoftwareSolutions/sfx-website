# Icons in 3D (design)

**2026-11-27 · a design: it never ships.** Start it with `node designs/icon-3d/scripts/serve.mjs` and open the address it prints (http://127.0.0.1:4193/designs/icon-3d/): the review page, and from it each inventory in 3D and each object on its own. Ctrl+C stops it.

The owner, 2026-11-27: “We need the ability to automate transforming an icon to a 3D spatial object. The goal is to be able to automate the process for generating 3D objects from icons so that we can have a rapid way to create 3D simulation scenes with the required inventory of objects needed for that scene.” And, pointing at the Retail closing hour infographic: “These icons are great examples of what we need transformed.”

## What it does

Any icon we already draw in 2D becomes a real 3D object, with no hand modelling and no code per icon:

1. **Name the icon** by reference, where the 2D view reads it: `glyph:<look>/<name>` (a look's line glyph: 2,302 across the infographic layer's looks) or `art:<asset>` (an infographic artwork drawn as a PhotoCraft vector, such as the ten `situation-icon-*`).
2. **Trace its outlines** (`scripts/outline.mjs`). Each stroke is the region its pen covers: every point within half its width of its line, so caps and joins come out round, as the icon draws them. Each filled shape is its inside. The **panel** is what the strokes enclose (what a flood from outside never reaches): a store's wall, a document's page, a clock's face. Each outline is cut at its sharp corners into smooth runs.
3. **Make it in SolidCraft** (`scripts/solidify.mjs`). Each run becomes a fit spline (a straight run a line). Each piece of a shape is extruded straight through its middle and tapered into a bevel at its front and back, and the panel is set inside the strokes. The recipe is the app's own commands, written into the Craft suite's recipes and made by its one runner, which keeps the model by its SHA-256. Every colour is the card's tone, read from the look that draws the card, unless the artwork gives its own.
4. **Stand it in a scene** (`scripts/inventory.mjs`). Each item is an object type in the scene layer's one part and rig grammar: a plinth, a post behind the icon, the panel, and every shape on a joint. Its run sways the icon so its depth shows, steps each shape toward the viewer in the order it is drawn, and plays the acts its inventory declares (hands go round, arrows go round, a globe turns). It is held to every check a scene is: the contract, the rig rules and the space checks.

An **inventory** is the objects a scene needs: read from an infographic (every card that draws an icon, in its card's tone, under its card's label) or listed by reference. Its scene stands them all on the studio floor, and each item has a scene of its own. Both are the scene layer's own pages (Top view, Tilted view, Zoom out, Zoom in, Fit, Expand, Play), built when asked for and never written.

## What drives it

| What | Where | Its contract |
|---|---|---|
| How every icon stands: tracing, depths and bevels, panel, plinth and post, where its colours come from, its motion, the inventory's layout | `data/style.json` | `contracts/style.draft.schema.json` |
| An inventory: an infographic it is read from, or its items listed; what each icon's own parts act out | `data/inventories/<id>.json` | `contracts/inventory.draft.schema.json` |
| Each icon and tone's model | `designs/craft-suite/data/recipes/solidcraft-<icon>-<tone>.json`, written by `solidify.mjs`, never by hand; kept by digest in the suite's catalog | the Craft suite's recipe contract |

The icons themselves are never copied: `glyph:` reads the look's `icons.glyphs` token, `art:` reads the artwork's PhotoCraft recipe.

## Make it again

```sh
node designs/icon-3d/scripts/inventory.mjs retail-closing-hour --make   # write and make every model the inventory needs that is not made yet
node designs/icon-3d/scripts/inventory.mjs retail-closing-hour          # each item, its model, and what the scene layer's checks find
node designs/icon-3d/scripts/solidify.mjs <ref>[@<tone>] ... [--make]   # one icon's recipe, probed in a scratch folder first
node designs/icon-3d/scripts/icon.mjs <ref> ...                         # an icon's shapes as this design reads them
node designs/icon-3d/scripts/serve.mjs [--port <port>]                  # the review page and the scenes
CHROME=<chrome> node designs/icon-3d/scripts/look.mjs <inventory>[/<item>] <out-dir> [seconds ...]   # a screenshot of a scene, for a walk
```

A new inventory is one JSON file: name an infographic, or list items (`icon`, `tone`, `label`). Then `--make`.

## What it costs

Measured on this Mac (x86_64, 16 GB), 2026-11-27, for the Retail closing hour's 23 items (19 icons, 4 of them in two tones).

- **Making:** 8 to 37 s per model in SolidCraft (a spline's tapered bevel is the slow step; rounding the edges with fillets instead took 20 s per shape and was dropped); 6 min 17 s for all 23. Tracing an icon's outlines takes 0.1 to 1.7 s. A model is made once and kept by digest. Nothing is made again unless its recipe changes: writing all 23 recipes again and finding them the same takes 6 s.
- **Kept in git:** each recipe, 16 to 39 KB (612 KB for the 23: the traced points of the outlines), and its line in the suite's `made.json`. The models are not in git: the Craft suite keeps `data/made` out of it and makes them again, byte for byte, from the recipes.
- **A page:** an object's page loads its one model (218 KB to 1 MB). The inventory's page loads all 23 (10 MB). There are no estate reads or runs.
- **What grows:** one model per icon and tone that a scene uses, however many things stand as it. A hundred stores are one model.

## What it does not do yet

- **Fills from images.** An icon that exists only as a PNG (a logo's tile) has no vector to trace; its alpha could be traced the same way.
- **A `cut` paint** (5 glyph shapes draw a line in the cut colour over another) is left out, not grooved.
- **Meaning beyond the drawing.** An icon becomes a solid of its own drawing, not a different object (the store icon is a 3D store icon, not a store building). The acts are declared per icon in the inventory. A step that reads what an icon means and writes its acts would be the consumer's agent loop, under the same contract.
- **Models carry their tone.** A solid part's colour can only be a palette name, so each tone is its own model; a page palette by name would let one model serve every tone.

## Next

1. **The owner tries the two pages:** the Retail closing hour inventory, and one object on its own. Nothing more is built until the owner confirms (AGENTS.md rule 7).
2. Then any infographic's icons, or any listed set, stand as an inventory with one file each.
