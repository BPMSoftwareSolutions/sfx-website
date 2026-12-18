# Capability, query and command in the designs, 2026-12-18

**A dated decision record, written for sfx-platform's agent.** It answers sfx-platform's design request of 2026-12-18, *Say capability, query and command as the product contract does* (its `docs/request-capability-vocabulary-design-2026-12-18.md`, which read the designs at sfx-website `bcf2ad57`). It follows [catalogue-contract-2026-12-17.md](catalogue-contract-2026-12-17.md), which stays as written.

## Adopt from

Adopt from the sfx-website commit that adds this record: `git log -1 --format=%H -- docs/capability-vocabulary-2026-12-18.md` names it. Take each design's words at that revision into each page's own data and tests, as its integration plan says ([API catalogue maintenance](api-catalogue-maintenance-integration.md), [the coding agent](coding-agent-integration.md)). Every change named here is made in sfx-platform. Nothing in sfx-platform reads sfx-website.

## What was asked

Bring the words of the designs sfx-platform adopts into line with the product contract's vocabulary. An entry the API catalogue serves is a capability, and *command* names only an operation's intent. The request left four decisions to the API catalogue maintenance design, and named changes in the coding agent, frontend kernel, application parity and circuit maintenance designs.

## What was decided

1. **The catalogue capability and the capability it calls.** Every entry the API catalogue serves is a capability. Where the estate's capabilities share the screen it is the *catalogue capability*, and what it calls (the estate's, or one authored for it) is *the capability it calls*. A route is an operation of its capability: a consumer's how line reads "GET /conversations, an operation of list-agent-conversations (query · synchronous · transient · response), answering from …". *Command* stays for an operation's intent (Publish, Activate, Roll back, sending a message, stopping a turn) and for the interface's own actions: the SQL view's "Commands completed successfully", its keys and menus, the dock's commands and the shell's.
2. **New capability.** The top bar's button is *New capability*; its editor is *A new capability*, its field *Capability*, its button *Add the capability*.
3. **Every route shows its operation.** The design's `data/kinds.json` `operations` holds the product contract's four characteristics for its three operations:

   | Operation | When | Intent · mode · history · result |
   | --- | --- | --- |
   | Synchronous query | a GET on a declared route | query · synchronous · transient · response (or stream) |
   | Synchronous command | a POST on a declared route | command · synchronous · transient · response |
   | Asynchronous invocation | no route of its own: `POST /runs` naming the capability | command · asynchronous · durable · retrieval |

   `js/model.js` `operationOf` reads a route's by its method (`operations.byMethod`; `operations.none` for a capability with no route), and the characteristics are drawn wherever a route is: the capability's *Operation* tile and its popup, a draft's and an active capability's route in Publishing, and a consumer's how line. A route that answers as a stream says so on its record (`result: stream`: follow-agent-conversations). The index's route records hold only a method and a path, so the design lists a need in `data/publishing.json` `exception` (`operations`): the index declares each route's operation with its four characteristics, as the capability catalogue contract's `operations` already does.
4. **Read again reads.** It re-reads the pointer, the index, the outlines the page lacks and the receipts as synchronous queries, and admits no run. It replaces today's Read again, a run of the publisher's `read` operation (`f7c50fdd`, 25.2 s, nothing written). That run stays the measured floor of every publisher operation, and every word that draws it names it as today's Read again run. The design draws no action of its own for the publisher's read: what that run's receipt reports (the pointer and what the active generation holds) is what the page's queries answer. This matches the binding, which gives the page only Publish, Activate and Roll back to act with, and the correction sfx-platform plans for its contract's paragraph on Read again.
5. **The coding agent's needs.** Each of the thirteen needs of kind `command` in `designs/coding-agent/data/needs.json` carries its `operation`: the three conversation reads are synchronous queries (`follow-agent-conversations` a stream), and the ten others command · asynchronous · durable · retrieval. The design confirms the runs that read or run code (`read-code-into-circuit`, `read-repository-into-circuits`, `run-code-on-examples`, `run-application-on-examples`): each changes no domain state, and submitting each is still a command. Its review page draws each need's operation, and its README's table is *The capabilities the app calls*, by capability, operation and characteristics.
6. **The frontend kernel, application parity and circuit maintenance designs.** Their words say capability where they meant the catalogue's entries: the frontend kernel's catalogue (*The capabilities, as their SEJ*), the parity design's README (New capability; Read again reads), and circuit maintenance's sweep reading (the catalogue's kept capabilities).

## What keeps its name

Every identifier: data keys (`commands`, `command`, `bytesPerCommand`), kind and shape values (`"kind": "command"`, `"shape": "command"`), hook targets (`cmd:`, `command:`, `top:new`), view IDs, file and folder names (`data/commands/<id>.json`), routes and capability IDs. Renaming one is a separate change, made together with everything that reads it. The frontend kernel's `data/sej-files/` and `data/inspections/`, and the parity design's readings of today's apps, are readings of sfx-platform's code and change only when it is read again. Quotations of sfx-platform's records and of the owner stay word for word.

## What sfx-platform's tests hold

The words come from each design's data, so a page drawn from it says capability where the design does. The API catalogue design's check now also holds that every route it draws shows its operation: each method has an operation kind, a capability with no route has one, and the words fill whole for every route of the catalogue, its bootstrap and its consumer.
