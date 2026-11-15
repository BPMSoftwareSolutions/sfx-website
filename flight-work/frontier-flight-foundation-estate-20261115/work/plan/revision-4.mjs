// Planning for revision 4 of the estate flight: the review document's status, section 3 discoveries E8-E11 and steps 1-2
// rewritten for the C# declaration, and the recorder configuration. Run once before record-plan.mjs.
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const p = new URL('flight-plan-review.md', root);
let s = fs.readFileSync(p, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error(`missing: ${a.slice(0, 90)}`); s = s.replace(a, () => b); };
rep(/^\*\*Status: revision 3 recorded;[^\n]*\*\*$/m.exec(s)[0], '**Status: revision 4 recorded for execution. Revision 3 declared the composer for Node through to the profile schema boundary; the runtime answered on the C# kernel. Revision 4 declares it through C#, as the owner directed.**');
rep(/\| Recorded revision \| \*\*3\*\*[^\n]*\n/.exec(s)[0], '| Recorded revision | **4** (pending) |\n');
rep(/\| Recorded digest \| `b62b4e1f[^\n]*\n/.exec(s)[0], '| Recorded digest | pending |\n');
rep(/\| Brief digest \| `sha256:6eac4a12[^\n]*\n/.exec(s)[0], '| Brief digest | pending |\n');
rep('| Previous revisions | 2, digest', '| Previous revisions | 3, digest `b62b4e1f5f28a8ddcadc94cabf848522a9fd85a4aa252f43410b2d971179d251`, recording `80d5556d-66e9-4a5a-90ba-3ddd4435e2cb` (step 1, and step 2 through its ninth request); 2, digest');
rep('**Revision 3: the plan is deterministic.**', "**Revision 4: through C#.** Under revision 3 the Node declarations committed at their planned digests, and the first composition answered `PROVIDER_LANGUAGE_UNAVAILABLE` on the C# kernel (section 3, E8). The owner directed: \"Declare it through C#. I'm not accepting any blockers right now.\" Revision 4 adds the C# program to the same DEPENDENCY, in the estate's proven shape for running Node from C# (E9–E11). It declares the program's mechanic, PROVIDER and runner binding, and binds `compose-flight-plan` to them. Every request is bound by its input digest, and the exact process was proven locally before recording.\n\n**Revision 3: the plan is deterministic.**");
rep('| Estate composer | The section 4 step 2 requests, built by `work/declare-estate-composer/build.mjs` from the release: DEPENDENCY `sidefx:dependencies/sfx-flight-foundation`, mechanic `compose-flight-plan-port.v1` (projection target `node`), PROVIDER `sfx-flight-foundation-compose` (`sda-provider-profile.v2`, a Node profile: module `sfx-flight-foundation`, export `composeRequest`, the release context fixed), its runner entry and overlay on `run-declared-graph-execute`, and the capability `compose-flight-plan` |',
  '| Estate composer | The section 4 step 2 requests, built by `work/declare-estate-composer/build-csharp.mjs` from the release:\n- the DEPENDENCY `sidefx:dependencies/sfx-flight-foundation`, revised so its `compose` operation carries a `csharp` program beside the declared `node` program;\n- mechanic `compose-flight-plan-csharp-port.v1` (projection target `csharp`);\n- PROVIDER `sfx-flight-foundation-compose-csharp` (`sda-provider-profile.v2`, a C# profile over `System.Diagnostics.Process`) and its runner entry and overlay on `run-declared-graph-execute`;\n- `compose-flight-plan` declared again, with its compose port bound to them.\n\nThe C# program starts `node -e <bootstrap>` (3,647 characters). It writes the release modules on standard input (gzipped JSON of the committed blobs, base64, payload `sha256:8158d5ca1c64f67683e25f77d540a0447825859fe10e2870638f03ccc3abf049`), followed by the request. The bootstrap checks every module against its release digest, materializes the modules in a fresh temporary directory, imports `composeRequest` and prints its answer. The revision 3 Node declarations stay declared through to the profile schema boundary |');
