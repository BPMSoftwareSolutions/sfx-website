# Layout fixtures

Three made-up diagrams that exercise the grid in `scripts/diagram.mjs`: the reference's staircase (`two-tier.json`), a single row with notes and a caption (`one-tier.json`), and a comparison with aligned columns (`comparison.json`). They teach nothing and are placed nowhere. Run them after changing the layout:

```
node scripts/diagram.mjs --lint diagrams/fixtures/two-tier.json diagrams/fixtures/one-tier.json diagrams/fixtures/comparison.json
node scripts/diagram.mjs --sheet preview/diagrams/sheets/fixtures.png diagrams/fixtures/*.json
```
