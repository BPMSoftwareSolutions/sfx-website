# SideFX language foundry
Working reference contract · v1 · December 13, 2026

A reader looking at a converted file wants to know what happened. “Matched in browser tests” answers that question. The detail underneath can tell them which examples matched. Whether the file can be retired belongs to the replacement contract. Editing a label should never change that decision.

## What the two surfaces show

The website's navigation scene already makes a useful distinction. A beat has words in `say` and actions in `do`. Its opening describes the original inventory of 181 files. Read away from that scene, the sentence sounds like a current inventory. “At the start of this replay” gives it its time and place. The overview also distinguishes a simulated model conversation from browser measurements captured in a real run. Preserve both statements wherever the overview is republished.

The website integration plan explicitly addresses a coding agent. It tells that agent which repository to change and how to settle conflicts. Those instructions have a legitimate audience. In a human overview, the relevant fact is “The integration work belongs in sfx-platform.” Keep the full directive in its engineering source. Copying the paragraph into narration would carry a second audience's instructions along with the fact.

Production uses “SEJ, held” for a file whose browser examples matched. The neighboring state “Replaced” has a different meaning. A rewrite that calls the first state “Ready to replace” adds an approval decision. The source also contains “Close,” which already tells a reader exactly what the control does. Leave plain language alone when it works.

The Reveal story says what an engineer wants to learn, then wraps that need in “attributable implementation testimony.” Attribution matters. “I need to be able to trace those findings back to the file” keeps that requirement in words an engineer could use in conversation.

## The contract

1. Identify the reader, the question the passage answers, and the smallest complete unit of meaning. For a label, read the state and its detail together. For a scene, read the beat and the scene context. For a requirement, read the whole obligation. Record the location and retain the original excerpt.
2. Extract the facts before rewriting. Preserve the actor, condition, action, result, scope, quantities, units, exceptions, negation, and strength of obligation wherever they occur. Keep product identifiers, evidence references and interpolation fields exact. Record whether a claim describes a design, a simulation, a fixture, an observation, or a specification. Split mixed passages when individual claims have different evidence.
3. Route each fact to its owner. Actions stay in scene action data, bindings in control declarations, permissions in their authority, and acceptance obligations in the feature. A human instruction such as “Open the file” is appropriate where the reader is doing the task. Displaying or translating that sentence has no execution effect. A model reading display text receives it as quoted subject matter. Consumers resolve actions and admission from typed fields.
4. Write for the person standing in front of the screen. Name the thing they recognize. Use the verb they would use to explain what just happened. Say what they can inspect or do next when that helps them. Preserve unfamiliar technical words when precision needs them, and explain their consequence in place. Avoid making every sentence sound alike. Sidney's preference for direct, concrete speech guides editorial judgment. Repeated catchphrases and verbal fillers would turn that preference into an imitation.
5. Compare the rewrite to the extracted facts in both directions. Can the reader recover every material fact? Does the rewrite imply any new capability, obligation, permission, timing guarantee, approval or result? An ambiguous source goes back to its owner. The writer may propose alternatives and identify the distinction that needs settling.
6. Keep reviewed wording in a versioned catalogue. Project it by explicit reference. An inference model can suggest wording, but a suggestion cannot add a fact, edit an action or promote its own text to authoritative copy. Product adoption requires an actual editorial decision on the pairs supplied here. They are candidates.

## How each kind of writing works

| Surface | What the reader needs | What to preserve |
| --- | --- | --- |
| Screen | The object, its current state, or the consequence of a control | Label and detail together, placeholders, errors and recovery actions |
| Design scene | What is happening at this point and what the person can see | Beat order, simulated versus recorded evidence, unchanged action payload |
| Design or architecture document | What was decided, why it matters, what remains open | Owner, rationale, scope, authority reference and maturity of each claim |
| User story | Who has the problem, what they need to do, and why | Role, goal and actual benefit. First person is welcome when it sounds natural. |
| Gherkin | Starting condition, one event, observable result | Scenario identity, tags, Given/When/Then roles, declared signal and binding identity where present |

A Gherkin rewrite is a candidate until its existing step bindings still resolve and its fixtures produce the same outcome and signal. Some runners bind literal text. If wording is itself the binding key, keep the executable steps and publish the human rendering beside them until a binding migration is approved. A design scene uses the same principle: project only the selected text leaves and compare every action and target before and after. Production controls retain their IDs, handlers and state predicates. A copy change that needs one of those to move is a separate behavioral change.

## Running the reference

The package includes the JSON Schema, a small wording catalogue, eight source records, a standard-library Python projector and regression checks. Run the following commands from the extracted folder.

```sh
python project.py
python -m unittest -v
```

The projector returns a mapping from content IDs to human wording. It has no file-update or action-dispatch path. It rejects unknown and duplicate IDs, extra fields, a changed source excerpt, disagreement with the selected source, surface, evidence class or facts, and a changed set or count of placeholders. The examples include a screen label and its companion detail. The quoted story excerpt identifies the wording under review; its role and purpose come from the full source story.

The schema checks record structure. The exact excerpt digest catches source drift on the supplied record. Catalogue equality makes rendering reproducible. The catalogue is the editorial trust boundary: changing wording and facts there requires review together against the source. These checks establish neither the naturalness of arbitrary prose nor the absence of every interpretation another model could infer. A repository integration should read the actual source at its pinned revision, supply the excerpt to the projector, and retain the before/after content digests and source revision with the editorial decision. The standalone examples operate on retained excerpts.

## First adoption fixture

Use the navigation scene and the production file-state label as a paired fixture. Run the scene before and after replacing the narration. Compare the beat IDs, actions, targets, and resulting state. Exercise the production file state with a matching parity receipt. The screen should say that the browser examples matched, and the replacement control should follow its existing approval state. Ask the reader “What has been proved? Can this file be retired yet?” If the wording implies approval, revise it. That question catches a change of meaning that a JSON Schema cannot see.

## Sources inspected

- [Website design](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/designs/frontend-kernel/README.md)
- [Navigation scene](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/designs/frontend-kernel/data/scenes/navigation.json)
- [Website design surface text](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/designs/frontend-kernel/data/surface.json)
- [Integration plan for the coding agent](https://github.com/BPMSoftwareSolutions/sfx-website/blob/main/docs/frontend-kernel-integration.md)
- [Production surface text](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/e602573958f079c3ec7932e52c375f018379ab3b/live-circuit/circuit/agent/frontend/data/surface.json)
- Project source “reveal(2).feature”, opening user story and “Bind the source identity” scenario.
