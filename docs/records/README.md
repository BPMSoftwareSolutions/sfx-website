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
