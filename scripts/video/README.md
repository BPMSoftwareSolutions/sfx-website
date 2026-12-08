# Spatial video production

A production names a source scene and its editions. Each edition selects a delivery profile and makes its own editorial choices. The producer reads the registered contracts, resolves the scene, renders its WebGL canvas at the delivery dimensions, mixes the program, and publishes the verified media locally. The player controls never enter the encoder.

## Run locally

Use Node 20.11 or newer and install the repository's development dependencies with `npm ci`. The worker invokes Google Chrome with WebGL and H.264 WebCodecs, plus FFmpeg and ffprobe on PATH. A WebM profile needs an FFmpeg build with libvpx-vp9 and, for spoken editions, libopus. Set `CHROME` to select another Chrome executable. Spoken editions use the repository's pinned FilmCraft CLI. On macOS the Craft suite installs and verifies that dependency with the following command.

```sh
node designs/craft-suite/scripts/install.mjs filmcraft
npm run video -- doctor --spoken
```

On another installation, point `FILMCRAFT_CLI` to FilmCraft of the same version. Install the chosen voice using FilmCraft's `tts.downloadVoices` command when using its natural voices. The CLI path and version pin come from the [Craft suite](../../designs/craft-suite/README.md). Chrome, the codecs and voice models are installed worker dependencies. The shot selection, camera, capture, retake, narration, packaging and verification tools are source in this repository.

```sh
npm run video -- check architectural-sovereignty
npm run video -- scout architectural-sovereignty --edition full-film --at 69.8
npm run video -- render architectural-sovereignty --edition full-film
npm run video -- render architectural-sovereignty --edition inspection
npm run video -- render architectural-sovereignty --edition governed-response --retake 87,88
```

Omit `--edition` to render all editions. A worker can take a single edition per invocation. An automation can pass a JSON file path in place of the production ID and use `npm run --silent video -- render ...` for one delivery directory per line on stdout. Progress goes to stderr. A validation, dependency, rendering or delivery failure exits nonzero. Use `--out DIR` for deliveries and `--work DIR` for reusable checkpoints. Both default under the repository's ignored `data/video/` directory. A scout produces full-resolution PNGs at the specified authored seconds without synthesizing speech.

## Author an edition

### A film has one production

