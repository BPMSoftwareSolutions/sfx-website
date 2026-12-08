# SideFX Coding Agent

## Design decision

Open a conversation. Give the engineer a prompt. Let them ask anything.

This direction supersedes the earlier multi-pane Coding Agent Workbench proposal. Remove its permanent work tree, stage tabs, inspector, matrix, learning screen and recovery screen from the agent's default layout. Preserve their useful capabilities behind the relevant conversation entries or existing SideFX destinations. The engineer controls every expansion.

The agent can traverse the entire architecture during one turn. The person stays in the same conversation.

## Build on the existing website

Use the signed-in Workbench conversation as the host. Keep its navigation, thread width, typography, spacing, user message, SideFX emblem, activity indication, composer, attachment affordance and send behavior. Use existing CSS and component states. No separate design system, brand treatment, landing dashboard or mandatory setup.

Reviewed [sfx-website at 9927b46c](https://github.com/BPMSoftwareSolutions/sfx-website/tree/9927b46c8469ad1f14b4f7fec55df93cddab9ebf).

| Use | Repository source |
|---|---|
| Shell and conversation | src/views/workbench/shell.js and conversation.js |
| User and agent messages | src/views/workbench/turns.js |
| Composer | src/views/workbench/composer.js |
| Emblem and icons | src/views/workbench/art.js and icons.js |
| Existing visual rules | public/css/site.css and public/css/workbench.css |
| Deep inspection and authoring | designs/circuit-maintenance, especially agentview.js, the circuit drawing, declaration, provider, experience and SEJ editors |

The standalone prototype embeds the two source stylesheets and Inter font for offline review. Small layout rules adapt the existing disclosures and composer. In the repository, use shared assets and renderers directly. Keep additional design work inside designs/coding-agent/. The production build integrates with the existing Workbench.

## What the person sees

**Idle.** A normal chat input. They can ask about architecture, paste a description from ChatGPT, provide JSON, investigate an error, request a change or continue an earlier conversation. A question can end with an answer. No capability selection, blueprint wizard or compulsory build.

**Working.** A single assistant turn grows below the prompt. The agent states what it is doing in plain language. A small activity indicator, current operation and elapsed time show that work is continuing. Update the current line in place. Keep meaningful completed actions as compact expandable lines. Group repetitive reads or checks with a count. Preserve every underlying occurrence. Avoid a message for every internal transition.

**Difficulty.** Explain the actual discrepancy and the next action in one or two sentences. Show attempts, observations, agent-provided rationale and corrections on demand. Attribute conclusions to the agent. Surface evidence independently. If a provider has yet to respond, show the pending request and last observation. A claim of blockage needs a matching record. An interrupted connection is its own state.

**Decision.** Ask inline when an engineering choice changes the intended behavior or an approval is due. Name the consequence. Let the engineer reply naturally or act on a compact approval tied to the exact revision. Routine inference, discovery, checks and repairs proceed without a tour through screens.

**Finished.** Say what changed, what was checked and what remains unresolved. Leave the composer ready. The person can ask “Why?”, “Show me the circuit”, “Run it on Python”, “Use the other provider” or “Keep one on the shelf.” Resolve references against the conversation and selected occurrence. An explicit request to show something counts as user-driven expansion.

## Example of one running turn

> **Engineer** — Can you build a pickup availability check using our inventory reader?
>
> **SideFX** — I’ll check what the inventory reader returns and how it represents missing stock.
>
> › Found read-store-inventory
>
> › Created assess-pickup-availability
>
> › Checked 5 examples · 1 failed
>
> The exact-fit check failed. One unit remained and the customer requested one. My comparison rejected equality. I’m correcting it.
>
> › Edited assess-pickup-availability · outcome selection
>
> Checking the revised examples…

Later the turn gains a collapsed customer preview, the check results and a short answer. Nothing opens automatically. This transcript is the main demonstration. Pause the narration to let the viewer see the engineer open an earlier edit while the agent continues.

## The declarative advantage

An ordinary coding harness lets an engineer expand an edited filename. SideFX lets the engineer expand the named semantic object that changed. The first click answers the most immediate question. Further clicks follow relationships without a fixed depth.

| Compact entry | First expansion | Further inspection |
|---|---|---|
| Answer or explanation | Supporting observation or cited passage | Source, interpretation, alternatives, evidence |
| Searched the catalogue | Query and candidates | Contracts, matching rationale, reuse and gaps |
| Created capability | Obligation and authored elements | Feature, scenarios, circuit, whole declaration |
| Edited outcome selection | Exact before and after | SEJ pointer, expression tree, operands, affected examples |
| Changed provider | Binding and changed pins | Contract, host authority, effect, request and receipt |
| Checked examples | Expected and observed results | Failing input, first divergence, repair and rerun |
| Built pickup message | Small rendered component | Full experience, field bindings, originating values |
| Resolved declaration | Per-kernel observations | Source digest, profile, vectors, effects and receipts |
| Ran capability | Outcome and execution identity | Historical circuit, individual events, full Run Analysis |

Render only the requested depth. Keep the exact revision attached to each message forever. An edit made later cannot change what an earlier expansion shows. Use actual declarative data to draw the selected visualization. Reuse Circuit Maintenance for detailed editing and Run Analysis for investigation. Returning restores the exact thread, expanded elements, selection, scroll anchor and unsent text.

## Interaction contract during generation

- Authoring and viewing have independent state. Expanding, collapsing, copying, scrolling, resizing or opening another destination never suspends, restarts, approves or cancels work.
- Follow new content while the person is at the live end. When they inspect earlier work, preserve the visible anchor, selection, focus and open disclosures. Offer a quiet return-to-latest action. Never snap back automatically.
- Keep the composer usable throughout. Distinguish steering the current assignment from queuing a follow-up. Preserve the message and show when the agent incorporates it. Stop targets the active turn. Distinguish a requested stop from confirmed termination. Resume from the observed checkpoint.
- Stream stable turn and occurrence IDs with ordered updates. Reconnect from the last cursor, deduplicate repeats, recover gaps and preserve drafts. Returning to a background conversation resumes observation of the same work.
- Use native disclosure and keyboard behavior, clear accessible names, visible focus, reduced motion and a restrained live region. Do not announce an elapsed timer every second. On phones the same conversation remains usable. Large visualizations can fill the display only on request.
- Keep playback controls on the design review surface. Keep model, harness, environment and target selection reachable through existing controls. No permanent diagnostics strip or simulated thought panel.

## Underlying authoring behavior

Carry forward the full Circuit Maintenance agent loop. Read the request, discover reuse, settle material ambiguity, author the feature, blueprint, contracts, providers, scenarios, SEJ, checks and experience as needed. Validate each proposal and the artifact it produces. Feed precise findings back into the same station until resolved or progress stops. Record every attempt, including unsuccessful ones.

The agent and harness remain replaceable. The API capability catalogue authors whole declarations and governs operations. Consumer estate storage remains independent. Language kernels resolve the admitted semantics. Keep capability-specific decisions in declarations. Java, Node, Python and C# are the current targets for this design. Rust is planned. Show independent target evidence when available.

A completed capability remains usable after the authoring conversation ends. A subsequent change can be made in an ordinary follow-up. Preserve its lineage. Training records and legacy recovery enter through normal prompts and contextual actions. Neither requires another permanent chat panel.

## Repository design acceptance

1. Start with an unrelated engineering question. Answer it without creating an assignment or forcing capability selection.
2. Replay the existing dividend authoring scene as one conversation. Preserve every agent turn, provider decision, repair, approval, experience change and resulting invocation. Keep the visualizations closed until requested.
3. Reproduce the pickup failure. Expand the earlier SEJ edit during the rerun. Confirm that later events arrive, the old revision stays intact and the engineer's viewport remains still.
4. Expand only the customer preview. Follow a displayed value to its binding and recorded source. Close it and continue typing without losing a draft.
5. Correct a requirement mid-turn. Distinguish the acknowledged change from work already completed. Compare revisions through the edited object.
6. Ask why an invocation was blocked. Follow the claimed evidence into Run Analysis and return to the same position. Preserve contradictory or missing evidence explicitly.
7. Test stop, reconnect, queued follow-up, background work, keyboard navigation, mobile width and restoration. Assert that the number of automatically opened details is zero.
8. Run the entire demonstration with every detail closed. An engineer must still understand the request, progress, difficulty, correction and result.

Pin scene data, view contracts and rendered observations under repository conventions. Record missing platform operations as needs. Simulate design scenes. Reserve independent live verification for the build. The offline study demonstrates the interaction with scripted replies, a small local SEJ evaluator and sample evidence. General inference, real publication, live kernels, full destination routing and production session recovery belong to the integrated experience.