rep("| E7 | A grant on the declared-change envelope applies to SQL engineering sources only. This binding installs no SQL, so it carries no grant | the composition promotion flight's deviation D5 |",
  "| E7 | A grant on the declared-change envelope applies to SQL engineering sources only. This binding installs no SQL, so it carries no grant | the composition promotion flight's deviation D5 |\n" +
  "| E8 | Under revision 3, the eight Node declarations committed at their planned digests: DEPENDENCY `3c659ecf…`, PROVIDER `8cefdae7…`, DSL `9850a464…`, document `sha256:86511ba4…`. The first composition answered `PROVIDER_LANGUAGE_UNAVAILABLE: 'sfx-flight-foundation-compose' is declared for 'node', not 'csharp'` | runs `0439c156-c1b7-8556-e1cb-fb1cab2dd2f4`, `9ce96fde-9d61-cde1-64e6-5e6b048e2686`, `357d3425-08da-a012-aca6-28741c273be0`, `763fdb43-abd6-3a86-b9c3-f14ab92e9585`, `9810ffb6-d9cb-a021-dde4-f2ca9eeeaf13`, `773b2ef8-9485-264b-c9ca-7c662eebdce9`, `3046d13b-e974-a8eb-bd26-93a355a33cd3`, `06a1bac1-71c9-a1f2-2818-a5372094c2ac`; `3fa28fa8-08dc-b3bd-56a5-7dad55a8d05d` |\n" +
  '| E9 | The estate runs Node from the C# kernel in a proven shape: `brotli-codec` and `tree-sitter-*`. Their programs set `FileName` to `node`, pass `-e <script>`, redirect standard input and output, write and close standard input, read standard output to the end, wait for exit, and return `json-text`. Each declares "the Node.js runtime (node) on the host PATH" as its host dependency. No declaration uses `GZipStream` or `TarReader`, so Node is not downloaded | runs `e596a9f3-db51-13ae-f670-c4073fed97a1`, `92cc728c-53e8-0313-08b3-2d832d339b0e`, `0c0cadc9-44da-db67-1fb5-86c311b5f91f` |\n' +
  '| E10 | The program interpreter passes enums as integer literals and converts a base64 JSON string to bytes where a .NET parameter takes bytes. Disposal goes through `release`, and asynchronous calls take `await` | runs `9bc8110f-4e94-5c02-8497-749c5017645b`, `7c443f2c-352a-87ee-45f9-d0ee2b6fec70` (`opentofu-cli` `acquire`) |\n' +
  "| E11 | The exact C# process (`node -e <bootstrap>`, standard input the payload, a newline and the request), run locally on Node 20.19.0, answers the primary proof mission with the DR tool's answer, `sha256:5dc04646ae98aedf97cfbb612919f7dcf7741db415d58bddc4c404a419d7aa5b` | local, before recording |");
