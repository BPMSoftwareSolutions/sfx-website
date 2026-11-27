# A card's main image in 3D (design)

**2026-11-27 · a design: it never ships.** Start it with `node designs/main-image-3d/scripts/serve.mjs` and open the address it prints (http://127.0.0.1:4192/designs/main-image-3d/): the review page, and from it each picture's 3D main image. Ctrl+C stops it.

The owner, 2026-11-27, on the SRE dashboard's KPI cards: “I want to see how these animations look like in 3D spatial/solidcraft”, “the main images”. And: “Their 3D spatials are crap right now so don't even think about using them”, “I just want to focus on the main image.” And: “Wouldn't it be simpler just create a separate design for the experiment of generating a 3D spatial out of a main image from one of the cards so that I can review it?”

## What it is

A KPI card's main image (its picture, which acts out each step of How it's Measured) stood up as real solids modelled in SolidCraft, lit by the Spatial engine's solid light (soft shadows, physical finishes, glass), and acting out the same steps beat for beat on the card's own clock. Each step's words are its beat's caption. The card itself, and its Spatial view, are not touched.

| What | Where | Its contract |
|---|---|---|
| A picture: its card and the picture thing whose beats it follows, the object that stands it (its solid parts and its joints, in the scene layer's one part and rig grammar) and its storyboard (each step's joints and their keys within the beat, no seconds) | `data/pictures/<id>.json` | `contracts/picture.draft.schema.json` |
| The SolidCraft model, one body for each piece that moves | `designs/craft-suite/data/recipes/solidcraft-<…>.json`, made by the suite's one runner, kept by digest | the craft suite's recipe contract |

`scripts/picture.mjs` makes a picture's data into its scene, in memory: the object's run from the beats, every time taken from the card's own flow (the infographic layer's `beatsOf`, as the 2D storyboard does), and a scene that stands the object on the studio floor, plays its run where the card plays its picture's, and captions each beat. It is held to every check the scene layer holds a scene to, and the page is the scene layer's own (`pageOf`): Top view, Tilted view, Zoom out, Zoom in, Fit and Expand, Play, Captions and the rest.

```
node designs/main-image-3d/scripts/serve.mjs [--port <port>]
node designs/main-image-3d/scripts/picture.mjs [<id> ...]     each picture's beats, its run and what the checks find
```

## What it uses, by reference

- **SolidCraft** (the craft suite's eighteenth app, pinned at 0.50.0): the model, made by `designs/craft-suite/scripts/craft.mjs`, retained by its SHA-256.
- **The solid part and the solid engine** (the scene layer): a part whose mesh is `solid` draws the bodies it names of a model; `scripts/solid-engine.js` lights a scene that holds one.
- **The card's beats** (the infographic layer): `scripts/storyboard.mjs` `beatsOf`.
