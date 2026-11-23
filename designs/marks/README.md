# Logo library (design)

The owner, 2026-11-23, after the AI ecosystem's marks and the CNCF landscape's logos were made: “So how do we integrate these icons in our online application for presentations, learning, scenes, etc? What's the long-term plan? We can't just have them on one local machine.” And, on the plan: “Then let's do it”.

Open [index.html](index.html), the review page: every screen is the prototype, [library.html](library.html), framed at one state through its hash. Open the prototype to use it. Its CNCF set is read live from the landscape's repository at the pinned commit, so that part needs the network.

## What should be

- **Every logo is kept once, in the content store.** It is a `marks` document, keyed `<set>.<mark>` ([contract](contracts/mark.draft.schema.json)). Its files (the SVG and the 512 px PNG tile, and their white versions for a mark drawn in one dark color) are stored once each by their SHA-256. They are served at `/marks/<digest>.svg|png`, cached forever and sandboxed, as `/media` is. Nothing of them is in the app's image, so a new logo needs no deploy.
- **Content names a logo; it never carries one.** A lesson, scene, infographic or slide writes `mark:<id>`. The app draws the file each needs: the SVG on a page; the PNG on a slide, in a video or on a scene's surface; the white one on a dark ground. Articles already name their images this way (`media:<id>`).
- **The library** (Workbench › Library › Logos) shows every set. It has a tab per set, search (`/`, Ctrl K), a chip per category, and a page of 120 at a time. A logo's detail shows its reference to copy, what it stands for, what it was made from (pinned), its terms and its files, and a preview on a light ground and on a dark one.
- **Insert a logo** is the same search in a dialog over whatever is being edited; Insert writes the reference. The Scene Builder's agent loop picks the same way: a model writes `mark:vllm`, never a file.
- **On a dark ground**, a mark drawn in one dark color is drawn white: 12 of the AI ecosystem's, found from their vectors' colors. Every other mark stands on a light plate there.
- **Publishing** is the tools that made the marks, given `--publish` (`designs/infographic-layer/scripts/marks.mjs`, `landscape.mjs`). They write through the website's own store module: into the local proof's store first, then production on the owner's word. Only digests the store does not hold yet are sent, so refreshing a landscape sends only what changed.

## What this design pins

- [contracts/mark.draft.schema.json](contracts/mark.draft.schema.json): the stored mark, with an example.
- [contracts/library-view.draft.schema.json](contracts/library-view.draft.schema.json): what the library and the picker draw, every word included.
- [data/words.json](data/words.json): the words. [scripts/view.mjs](scripts/view.mjs) builds `data/library.js` from the infographic layer's marks by reference, and holds one view to the view contract.

## The build, once approved

1. **The store.** The `marks` collection under its registered contract (`cms/mark` v1); its files stored by digest apart from the editors' media, so deleting an article's image can never remove a logo; the `/marks/` route.
2. **Publish.** `--publish` on both tools, into the local proof's store. Then you prove it, and production follows on your word.
3. **Name a logo in content.** `mark:<id>` resolves in infographics, scenes and Learning Studio diagrams, by the same rule everywhere.
4. **The library and the picker**, as approved here, each drawn from its view contract and held to it by its data-driven unit test.

## What it costs

A mark's document is about 0.6 KB, so the 2,060 marks are about 1.3 MB. Their files are the AI ecosystem's 1.9 MB of tiles plus the CNCF landscape's 50 MB of tiles and their vectors, a few cents a month in Blob storage. A library page reads the marks it shows, and each tile once, then the browser's cache. Content holds a reference of about 30 bytes.