const s1 = s.indexOf('### Step 1 — pin-revision');
const s3 = s.indexOf('### Step 3 — prove-primary-flight');
s = `${s.slice(0, s1)}### Step 1 — pin-revision

**Inputs:** the authorized revision 4 of this plan, the authenticated session, revision 3's recording.

1. Read this revision, verify its digest, obtain approval and begin its recording.
2. Close revision 3's recording with its actual results: step 1 done; step 2's eight Node declarations committed, and its ninth request answered \`PROVIDER_LANGUAGE_UNAVAILABLE\`; superseded by revision 4.
3. Recompute the release document from the commit and verify its digest equals section 2.

**Output and acceptance:** revision 3 is closed, and the release digest equals section 2.

### Step 2 — declare-estate-composer

**Inputs:** step 1 and the requests below, rebuilt by \`build-csharp.mjs requests\` and checked equal to these input digests before any is applied.

| Order | Request | Capability | Input digest | Acceptance |
|---|---|---|---|---|
| 1 | DEPENDENCY \`sfx-flight-foundation\` revised with the csharp program (definition digest \`7f292271bc807620f8e73082eb1b969c02e75d948294e4933c20ebf46fc93d02\`) | \`model-declare-semantic-object\` | \`sha256:96e4dca2ddf1d5aa2870ed7cf53402bf83ea1d46acf63700d523269c1e22084a\` | \`$.status\` COMMITTED |
| 2 | mechanic \`compose-flight-plan-csharp-port.v1\` | \`model-declare-platform-capability\` | \`sha256:7be1c58bb7865b6ed647335dc36e416efe25b78ff6b6cf89956084fc769cea03\` | \`$.status\` COMMITTED |
| 3 | PROVIDER \`sfx-flight-foundation-compose-csharp\` (definition digest \`f7f37dbe71be453eff4cac38f90077b8c90fec6f63bb6c459624930817d71d01\`, profile \`sha256:7298c3ccbff9175eb7bfa0818ba6eb591872a848204e4a83f4e149eeede3fb93\`) | \`model-declare-provider-identity\` | \`sha256:29e682254d11a230b03d3a4c9907a9a082fdf9ff70d0abe760beb106690594eb\` | \`$.status\` COMMITTED |
| 4 | runner entry and overlay | \`model-declare-port-provider-binding\` | \`sha256:19b470e7ad28baa7143f4d67a028868df74cef171de462c8cb40f333a7978511\` | \`$.status\` COMMITTED |
| 5 | compile the DSL (DSL \`sha256:17fcffa5ba92334d90a75b94881c4e939d9d9d6c57f87b5e7ff6d32b4768e9cc\`) | \`compile-capability-dsl\` | \`sha256:2f9c9b84bf4091307bf84ee859af5dc5f6f42697ac735795c85d3687cde9df7e\` | \`$.status\` COMPILED, no diagnostics |
| 6 | declare \`compose-flight-plan\` again | \`apply-declared-change\` (\`capability-from-dsl\`) | \`sha256:cc33e1b618e6b4cd19c5f07a9ae7d585ccac3f4415294ef3cdced0090b0611a7\` | \`$.disposition\` COMMITTED |
| 7 | variants COMPOSED, REFUSED (success), UNAVAILABLE (failure) | \`model-reconcile-scenario-variants\` | \`sha256:5c2d651e93fa98d278aa6186f7f1d5599963b62e65769c7d8c83f10b89bb1ef6\` | \`$.status\` COMMITTED |
| 8 | read the declaration back | \`read-declared-capability-document\` | \`sha256:c863fee8e3d72c864ccadaa887925c871a5a38977d582d38f15fa41b5906c3ca\` | \`$.documentInstalled\` true, bound to \`compose-flight-plan-csharp-port.v1\` |
| 9 | compose the primary proof mission | \`compose-flight-plan\` | \`{mission}\` of section 2 | \`$.status\` COMPOSED and canonical \`$.answer\` equal to \`sha256:5dc04646ae98aedf97cfbb612919f7dcf7741db415d58bddc4c404a419d7aa5b\`. A named runtime refusal is the step's actual state |

**Output and acceptance:** every request meets its acceptance, and the estate's first composition is byte-identical to the DR tool's.

${s.slice(s3)}`;
fs.writeFileSync(p, s);
const c = new URL('work/plan/plan.json', root);
const j = JSON.parse(fs.readFileSync(c, 'utf8'));
j.authorization = 'Recorded for the owner as the successor of revision 3, declaring the composer through C# as the owner directed. Approval of this revision authorizes its steps, including the exact declaration requests of step 2, the engineering change to the review, the proof records, the proof flight and the push it names.';
j.supersedes = { revision: 3, planDigest: 'b62b4e1f5f28a8ddcadc94cabf848522a9fd85a4aa252f43410b2d971179d251', flightRecordingId: '80d5556d-66e9-4a5a-90ba-3ddd4435e2cb' };
fs.writeFileSync(c, `${JSON.stringify(j, null, 2)}\n`);
console.log('revision 4 written');
