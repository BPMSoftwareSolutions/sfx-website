# Records

Dated evidence the plans ask for, one file per run. A record holds shapes, codes, counts, cursors, timings and
contract verdicts. It never holds a token, a session id, a password, an identifier, an objective's text or any
answer's content beyond its shape.

## P0.2 evidence: `p0-2-evidence-<date>[-n].json`

Written by `scripts/records/p0-2-evidence.mjs`, run from a terminal ([gcp-integration-plan.md](../gcp-integration-plan.md),
section 8.1, P0.2), in one of two ways:

```
node scripts/records/p0-2-evidence.mjs --cli-session --yes
SFX_API_ORIGIN=https://<sfx-api-test host> node scripts/records/p0-2-evidence.mjs
```

With `--cli-session` the script uses the user session the installed SideFX CLI already holds (`sfx-api login`, kept
in the operating system's protected store), opened in the script's process only, against that session's endpoint;
sign-in and sign-out are not exercised (`signIn.disposition` is `cli-session`), so the CLI stays signed in. The
session is opened from the module the `sfx-api` command launches: the first directory on `PATH` that holds the
command's shim (`sfx-api.cmd`, which runs the `sfx-api.ps1` beside it, or `sfx-api.ps1`) names that module by its
absolute path, and the script refuses one that is not `%LOCALAPPDATA%\sfx\api-client\<hex>\sfx-api.mjs`; it never picks
a directory by name (`scripts/records/cli-session.mjs`). The session's endpoint and bearer are validated against
`records/cli-session` before either is used: the endpoint by the environment contract's rules for `SFX_API_ORIGIN`
(an https origin with no path, never loopback), the bearer by the API's bearer rule. A session that violates it is not
used and nothing is run; the message names the rules broken, never a value. `--yes`
admits the suggested objective and replays the admission without asking. Without `--cli-session` the script asks for
the SideFX identifier and the password on the terminal (the password is not shown), signs in through the website's
own client, asks before it admits the one OV3 run and before it replays that admission with the same idempotency
key, and signs out at the end, whatever happened. Either way every read and the admission go through the website's
own client (`src/sfx-api/`, with the website's policy and contracts). A second run on the same day writes `-2`, and
so on. How long the script follows the stream, how often it then reads the run, and after how many events it drops
the stream to prove a resume are `scripts/records/p0-2-evidence.config.json` (contract `records/p0-2-evidence-config`),
validated before anything is read or run.

**Why the installed CLI, and why it is not a dependency on another repository** (decided 2026-11-12). The owner's GCP
request said: "Use the established SideFX credential custody path." The installed SideFX CLI is that path: `sfx-api
login` keeps the user session in the operating system's protected store, and the GCP tooling already runs every
estate call through the same installed command. Opening that session, from the module the installed `sfx-api` command
itself launches, is using an installed tool, as the tooling uses gcloud: it reads, follows and waits on no other
repository's documents, and the script validates what it takes from the tool before it uses it. The decision is
recorded in
[gcp-integration-plan.md](../gcp-integration-plan.md), section 13.

| Member | What it holds |
|---|---|
| `record`, `format` | `p0-2-evidence`, and the format's version (1) |
| `recordedAt` | When the run started, UTC |
| `api` | The API's host |
| `website` | The website's commit the script ran from |
| `signIn`, `admission`, `run`, `signOut` | Each step's disposition: the admission's refusal status and code when refused, the run's end state |
| `items.a` | The stream: events read, kinds counted, the first and last cursor and whether they ran contiguously from 1, the closing frame (end with its state, session-ended, or a drop with its reason), the drop after five events and whether the resume started on the next cursor, and per connection the frames, keep-alives, milliseconds between frames, which frames had no `id:` line, the shapes of the end and session-ended data and of one event of each kind, and whether every event frame passed `external/sfx-api/event` |
| `items.b` | The retained events (`readEvents`: chunks decoded, digests checked): the disposition, the events and their kinds, and the nested executions: whether they appear, the capabilities they name, whether they carry a capability, a message, a digest (per kind), their returns' outcome contract, variant and disposition, and the payload members each kind carries; whether the retained events match the stream's count |
| `items.c` | The graph: its disposition, and `null` or the number of roots |
| `items.d` | The declarations of `render-markdown-html-page` and OV3: the details' disposition, status and sets (row counts), which members exist (name, promise, user story, input and outcome contracts, scenarios, steps, outcome variants with their classification, declared meanings), the scenario's disposition, status and contract items; and for the declared actions (`render-markdown-html-page`, `approve-flight-plan`) each contract item's id, contract id, definition digest and its JSON Schema as `?detailId=contract:<pk>` answered it. These schemas are declarations, not anyone's content: a later round pins the actions in `policy/workbench` from them |
| `items.e` | The inspection of `sfx-vault-file-host`: disposition, milliseconds, and each result set's name, columns and row count (no values) |
| `items.f` | `GET …/delivery`: its status and refusal code (expected 501, the run's execution delivery, not its page) |
| `items.g` | The retained run: disposition, capture status, trace completeness, latest cursor |
| `items.h` | The replayed admission: its disposition, whether it named the same run, and the answer's shape |
| `items.i` | Where the final capability's structured outcome lands: the output's disposition and shape, the final outcome's contract, status and digest members (`invocationResult.result`), the returns and outcome shapes in the events, and whether the graph has roots |
| `answers` | Every answer the client read, in order: operation (run ids as `{runId}`, query keys only), status, milliseconds, bytes, the contract it was read with, whether it passed and the rules it broke, and its shape (session answers keep no shape) |
| `contracts` | Per contract: answers, passed, failed, and the distinct rules broken |
| `seconds` | How long the whole run took |

A shape is the answer's structure with every scalar reduced to its kind: `code:<VALUE>` for an UPPER_SNAKE code (the
API's vocabulary), `uuid`, `instant`, `sha256-digest`, `hex64`, `event-id`, `identifier` (a lower-case id such as a
capability or contract id), `text(<length>)` for anything else, `integer`, `number`, `boolean`, `null`; arrays as
their length and up to three distinct item shapes.

**Its contract.** The table above is the record's contract, `records/p0-2-evidence` v1
([contracts/records/p0-2-evidence.schema.json](../../contracts/records/p0-2-evidence.schema.json)), which the script
validates the record against before it writes it (with `scripts/records/generated/records.js`, never shipped). A record
that violates it is not written: the script prints the rules it broke and the record, for the owner to keep. Every
member is closed and every shape is a structure of kinds, so a token, a session, a typed identifier or an objective's
text has no place in it.

**Registering the first record.** `docs/records/` is a closed directory (`closedDirectories` in
`contracts/manifest.json`): the contract suite refuses any JSON file here that no manifest source accepts. So the
commit that adds the first `p0-2-evidence-<date>.json` also adds its source, `{"schema":
"https://www.sidefx.io/contracts/records/p0-2-evidence/v1.json", "dir": "docs/records", "match":
"^p0-2-evidence-[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-[0-9]+)?\\.json$"}`, and adds `manifest-source` to the contract's
enforcement on the `p0-2-evidence` boundary in `contracts/boundaries.json`. The suite then validates that record and
every later one.

Each fact the record confirms or corrects goes into the plan's section 3 in place, with the date (plan section 12),
and the contracts whose answers failed are corrected from it.

## Composer evidence: `compose-evidence-<date>[-n].json`

The Capability Composer's first evidence ([capability-composer-plan.md](../capability-composer-plan.md), section 9.2,
EV1 to EV6, EV1's cheap part), written by `scripts/records/compose-evidence.mjs`, run from a terminal:

```
node scripts/records/compose-evidence.mjs --cli-session
```

It has one mode: the user session the installed SideFX CLI holds, opened exactly as P0.2's `--cli-session` opens it
(`scripts/records/cli-session.mjs`, above), against that session's endpoint. Sign-in and sign-out are never called, so
the CLI stays signed in; when the CLI holds no session (`sfx-api login` has not been run, or the session expired) the
script says so and reads nothing. It reads only: every request is a GET through the website's own client
(`src/sfx-api/client.js` and `estate.js`, with the website's policy and contracts), its fetch refuses any other method
before it is sent, and it never imports the run admission. What it reads is bounded by constants in the script: the
catalog (`GET /circuits`, every row); the details and scenario reads of the capabilities it names (the financial chain
the composer's source names, `render-markdown-html-page` and OV3) when the catalog lists them, and of 25 more across
the namespaces (at least one per namespace, the rest by size, evenly spaced by id); at most three
`?detailId=contract:<pk>` reads (OV3's input contracts, then one other capability's contract); and the installed CLI's
own help (`sfx-api --help`, `sfx-api help`, `sfx-api capability --help`). A second run on the same day writes `-2`,
and so on.

| Member | What it holds |
|---|---|
| `record`, `format` | `compose-evidence`, and the format's version (1) |
| `recordedAt`, `api`, `website` | When the run started (UTC), the API's host, the website's commit the script ran from |
| `signIn`, `signOut` | `cli-session` and `not-exercised`: the CLI's session, never signed in or out by the script |
| `bounds` | The constants: the sample across namespaces, the contract details, the EV1 matches and the EV5 ids kept |
| `sample` | The named capabilities and whether the catalog lists them; every capability read, its namespace and why it was chosen |
| `items.ev1` | The catalog searched (ids, names, promises and user stories) for assembly, binding, composition, validation, candidate, projection, simulation, fixture, proposal, wiring and topology: the patterns, per term the rows, the matching rows' ids, namespaces and definition digests with the terms and members that matched, and the API vocabulary (member, set, column and kind names) each term matches |
| `items.ev2` | The details reads: dispositions and statuses, top-level members, sets per document, and per set its rows, columns, the columns that name a contract or a port and those holding contract ids, and its code columns; `contract_role` per role (rows, capabilities, root or other scenario); whether a capability lists one contract under two roles; the chains among the capabilities read (one's non-INPUT contract another's INPUT); each capability's contracts rows |
| `items.ev3` | The scenario reads: dispositions, statuses, members, and per navigation, link, node and edge kind its count, members, id forms, how many ids `?detailId=` can open, code members, label lengths and digest kinds; per capability its status and kinds; and each contract detail read: what the answer and its `detail` hold, whether the body is a JSON Schema, and that schema's structure |
| `items.ev4` | The catalog: rows, namespaces with their counts, whether it is sorted, ids in several namespaces or outside the website's capabilityId pattern, and per member its presence, JSON types, string kinds and lengths, ranges, booleans, distinct values, equality with the capabilityId, its vocabulary (at most 8 codes or identifiers) and a JSON string's member names; the members `circuits` v1 documents, those no row carries and those it does not document |
| `items.ev5` | Per altitude term (circuit domain, circuit assembly, capability circuit, detailed circuits, assembly, altitude): the catalog rows and members stating it, the vocabulary naming it and the CLI's help; the CLI's build and each help invocation's exit code, line count, usage commands and term counts |
| `items.ev6` | OV3: whether it is listed, its details' disposition, its contracts (role, id), and per INPUT contract its navigation item and its JSON Schema's structure (`no-item` when the scenario lists none for it) |
| `answers` | Every answer the client read, in order: operation (query keys only), status, milliseconds, bytes, the contract it was read with, whether it passed and the rules it broke; no answer's shape or content |
| `contracts` | Per contract: answers, passed, failed, and the distinct rules broken |
| `seconds` | How long the whole run took |

A declaration's words (a name, a promise, a user story, an intent, a label, a description) are matched and measured in
the script and never kept: the record holds their presence, kinds and lengths. The values it keeps are the API's
vocabulary (codes, namespaces, a member's values when all are codes or identifiers and there are at most 8),
published capability, contract and navigation ids, and definition digests. A declared contract's schema is kept as
structure (property names, types, bounds, required names, whether it is closed), never its descriptions or examples.

**Its contract.** The table above is the record's contract, `records/compose-evidence` v1
([contracts/records/compose-evidence.schema.json](../../contracts/records/compose-evidence.schema.json)), which the
script validates the record against before it writes it (with `scripts/records/generated/records.js`, never shipped);
a record that violates it is not written, and the script prints the rules it broke and the record. Registering the
first record works as P0.2's does: the commit that adds the first `compose-evidence-<date>.json` also adds its source,
`{"schema": "https://www.sidefx.io/contracts/records/compose-evidence/v1.json", "dir": "docs/records", "match":
"^compose-evidence-[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-[0-9]+)?\\.json$"}`, and adds `manifest-source` to the contract's
enforcement on the `compose-evidence` boundary in `contracts/boundaries.json`.

What the record confirms or corrects goes into the composer plan in place, with the date (its section 12): EV4 into
`circuits` v2's examples, EV2 into section 3.2 and `compose.roles`, EV3 into screen 11, EV5 into sections 3.5 and 6.6,
EV6 into CD9.

## Incident operations evidence: `incident-evidence-<date>[-n].json`

The incident operations plan's first evidence ([incident-operations-plan.md](../incident-operations-plan.md), section
9.2, FE1, FE2 and FE7) and the GCP plan's P0.2(j), written by `scripts/records/incident-evidence.mjs`, run from a
terminal:

```
node scripts/records/incident-evidence.mjs --cli-session
```

It opens the installed CLI's session exactly as the composer evidence does, sends GET reads only through the website's
own client (its fetch refuses any other method), and never signs in or out. What it reads, and the judgments its record
keeps beside the reads, are `scripts/records/incident-evidence.config.json` (contract `records/incident-evidence-config`
v1), validated before anything is read: the catalog (every row, searched for the configuration's terms), then the
details and scenario reads of every capability the configuration names that the catalog lists (the plan's named
capabilities, each row's candidates, the nearest search matches, FE2's flight chain, P0.2(j)'s actions), and every
`?detailId=contract:<pk>` item those scenarios list.

| Member | What it holds |
|---|---|
| `record`, `format`, `recordedAt`, `api`, `website`, `signIn`, `signOut`, `admittedRuns` | As the composer evidence's; `admittedRuns` is 0 |
| `configDigest` | The SHA-256 of the configuration the run read: the judgments are that file's |
| `catalog` | The catalog read: disposition, rows, the answer's digest, namespaces |
| `capabilities` | Every capability the record names: why it was read, whether the catalog lists it, its namespace and definition digest, and its details (status, scenarios, every declared variant, every contracts row with its version, definition and schema digests) |
| `schemas` | Every declared contract read by `?detailId=`: its digest and whether the SHA-256 of the schema as answered is that digest, its dialect, whether it is closed, its required and top-level members (with their code values) and the keywords it uses |
| `fe1` | The nine rows (resolution, candidates with their digests, basis, and whether the resolution holds against the read), the search (terms, rows per term, matches with the members that matched) and one review per match |
| `fe2` | The four answers, each basis with whether the read shows it |
| `fe7` | The configuration's statement from the estate's readable sources, and the census of the declared schemas read: dialects and keywords, each with its state in the sources' table |
| `p02j` | Per declared action: whether its capability is declared, and per input contract the item read, its schema digest and whether it matches |
| `answers`, `contracts`, `seconds` | As the composer evidence's |

A declaration's words are matched and measured in the script and never kept. **Its contract** is `records/incident-evidence`
v1 ([contracts/records/incident-evidence.schema.json](../../contracts/records/incident-evidence.schema.json)),
validated before the record is written. Its source (`docs/records`, `^incident-evidence-<date>[-n].json$`) and the
configuration's were registered with the first record, on the `incident-evidence` boundary. What it settles goes into
the incident operations plan in place, with the date (its section 12): FE1 into 3.5, FE2 into 3.6 and 7.5, FE7 into 7.6.

## Authoring transport qualification: `authoring-transport-<date>[-n].json`

Written by `scripts/records/authoring-transport.mjs` ([authoring-conformance-plan.md](../authoring-conformance-plan.md),
section 6.6: release qualification), by the owner's approval and never by CI. It **admits two OV3 runs** through the
user session the installed SideFX CLI holds (the same custody path as above) and reads them back:

```
node scripts/records/authoring-transport.mjs --cli-session --principal <your SideFX principal id> --yes
```

The requests are the largest the accepted document domain projects (`authoring.projection.outputMaxBytes`): a large
one, and one of quotes and backslashes that the admission's string embedding doubles. Each is built into its delivery by
the website's own `requests.admissionFor` (measured against `authoring.delivery.admissionMaxBytes`), admitted by
`runs.admit` as the payload of `objective-pursuit-request.v1`, and its run's output is read back: the final CALL's input
must be exactly the request admitted. The record (`records/authoring-transport`) holds byte counts, digests,
dispositions and verdicts only, and `qualified` is true only when both cases were forwarded exactly; anything else
leaves transport qualification open, and the exit code is 1.

`docs/records` is a closed directory: every record file needs a contract source in `contracts/manifest.json`, and a
directory source must accept a file, so the source for this record is added in the same commit as its first record
(before then the script's own validation against `records/authoring-transport` is its enforcement):

```json
{ "schema": "https://www.sidefx.io/contracts/records/authoring-transport/v1.json", "dir": "docs/records", "match": "^authoring-transport-[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-[0-9]+)?\.json$", "description": "The authoring transport's release qualification (plan 6.6), one dated record per authorized run of scripts/records/authoring-transport.mjs: byte counts, digests and verdicts, never content." }
```

with `manifest-source` added to the boundary `authoring-transport-qualification` in `contracts/boundaries.json`.
