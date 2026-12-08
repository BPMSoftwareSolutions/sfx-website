# The Evolution of AI: the films (design)

**2026-11-28 · a design: it never ships.** Start it with `node designs/ai-evolution-films/scripts/serve.mjs` and open the address it prints (http://127.0.0.1:4195/designs/ai-evolution-films/). Ctrl+C stops it. Every page is built from the data on each request, so a changed treatment, strategy or still shows on the next reload.

The owner, 2026-11-28, with the nine chapters of the infographic layer's *Artificial intelligence* source (`designs/infographic-layer/data/artificial-intelligence/00-introduction.md` to `08-in-fiction.md`): “We need to create videos about the evolution of AI … We need to start with first documenting how each 3D spatial/video will be designed and produced/narrated strategically and visually to make the videos epic, realistic, suspenseful, climatic, and meaningful for the audience. The documentation should provide example images that help illustrate each of the strategies (camera, depth-to-field, animation, time length, pan out/in, zoom out/in, etc...)”. And, while it was being made: “We're aiming for realistic, compeling content that the previous renders didn't satisfy.”

## What it is

| What | Where | Its contract |
|---|---|---|
| The series: audience, promise, viewing order and runtimes, narration pace, the two house voices, the formats, and the era grades (each a colour transform) | `data/series.json` | `contracts/series.draft.schema.json` |
| The film language: 64 strategies in 13 sections (coverage, angle, move, lens and focus, light, realism, grade and atmosphere, animation, time, suspense and climax, narration, sound, formats). Each says what it does to the audience, when the films use it, how a beat or scene declares it, whether the producer does it today or the build adds it, and its example stills | `data/language.json` | `contracts/language.draft.schema.json` |
| One treatment per film: logline, question, meaning, world (setting, look, what it reads from the repository, the object types it needs), voices, acts, and every beat with its seconds, tension, picture, motion, shot, narration (each factual line with its evidence from the chapter), sound and strategies; the climax, the vertical short, the claims handled with care, the credit | `data/films/<chapter>.json` | `contracts/film.draft.schema.json` |
| The example stills: each rendered on a look-development set through a camera with a lens, an aperture and a focus point, or scouted from a production, or derived from another still; with an era grade or the scope matte | `data/stills.json` | `contracts/stills.draft.schema.json` |
| What was made: each still's JPEG by SHA-256, its size, and the digest of everything it was made from | `data/made.json`, `stills/<sha256>.jpg` | `contracts/made.draft.schema.json` |
| The review pages' own words | `data/page.json` | `contracts/page.draft.schema.json` |
| The camera comparison, reading the delayed-bag scene. The narrated transfer-line film is the repository's own production, [scripts/video/productions/delayed-bag.json](../../scripts/video/productions/delayed-bag.json) | `productions/engine-today.json` | `contracts/video/production.schema.json` |

## The nine films

In viewing order, 59 minutes and 352 beats in all. The order is the story of the series: what it is, how it evolved, what it tries to do, how, where it went, what it costs, what it means, what we imagined, what comes next.

| | Film | Runtime | The world | The climax |
|---|---|---|---|---|
| 1 | Introduction | 3:00 | One night seen from the roof of a concrete library tower, and the rooms below it | The call for regulation, after five escalating concerns |
| 2 | History | 9:00 | Calder Hall: one university building across eight decades (a boiler gauge as the field's temperature, a calendar as its clock) | ChatGPT's 100 million users, after two winters and an ignition |
| 3 | Goals | 6:00 | A night workshop where a hand-built machine gains one faculty at a time | All seven faculties working at once; the eighth lamp, general intelligence, stays dark |
| 4 | Techniques | 8:00 | A night baggage hall (the existing delayed-bag world raised to film realism) and the GPU hall beneath it | The hall of GPUs revealed row by row |
| 5 | Applications | 7:00 | One river city from dawn to the next dawn | Agents: one task forks across the city and everything acts at once |
| 6 | Ethics | 10:00 | The edge of town: a data-centre campus and the lit rooms where AI's harms land | The 2023 statement on extinction risk; one lamp left on the plain |
| 7 | Philosophy | 7:00 | One plaster room with a slot in its door (the Chinese room made physical) and a mirror | Turing's “polite convention”: the question turned on the viewer |
| 8 | In fiction | 5:00 | A playhouse at night, redressed era by era with generic props (works are named, never imitated) | The mirror: the stories were about us |
| 9 | Future | 4:00 | An alpine pass at dawn whose road may level off or go vertical | The series' one dolly zoom, as the road goes vertical; the ending stays open |

Each film opens cold on a question, builds through its acts to a climax at about 80 percent of its runtime (the single tensest beat), holds its breath, and ends on a callback. Each has a vertical short of 60 seconds or less around its climax.

## Realism: what the stills show, and what the films need

The renders so far were 3D diagrams: flat colour, one light, no lens, no air. The owner: “We're aiming for realistic, compelling content that the previous renders didn't satisfy.” So the example stills show the target, not today's engine. They are rendered in Blender's Cycles (a physical path tracer) on two sets built from code in `scripts/sets.py`:

- **The compute hall:** 8 rows of 20 racks whose server fronts (vents, drive bays, handles and status LEDs) are drawn from seeded pixels; a raised floor; yellow fibre trays and ladder racks; aisle fixtures; a lit doorway; haze. The hero object is a GPU server with its lid off (8 GPUs with fins and copper heat pipes, a fan wall) on a steel cart, a laptop beside it, under a warm work light.
- **The seminar room, 1956:** oak floor and table, eight chairs pushed back as people leave them, papers, books, cups and pencils, a chalkboard in chalk handwriting, three tall windows and radiators. In summer the sun cuts through the haze. In winter the same room is cold and empty, the chairs pushed in, snow outside.

Every strategy is shot on one of them with a real focal length, aperture and focus point. The page opens with a sample of eight of them at full quality (“The sample”), for the owner's say before the rest are rendered, and sets the current producer's frame beside the target (“Today and the target”).

The strategies marked **Build** are what the films need from the renderer and the producer: field of view per shot, depth of field and rack focus, crane and dolly zoom, atmosphere, bounced light and reflections, a filmic tone curve, motion blur, the era grades and the scope matte. **One decision follows from this, and it is the owner's:** either the scene layer's engine gains a filmic pipeline, or the producer gains an offline renderer that reads the same scene data and renders it with Cycles, as these stills were. Both keep a scene as data and the producer as the one way films are made.

## The checks

`node designs/ai-evolution-films/scripts/check.mjs` runs in about a second, with no render and no network. For every data file it holds:
- the file holds its contract, and the series' order names each film once with its runtime;
- each film's beats sum to its runtime, and its climax is its tensest beat;
- its short is a run of whole beats of 60 seconds or less;
- every voice, strategy and grade a beat names exists;
- a push ends closer and a pull wider;
- everything its world reads from the repository is there;
- every beat's lines fit its seconds at 2.6 words a second, so every voice is heard whole;
- every factual line's evidence is found word for word in its chapter, and a quoted voice says only the chapter's own words, in order (it may skip up to three interjected words, such as “they wrote”, or a bracketed edit such as “[t]he”);
- every still a strategy shows is declared, and every made still is its digest on disk.

The writers flagged the claims they handled with care in each film's `facts`. For example, the chapter's “AlphaGo … beat the world champion Go player in 2015” is not narrated with its year, because the record is Fan Hui (European champion) in October 2015 and Lee Sedol in March 2016.

## Make it again

```sh
node designs/ai-evolution-films/scripts/check.mjs                 # every contract, film, source excerpt and still, in about a second
node designs/ai-evolution-films/scripts/stills.mjs                # render whatever changed (Blender 4.5 LTS, FFmpeg); stills.mjs <id> for one
node designs/ai-evolution-films/scripts/stills.mjs --list         # what is made and what would be
node designs/ai-evolution-films/scripts/serve.mjs                 # the review pages
```

Blender 4.5 LTS is the last release for Intel Macs; on this one it is installed with `brew install --cask blender` (4.5.17), at `/Applications/Blender.app` (`BLENDER` overrides it). Cycles renders on the CPU here: Blender no longer offers this Mac's Radeon GPU to Cycles, and EEVEE was slower (92 seconds a frame, compiling shaders) than Cycles on the CPU.

## What it costs

- **Treatments:** 9 files, about 600 KB of JSON, written by four writers on a lighter model from one brief, each held by the check before it was handed back.
- **Stills:** 51, at 1280 by 720 (one at 720 by 1280), about 100 to 150 KB each, kept by digest. A render takes about 1 to 2.5 minutes on this Mac's CPU (Cycles, 28 samples, denoised); the whole set took about an hour and a half. A still is made again only when its declaration, the set script, its grade or its source frame changes. Frames and jobs stay in `data/video/ai-evolution-films` (ignored by git).
- **Pages:** built on request from about 1 MB of data; no script runs in them.
- **No estate reads or runs.**

## Next

- The owner reviews the treatments and the film language, and decides how the films reach the look the stills show.
- Then one film is built first, end to end (History is the spine): its world as scene data, its production from its beats, and the first 60 seconds rendered for the owner to watch before the rest is built.
