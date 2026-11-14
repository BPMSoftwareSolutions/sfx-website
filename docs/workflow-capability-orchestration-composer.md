This is going to be a fantastic addition to the OV3 Workbench. And the architecture we've already established in SideFX gives us a substantial advantage: we don't need to invent a separate workflow engine just to make visual composition possible.

I located and reviewed your private [BPMSoftwareSolutions/sfx-website](https://github.com/BPMSoftwareSolutions/sfx-website?utm_source=chatgpt.com) repository. The progress is substantial. The workbench already has conversations, objective approval, OV3 run admission, execution observation, declared services, project boards, outcome views, and evidence review.

The important distinction is that we're now moving from invoking individual capabilities to authoring networks of capabilities through a visual and conversational experience.

I'd call this new workbench surface the SideFX Capability Composer.

And there's one architectural principle I'd establish immediately:

> The canvas is not the workflow engine. The canvas is an interactive projection of a governed capability composition that SideFX can validate, simulate, admit, execute, and observe.

That preserves your Scenario-Driven Architecture while giving users the freedom to compose visually or instruct an agent to compose on their behalf.

## 1. The existing architecture already has the right abstraction

I found something particularly useful in your [SideFX observation-altitudes architecture](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/87e8174bda7cc8de64edb9589e579880bc1ad544/docs/observation-altitudes.md?utm_source=chatgpt.com).

You've already established the distinction between these levels:

OA1 · Circuit Domain

Financial Services, AI, Cloud Infrastructure, Operations

OA2 · Circuit Assembly

Multiple capability circuits connected through the semantic backplane

OA3 · Capability Circuit

One capability, its canonical blueprint, scenarios and contracts

OA4–OA8 · Detailed circuits

Scenario network, execution authority, mechanics and physical providers

The Composer is primarily an OA2 authoring experience.

That's important. We shouldn't create another graph vocabulary when SideFX already has Circuit Assemblies and typed semantic backplane relationships.

The distinction is:

| Concept                | Responsibility                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------ |
| Capability composition | Which capabilities participate and how their products satisfy other inputs                 |
| Workflow composition   | How a particular declared sequence or route progresses toward an outcome                   |
| Orchestration          | The governed coordination of execution, convergence, waits, retries, approval and recovery |
| Visual layout          | Where the user places the cards and connectors on the screen                               |

These can be different views and editing operations over the same underlying authority rather than different workflow engines.

## 2. What the OV3 Composer should look like

I'd make it a new workbench mode alongside your existing conversation and network experiences.

## Capability Composer

Illustrative OV3 Workbench layout

Draft

Capability catalog

Search across the estate

AI & Models

Data & Analytics

Cloud Providers

Execution & Delivery

Assembly canvas

Retrieve evidence

Capability A

Analyze evidence

Capability B

Deliver result

Capability C

OV3 Composer Assistant

"Move evidence collection into parallel branches, then converge before analysis."

Proposed graph change · awaiting validation

Inspect semantic changes

Review before admission

The actual layout should give the canvas most of the screen, with collapsible catalog and inspector panels and a resizable OV3 chat panel.

### What happens when someone drags a capability?

Consider a user dragging `generate-executive-financial-report` onto the canvas.

SideFX resolves its actual declared capability identity and revision, then presents its available inputs, products, contract references, outcome variants and admission status.

When the user draws a connector from another capability, the system evaluates whether the producer's output can satisfy that consumer's input contract.

If they are compatible, the edge becomes a candidate binding.

If they're incompatible, the canvas explains why. It might propose an existing transformation capability or identify a missing contract relationship, but it must not silently invent a conversion.

That is how drag-and-drop becomes meaningful architectural authoring rather than drawing arbitrary lines.

## 3. A concrete composition

Imagine a financial-analysis assembly, using illustrative capability responsibilities:

\#chatgpt-mermaid-\_r_3f3\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_3f3\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_3f3\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_3f3\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_3f3\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_3f3\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_3f3\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_3f3\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_3f3\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_3f3\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_3f3\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_3f3\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_3f3\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_3f3\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-\_r_3f3\_ p{margin:0;}#chatgpt-mermaid-\_r_3f3\_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_3f3\_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_3f3\_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_3f3\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_3f3\_ .label text,#chatgpt-mermaid-\_r_3f3\_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_3f3\_ .node rect,#chatgpt-mermaid-\_r_3f3\_ .node circle,#chatgpt-mermaid-\_r_3f3\_ .node ellipse,#chatgpt-mermaid-\_r_3f3\_ .node polygon,#chatgpt-mermaid-\_r_3f3\_ .node path{fill:rgb(19, 33, 54);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-\_r_3f3\_ .rough-node .label text,#chatgpt-mermaid-\_r_3f3\_ .node .label text,#chatgpt-mermaid-\_r_3f3\_ .image-shape .label,#chatgpt-mermaid-\_r_3f3\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_3f3\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_3f3\_ .rough-node .label,#chatgpt-mermaid-\_r_3f3\_ .node .label,#chatgpt-mermaid-\_r_3f3\_ .image-shape .label,#chatgpt-mermaid-\_r_3f3\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_3f3\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_3f3\_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_3f3\_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_3f3\_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-\_r_3f3\_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-\_r_3f3\_ .edgeLabel{background-color:rgb(14, 14, 14);text-align:center;}#chatgpt-mermaid-\_r_3f3\_ .edgeLabel p{background-color:rgb(14, 14, 14);}#chatgpt-mermaid-\_r_3f3\_ .edgeLabel rect{opacity:0.5;background-color:rgb(14, 14, 14);fill:rgb(14, 14, 14);}#chatgpt-mermaid-\_r_3f3\_ .labelBkg{background-color:rgba(14, 14, 14, 0.5);}#chatgpt-mermaid-\_r_3f3\_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-\_r_3f3\_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_3f3\_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_3f3\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_3f3\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_3f3\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_3f3\_ .icon-shape,#chatgpt-mermaid-\_r_3f3\_ .image-shape{background-color:rgb(14, 14, 14);text-align:center;}#chatgpt-mermaid-\_r_3f3\_ .icon-shape p,#chatgpt-mermaid-\_r_3f3\_ .image-shape p{background-color:rgb(14, 14, 14);padding:2px;}#chatgpt-mermaid-\_r_3f3\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_3f3\_ .image-shape .label rect{opacity:0.5;background-color:rgb(14, 14, 14);fill:rgb(14, 14, 14);}#chatgpt-mermaid-\_r_3f3\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_3f3\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_3f3\_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_3f3\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_3f3\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_3f3\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_3f3\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_3f3\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_3f3\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_3f3\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_3f3\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_3f3\_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-\_r_3f3\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_3f3\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_3f3\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_3f3\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_3f3\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_3f3\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_3f3\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_3f3\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_3f3\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_3f3\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_3f3\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_3f3\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-\_r_3f3\_ .node rect,#chatgpt-mermaid-\_r_3f3\_ .node circle,#chatgpt-mermaid-\_r_3f3\_ .node ellipse,#chatgpt-mermaid-\_r_3f3\_ .node polygon,#chatgpt-mermaid-\_r_3f3\_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_3f3\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_3f3\_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_3f3\_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_3f3\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_3f3\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Read financial statementsResolve market-price evidenceNormalize financial positionAssess financial performanceGenerate executive reportDeliver review

Proposed topology only. The actual capability identities, contracts, bindings and route eligibility must be resolved from the estate.

The really useful part is that users could expand any card into its canonical Input → Event → Outcome circuit.

Or zoom out to see how this assembly participates in a Financial Services domain.

The visual language remains fractal.

## 4. Simulation is where this gets especially valuable

I would distinguish three experiences rather than have one ambiguous Play button.

### Composition simulation modes

WalkthroughFixture testEvidence replay

Graph walkthrough

Project the declared route and animate the expected progression. No provider is invoked and no outcome is claimed to have occurred.

Evidence basis: declared topology and contracts

A future fourth capability could be a governed sandbox exercise with real provider implementations operating in isolated, approved environments.

But it should never be confused with a purely visual simulation.

And this gives us another important rule: moving a node or pressing Play must never accidentally invoke a production capability.

## 5. OV3 becomes the collaborative composer

Here is where the agentic side gets interesting.

You might tell OV3:

> "Find the capabilities we need to generate a financial review. Run data retrieval in parallel where possible. Have Azure-based intelligence analyze the results, then use a GCP provider for document rendering."

OV3 should not immediately execute that instruction.

It should inspect available capabilities, propose an assembly, identify candidate bindings and present the result on the canvas.

Then you can say:

> "Move the analysis before the formatting stage, and show me the contract differences."

OV3 returns a semantic change proposal.

Or you can manually connect the nodes and ask:

> "Why can't these two capabilities connect?"

OV3 explains the exact contract or authority incompatibility using the estate's declarations.

The crucial distinction is that AI can arrange the presentation or propose a change to execution topology, but those are not the same action.

A layout change can simply move a card. A change that affects dataflow, sequencing, provider authority or orchestration policy must enter the governed change process.

AI inference remains the proposer. SideFX remains the authority.

## 6. What we can reuse and what is still missing

The repository inspection gives us a useful implementation baseline.

| Existing foundation                    | What it contributes                                                                    |
| -------------------------------------- | -------------------------------------------------------------------------------------- |
| `sfx-website` OV3 Workbench            | Identity, conversation, proposal approval, execution observation and outcome rendering |
| Circuit catalog and detail reads       | Discover and inspect existing capabilities                                             |
| `sfx-platform` live circuit / Explorer | Existing execution visualization and replay concepts                                   |
| SideFX observation altitudes           | Canonical OA2 Circuit Assembly and drilldown vocabulary                                |
| Desktop circuit authoring              | Local scenario and fixture draft patterns                                              |
| Estate authoring and flight lifecycle  | Change validation, promotion and execution authority                                   |

There are also real gaps.

The desktop documentation explicitly says circuit drafts are local, unadmitted planning documents, without a simulation runner or generic estate-write operation. The website documentation says that the run graph endpoint currently returns no graph for the runs handled by its declared API, although some graph identities and observations appear in the event evidence.

Also, the existing `tools/capability-composition` package is aimed at composing the declarations of an individual capability, not at authoring a network of independently managed capabilities.

So I would not describe multi-capability visual authoring as implemented yet.

The Composer needs an admitted way to read and version an assembly, resolve its typed backplane bindings, validate candidate changes, and produce simulation results. Those responsibilities belong to the estate and its published interfaces, not inside `sfx-website` as new workflow semantics.

## 7. The first implementation slice I'd build

Rather than designing every future orchestration feature, I'd close one end-to-end user experience:

1. Discover: Search the real estate and select three admitted capabilities.
2. Compose: Place them on the canvas and connect their products to compatible inputs.
3. Validate and simulate: Display the exact findings and animate a declared graph walkthrough, then exercise an available fixture.
4. Collaborate: Ask OV3 to rearrange the assembly. Review the layout changes separately from any semantic changes.
5. Preserve: Retain the candidate with exact capability revision references, graph identity and validation findings; promote it only through the admitted change lifecycle.

For the first slice, I'd avoid building an independent drag-and-drop execution engine, a new provider framework, or a second orchestration runtime.

The workbench should be a thin, highly capable client over SideFX authority.

## 8. The really powerful outcome

Think about what users gain as the catalog grows.

With hundreds of declared capabilities, the value isn't just the number available. It's the number of meaningful, provable compositions users can create without rebuilding the implementations.

And with Azure Foundry, Microsoft Agent Framework, GCP and other integrations participating, provider choice can become another inspectable dimension of those compositions rather than something buried inside each application's code.

One governed assembly could be examined as an operational workflow, a capability dependency graph, an execution circuit, a provider allocation, or a live evidence replay.

The same assembly. Different viewpoints.

That's what I find most compelling about this direction: SideFX is not merely giving users a visual workflow builder.

It's giving them a visual and agentic way to engineer directly against their existing capability estate, with the boundaries, evidence and lifecycle of that estate preserved.

And the first experience I'd want to watch is wonderfully simple: a user drags three real capabilities together, SideFX proves whether their contracts connect, OV3 suggests an improvement, and the user presses Play to see exactly what the proposed circuit would do—without executing a single unintended physical effect.