A film's production is one file, here in [productions](productions), named by its ID: `render`, `publish` and the speech rules all find it there. A new cut of a film replaces that file, carrying over what the old one held that the new one keeps (its narration, its YouTube details), and nothing else. It is never written beside it, in a design's folder or anywhere else, under the same ID. The owner, 2026-12-07, on the delayed bag film, whose design cut (the scene's own wide shots, its title card) was rendered and published from a design's folder while the 24-shot cut stayed here with the improved narration: “Version 1 was never replaced with version 2 and now agents don't know the difference (neither did I).” The delayed bag's [production](productions/delayed-bag.json) is now that one file: the design cut's picture with the improved lines.

Start from the [station production](productions/architectural-sovereignty.json). The production, profile, policy and receipt schemas live in [contracts/video](../../contracts/video). Both the repository contract suite and the CLI validate production inputs. The resolved scene also passes the scene layer's schema, object references and rig checks before recording.

| Choice | How the edition declares it |
| --- | --- |
| Framing and encoding | Name a [profile](profiles). Width and height set the native viewport, including portrait and square. FPS, bitrate, browser H.264 profile/level and delivery container are explicit. MP4 carries H.264/AAC and WebM carries VP9/Opus when audio is present. |
| Story path | Use `range.from` and `range.to` on the source clock. The interval includes its start. In `choices`, map a choice ID to its option ID. Each unspecified choice shows all alternatives in authored order. Chapters, visuals, speech and subtitles use the resulting cut. |
| Direction | Inherit the authored shots or supply the edition's shot track. Each timed shot names its objects and camera view. Set `zoom` and `endZoom` for a continuous move (an even rate of magnification, so a push from 0.36 to 1.08 neither rushes nor crawls) and `orbit` for degrees per second. Shots cut at their start and the scene's direction handles uncovered time. |
| Scene | Select the source by ID. An edition can give it a title and exposure, or change an identified object's mount, position, facing and scale. Overrides apply to that export in memory. |
| Narration | Choose `spoken` or `silent`. Spoken editions inherit the scene's dialogue and cast. An edition can override voice, pace and pitch, or supply its own timestamped `lines`. A line that starts within the selected footage plays in full. Every line a spoken edition says is written to be heard ([below](#narration-is-written-to-be-heard)). |
| Scene sound | The scene's `effects` bind recordings to rig actions and link arrivals. A station's `passages` can start an action as an object crosses its way. The exporter places the sound on the same footage and narration-adjusted clock as that action and lowers the effects under speech. Editions with silent narration can carry scene sound. |
| Captions | Choose a timed SRT sidecar or `none`. Speech timing, subtitle cues and camera timing share the edit. |
| Title card | Set `titleCard` with a `title`, an optional `subtitle`, and `start`, `fadeIn`, `hold` and `fadeOut` in seconds of the finished film. The card is laid over each frame as it is captured, so it fades on the frame clock and caches with the picture. Its house style is in the production policy: its place in the frame (`at`, in the open sky of the opening shot), sizes as shares of the frame height, the backing shade, and the site's own mark, typeface and name (`public/favicon.svg`, Inter, `src/content/site.json`). A scout reads the authored second as the film's second, so `scout --at 2` shows the card. |
| Audio and checkpoints | The [production policy](../../src/policy/video-production.json) holds checkpoint length, peak level, loudness range, the voice's dynamics, caption segmentation and the speech rules. The existing [film settings](../../src/content/learning-world-film.json) supply the default narrator, voice gap, sample rate and target loudness. The narration is compressed (`audio.dynamics`), measured, then lifted by one gain for the whole track to the target loudness, its true peak within the policy's; the scene's sounds are mixed under it after. |

### A film shows its world wide as well as close

The owner, 2026-11-28, on the first station film: “Most of the scenes are zoomed in and don't illustrate the zoomed out perspective much.” Every one of its 34 inherited shots framed one panel. A film's coverage moves between three distances:

- **Wide:** the whole world, framed by its outermost objects from a high view, with a slow `orbit` or push. It opens the film, closes it, and plays where a flow spreads across the world.
- **Medium:** the objects at both ends of a flow, so the dot is seen travelling between them.
- **Close:** one object, at the moment it acts or its face changes.

Each chapter opens wide or pushes in from wide (`zoom` about 0.36 to `endZoom` about 1.1). A close-up that ends a beat can pull back (`endZoom` about 0.3 to 0.4) to show where it stands. Pull back from a high view (in the station, its `station`, `hub`, `rail` or `bench` view). A view that looks along a row hides the subject behind the row in front. Scout the ends of every move (`scout --at`) before rendering. The station's [full film](productions/architectural-sovereignty.json) is the worked example.

A world in space shows its sky. The scene declares `sky.stars`, a seeded starfield, and `sky.sun`, which always stands where the scene's key light comes from, so the light on the station and Mars always matches the sun. To reveal the sun, the scene raises `camera.tiltMax` past 90 so a view can look up from below the station toward the light. The station's closing shot (`sunward`) orbits so that the sun moves out from behind the station's silhouette.

The editorial regression checks run with `node --test scripts/video/production.test.mjs`. They exercise the scene clock across removed branches and both directions of a camera move.

## Narration is written to be heard

A narrator says what an edition's lines say, so a line is written the way an engineer talks a teammate through what is on screen ([the writing standard](../../designs/learning-studio/WRITING.md)), never as a caption to be read. The owner, 2026-12-07, on a narrated video whose lines were captions: “Why does the narration sound like a computer?? The language is choppy and doesn't read like a human being would speak it. We need governance contracts on the language structure of the narration.” And then, of the delayed bag film, whose lines read “Search. Find a route to the gate.”: “We need to do the same for the delayed bag video. That audio is a mess too.”

The language structure is part of the production policy (`speech` in [video-production.json](../../src/policy/video-production.json), its contract `video/settings/v5`). Each rule is one measure of a small fixed set, with its bounds, its words and why a listener hears the line as a machine:

- every line starts a sentence and ends one;
- no mark written only for the eye (colon, semicolon, bracket, slash, ellipsis), no character a voice can't say, and no shortened form (05 Dec, v14, etc.);
- no id, code or digest read out, and no capitals the voice can't say: an acronym is said letter by letter ([below](#an-acronym-is-said-letter-by-letter));
- contractions where people use them (it's, doesn't, let's);
- at most two commas in a sentence, and sentences of 4 to 24 words, never two short ones in a row;
- no word but the small ones said three times in a sentence;
- at most four sentences or 60 words in a line, and never three lines in a row opening the same way.

[speech.mjs](speech.mjs) measures them. `check`, `scout` and `render` refuse a spoken edition whose lines break one, naming each finding, and the production tests hold every production in this folder to them. `node scripts/video/speech.mjs [<production>]` prints the findings. A rule is added or tuned in the policy, never in code. The measures hold the structure; whether a film sounds like a person is the owner's listening, so the narration goes to the owner first, as the track it will be.

### An acronym is said letter by letter

A voice reads capitals as a word: given “six ways AI can help”, the narrator said “six ways I can help”. The owner, 2026-12-07, on the delayed bag film: “Did I here it say, "That's six ways I reasons about one delayed bag?"” And: “AI is an acronym (two letters), not a word.” So no acronym is excepted from the capitals rule as something the voice says rightly. The policy's `speech.says` lists each written form the voice is given another way, an acronym as its letters (AI as A I, API as A P I) and a name as it sounds (JSON as Jason). The producer gives the voice the spoken form ([speech.mjs](speech.mjs) `said`), the caption keeps the written form, and the rules measure the line as it is said, so an acronym the list doesn't hold is a finding until its spoken form is added there. A spoken form is listened to before it is added: `node scripts/video/hear.mjs "<line>"` gives the line to the narrator as the producer does and prints what whisper.cpp heard (“AI” and “A.I.” come back as “I”, “A I” as “AI”; `--as-written` skips the list). The circuit-maintenance design reads the same list.

## Reuse, retake and delivery

Speech is cached by the pinned voice tool, text, voice, pace and pitch. Each capture checkpoint starts on a keyframe and carries a digest. An interrupted worker can resume with the same work directory. An unreadable or corrupt checkpoint is recaptured. Picture reuse depends on the served scene and its asset digests, capture code, camera choices, actual timing, encoder configuration and browser. Editions that share those inputs can reuse frames when their packaging differs. A change to scene geometry or camera data invalidates the old picture.

A targeted retake refreshes the checkpoints intersecting the authored interval. Other checkpoints can still be reused. Each worker builds in a private staging directory. It checks the codec, frame count, native dimensions, frame rate, audio and chapters, decodes the full delivery, and generates a shot contact sheet. It publishes the media, optional SRT, sheet and validated `receipt.json` together. The receipt records input identity, actual tool versions and SHA-256 for each delivered file.

Deliveries live under `<out>/<production>/<edition>/<input-digest>/`. An identical invocation verifies the published hashes and returns the existing delivery. A requested retake of a published edition gets a separate delivery directory. Run `npm run video -- verify <delivery-directory>` to recheck its receipt, file digests and decoded streams. Render costs are local. Running these commands makes no external publication or estate admission.

The current adapter films authored scene-layer timelines with optional speech and bound scene effects. Simulation-model clocks require a separate adapter.

## Thumbnail

An edition that declares `thumbnail` gets `thumbnail.jpg` in its delivery. The thumbnail shows the film at the `at` second, with the `title` and an optional `subtitle` drawn in the policy's thumbnail style. That style sets the size, quality and a card larger than the film's own. To review only the thumbnail before a render, run `npm run video -- thumbnail architectural-sovereignty --edition full-film`.

## Publish to YouTube

`publish` uploads one verified delivery to the owner's channel with the owner's own Google sign-in. It sends the movie with the edition's `youtube` title, description, tags, category, language, visibility and made-for-kids setting, then sets the thumbnail and adds the English SRT. The description is the edition's paragraphs, followed by the scene's source note and the delivery's chapters as YouTube timestamps. The command reads only the delivery and the production, and writes a record under `data/video/publications/`. A delivery that has a record is never uploaded again.

Set this up once. Each step needs the owner's Google sign-in.

1. In the [Google Cloud console](https://console.cloud.google.com/), choose or create a project and enable the **YouTube Data API v3**.
2. Under **Google Auth Platform**, set the audience to External and add the Google account that manages the channel. While the app is in Testing, a sign-in lasts seven days. Publish the app (it stays unverified for your own use) to keep the sign-in.
3. Under **Clients**, create a **Desktop app** client. Download its JSON to `~/.config/sidefx/youtube-client.json`. It stays outside the repository.
4. Run `npm run video -- youtube-sign-in`. Your browser opens. Choose the SideFX channel and allow the access. The refresh token is written to `~/.config/sidefx/youtube-session.json` and only you can read it.

```sh
npm run video -- publish data/video/output/architectural-sovereignty/full-film/<input-digest> --dry-run
npm run video -- publish data/video/output/architectural-sovereignty/full-film/<input-digest>
```

`--dry-run` prints what would be sent and sends nothing. `--privacy` overrides the edition's visibility for a single run.

YouTube keeps every upload from an API project it has not audited private, whatever visibility was requested. Change the visibility in YouTube Studio, or request the audit once on the [YouTube API Services form](https://support.google.com/youtube/contact/yt_api_form). If the channel cannot use custom thumbnails, YouTube refuses the thumbnail. The video is still uploaded, the record shows `"thumbnail": false`, and the command says so. Every answer from Google is checked against its contract in `contracts/video/` before it is used.
