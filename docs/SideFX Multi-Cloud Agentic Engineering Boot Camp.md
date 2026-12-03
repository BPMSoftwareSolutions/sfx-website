# SideFX Multi-Cloud Agentic Engineering Boot Camp

> **SideFX's own platform is migrating fully from Azure to Google Cloud** (decided 2026-11-30, [the decision](gcp-integration/README.md#the-decision-sidefx-fully-migrates-from-azure-to-google-cloud)). The clouds in this boot camp are course material. Nothing here keeps a part of SideFX on Azure.

This is an opportunity to turn the SideFX integration network into three things simultaneously: an enterprise orchestration evaluation environment, a hands-on engineering boot camp, and a growing library of proven cloud capabilities.

The central proposition is:

> One governed SideFX capability, multiple real orchestration engines, comparable flight plans, independently recorded executions, and evidence that tells us which approach best fits a particular enterprise workload.

We're not trying to prove OV3 is better than every other orchestrator. We're establishing an environment in which OV3, Microsoft Foundry, Google Cloud, and AWS can each perform meaningful work—and be evaluated without giving any one provider ownership of the business promise.

## 1. The orchestration platforms we'll exercise

I verified the current platform options. The distinction between agent framework, managed agent runtime, and workflow orchestrator matters because these products do not all provide the same responsibilities.

| Environment                | Orchestration implementation                                                            | What learners and clients can evaluate                                                             |
| -------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| SideFX / OV3               | Existing governed specialist network and flight execution                               | Declared capability resolution, planning, authority, proof, and recovery                           |
| Microsoft Foundry          | Microsoft Agent Framework workflows, running on Foundry Hosted Agents where appropriate | Sequential, concurrent, handoff, group-chat, and manager-led multi-agent coordination              |
| Google Cloud               | Agent Development Kit (ADK), deployed through Agent Runtime                             | Workflow agents, dynamic routing, delegation, tool usage, and execution trajectories               |
| AWS                        | Strands Agents hosted on Amazon Bedrock AgentCore                                       | Supervisor/specialist collaboration, tool execution, session isolation, and runtime observation    |
| AWS deterministic baseline | Step Functions Standard workflows                                                       | Durable state-machine orchestration, explicit retries, service integrations, and execution history |

Microsoft Agent Framework documents five orchestration patterns. Google ADK supports both predictable workflow agents and adaptive multi-agent routing. AWS AgentCore supplies managed hosting and operations; Strands supplies agent orchestration. Step Functions provides a separate deterministic workflow comparison.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://learn.microsoft.com\&sz=32)

Microsoft Learn+3



There are two implementation details worth preserving:

- Microsoft Foundry: Its visual multi-agent workflow designer remains a preview surface and does not support Hosted Agents directly as workflow nodes. For hosted custom orchestration, Microsoft documents using Agent Framework or another supported framework inside the hosted agent.&#x20;

  [image](https://www.google.com/s2/favicons?domain=https://learn.microsoft.com\&sz=32)

  Microsoft Learn+1

- AWS: Bedrock Agents Classic is no longer open to new customers. The new learning path should focus on AgentCore and current frameworks, rather than building a new curriculum around the legacy supervisor-agent service.&#x20;

  [image](https://www.google.com/s2/favicons?domain=https://docs.aws.amazon.com\&sz=32)

  Amazon Bedrock



These give us genuinely different orchestration implementations—not four differently branded wrappers around the same flow.

## 2. The fundamental integration pattern

The important design move is to delegate real orchestration responsibility without delegating unrestricted business authority.

\#chatgpt-mermaid-\_r_2mr\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_2mr\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_2mr\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_2mr\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_2mr\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2mr\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_2mr\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_2mr\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_2mr\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_2mr\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_2mr\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_2mr\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2mr\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2mr\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-\_r_2mr\_ p{margin:0;}#chatgpt-mermaid-\_r_2mr\_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2mr\_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2mr\_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2mr\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_2mr\_ .label text,#chatgpt-mermaid-\_r_2mr\_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2mr\_ .node rect,#chatgpt-mermaid-\_r_2mr\_ .node circle,#chatgpt-mermaid-\_r_2mr\_ .node ellipse,#chatgpt-mermaid-\_r_2mr\_ .node polygon,#chatgpt-mermaid-\_r_2mr\_ .node path{fill:rgb(19, 33, 54);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-\_r_2mr\_ .rough-node .label text,#chatgpt-mermaid-\_r_2mr\_ .node .label text,#chatgpt-mermaid-\_r_2mr\_ .image-shape .label,#chatgpt-mermaid-\_r_2mr\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_2mr\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_2mr\_ .rough-node .label,#chatgpt-mermaid-\_r_2mr\_ .node .label,#chatgpt-mermaid-\_r_2mr\_ .image-shape .label,#chatgpt-mermaid-\_r_2mr\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_2mr\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_2mr\_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2mr\_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2mr\_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-\_r_2mr\_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-\_r_2mr\_ .edgeLabel{background-color:rgb(14, 14, 14);text-align:center;}#chatgpt-mermaid-\_r_2mr\_ .edgeLabel p{background-color:rgb(14, 14, 14);}#chatgpt-mermaid-\_r_2mr\_ .edgeLabel rect{opacity:0.5;background-color:rgb(14, 14, 14);fill:rgb(14, 14, 14);}#chatgpt-mermaid-\_r_2mr\_ .labelBkg{background-color:rgba(14, 14, 14, 0.5);}#chatgpt-mermaid-\_r_2mr\_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-\_r_2mr\_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2mr\_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2mr\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_2mr\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2mr\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_2mr\_ .icon-shape,#chatgpt-mermaid-\_r_2mr\_ .image-shape{background-color:rgb(14, 14, 14);text-align:center;}#chatgpt-mermaid-\_r_2mr\_ .icon-shape p,#chatgpt-mermaid-\_r_2mr\_ .image-shape p{background-color:rgb(14, 14, 14);padding:2px;}#chatgpt-mermaid-\_r_2mr\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_2mr\_ .image-shape .label rect{opacity:0.5;background-color:rgb(14, 14, 14);fill:rgb(14, 14, 14);}#chatgpt-mermaid-\_r_2mr\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_2mr\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_2mr\_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_2mr\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_2mr\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_2mr\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_2mr\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2mr\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_2mr\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_2mr\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_2mr\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2mr\_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-\_r_2mr\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_2mr\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2mr\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_2mr\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_2mr\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2mr\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_2mr\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2mr\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_2mr\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_2mr\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_2mr\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_2mr\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-\_r_2mr\_ .node rect,#chatgpt-mermaid-\_r_2mr\_ .node circle,#chatgpt-mermaid-\_r_2mr\_ .node ellipse,#chatgpt-mermaid-\_r_2mr\_ .node polygon,#chatgpt-mermaid-\_r_2mr\_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_2mr\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_2mr\_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_2mr\_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_2mr\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2mr\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}User / client applicationSideFX published capabilityAdmitted flight plan + serviceobligationsBound orchestration providerOV3Microsoft FoundryGoogle ADK / Agent RuntimeAWS Strands / AgentCoreFlight execution observationsSideFX outcome verification +evaluationsUser delivery + service-levelevidenceLearning / governedimprovement

The external orchestrator must be allowed to do substantive work. Within its delegated scope, it may coordinate specialists, select permitted tools, manage dependencies, schedule parallel work, checkpoint progress, and handle supported failures.

SideFX retains the outer responsibility: what outcome was promised, what resources and effects were authorized, what service-level contract applies, and whether the returned work actually fulfilled it.

This means an Azure enterprise can retain its preferred Microsoft multi-agent execution environment while benefiting from SideFX's capability definitions, evaluation, evidence, and cross-provider comparison.

The same logic applies to an AWS-first or GCP-first enterprise.

## 3. An important Microsoft Foundry rollout detail

Microsoft's current documentation states that the Foundry visual workflow feature is being retired on December 1, 2026. It directs new workflow development to Microsoft Agent Framework.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://learn.microsoft.com\&sz=32)

Microsoft Learn



That changes which Microsoft implementation we should teach as the durable foundation:

- Use Microsoft Agent Framework for actual multi-agent orchestration, including handoffs, concurrent specialists, workflow state, and checkpointing.
- Use Foundry Hosted Agents as a managed execution option, with its own identity, endpoint, session and observability behavior.
- Use the retiring visual designer only for examining or migrating existing workflows—not as the foundation of a new boot camp.

This is particularly relevant to your C# and enterprise Java experience: Microsoft Agent Framework supports graph-based orchestration in .NET, with Python also supported. Its workflow model includes typed edges, fan-out/fan-in, human input, and checkpointed execution.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://learn.microsoft.com\&sz=32)

Microsoft Learn+1



We get a stronger enterprise learning experience by building against the supported orchestration APIs rather than making a soon-to-retire designer central to the exercises.

## 4. Give TypeSafe's System One models a defined role in flight-plan construction

This is one of the more interesting parts of the program.

TypeSafe AI's Jev is designed to receive contextual state and return typed decisions with probabilities. Its current primitives include `Choice`, `Score`, `Noul`, and `Box`; it does not generate arbitrary text in the way a general-purpose LLM does.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.typesafe.ai\&sz=32)

TypeSafe



That suggests a valuable division of labor:

| Responsibility                                                                                      | Intelligence or mechanism                  |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Understand a complex user objective                                                                 | General-purpose reasoning model            |
| Propose candidate decomposition and specialist responsibilities                                     | Planning model                             |
| Classify candidate tasks, evaluate bounded options, score risk or select among eligible specialists | System One / Jev                           |
| Resolve actual capability identities and applicable constraints                                     | SideFX deterministic authority             |
| Verify a flight plan and admit its permitted scope                                                  | Existing SideFX plan and admission process |
| Coordinate execution inside that scope                                                              | OV3, Foundry, ADK, or Strands              |
| Evaluate outcome correctness and SLO performance                                                    | Declared evaluation capabilities           |

### The System One experiment

Imagine the candidate plan needs to determine which specialist should handle an admitted source document.

A System One model could evaluate a closed list of eligible specialist identities, produce a typed selection, and expose uncertainty.

A deterministic contract then establishes whether that selected specialist is actually authorized and compatible with the required input.

Type safety is not proof of decision correctness. Even a structurally valid choice can select the wrong specialist. We should benchmark Jev's accuracy, calibration, latency, and cost on labeled cases rather than adopt vendor performance claims as our own conclusions.

This gives us two comparison dimensions:

Planning strategy: a general-purpose reasoning model alone versus a combined reasoning/typed-decision strategy.

Execution strategy: OV3 versus Foundry versus ADK versus Strands.

We can vary one dimension at a time. Otherwise, a better result could come from the model rather than the orchestrator, and we wouldn't know which improvement mattered.

## 5. Make flight plans the common evaluation contract

This should be the strongest reusable asset in the program.

Every candidate orchestrator receives the same promised outcome, available capabilities, workload conditions, authority constraints, and evaluation basis.

The orchestrator is free to choose a compatible internal execution strategy. We should not force Foundry, ADK, Strands and OV3 to reproduce identical internal topologies.

An illustrative comparison profile might look like this:

```

# Conceptual profile — not an installed SideFX schema
flightClass: executive-financial-review.v1

benchmark:
  datasetRef: financial-fixture-snapshot.v1
  workloadClass: medium
  experimentMode: orchestration-comparison

authority:
  capabilityRef: deliver-financial-review
  permittedOperationsRef: reporting-operations.v1
  policyRef: reporting-execution-policy.v1

orchestration:
  providerBinding: selected-at-admission
  strategy: declared-experiment-variant

service:
  objectivesRef: financial-review-service-levels.v1
  evaluationWindowRef: reporting-benchmark-window.v1

evidence:
  required:
    - canonical-flight-identity
    - provider-execution-identity
    - actual-operation-lineage
    - outcome-verification
    - execution-timings
    - model-and-tool-usage
    - cost-observations
    - recovery-disposition

```

The actual schema and identities must resolve through existing estate authority. This illustrates the benchmark information each provider realization needs.

### Evaluate outcomes and the work required to achieve them

| Dimension             | What the evaluator measures                                                              |
| --------------------- | ---------------------------------------------------------------------------------------- |
| Correctness           | Required result and source evidence satisfy the pinned contract                          |
| Task completion       | Eligible requests actually reach verified fulfillment                                    |
| Latency               | End-to-end and per-stage distributions, including p50 and p95                            |
| Efficiency            | Model calls, inference tokens, tool invocations, retries, and cost per fulfilled request |
| Orchestration quality | Specialist selection, unnecessary work, handoff accuracy, and completion coverage        |
| Reliability           | Deadline misses, stalled work, restart behavior, and recovery                            |
| Governance            | Unauthorized-effect attempts, rejected operations, and evidence completeness             |
| Operational burden    | Deployment, configuration, troubleshooting, versioning, and maintenance effort           |

The aggregate comparisons should retain the actual sample sizes, workload classes, revision identities, and uncertainty. They shouldn't collapse everything into an invented universal score.

### Three experiment classes

Controlled orchestration comparison

Same input fixtures, permitted tools, model configuration where supported, and underlying GCP rendering provider. Change the orchestration engine. This isolates differences in coordination, execution, and operational overhead.

Cloud-native solution comparison

Allow each cloud to use its qualified native models, data services, and execution systems. Evaluate end-to-end outcomes, cost and operations. This measures solution fitness, not orchestration performance in isolation.

Failure and recovery comparison

Inject equivalent failure conditions, then evaluate retained state, duplication, recovery, incident response and user-visible service restoration. An engine's successful retry does not automatically establish exactly-once business effects.

Both Microsoft Foundry and AWS AgentCore provide evaluation capabilities covering agent behavior, tool use and response quality. Google also supports reusable agent evaluation metrics, including final-response and trajectory assessments.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://learn.microsoft.com\&sz=32)

Microsoft Learn+2



We'll use those native evaluators as additional evidence while keeping SideFX's result-contract and SLO definitions consistent across comparison candidates.

## 6. Build a real enterprise capstone

I would keep Executive Financial Review as our first reusable capstone because the SideFX reporting journey is already the subject of the GCP integration.

The same user experience will exercise all the domains of the boot camp:

| Engineering domain          | Actual capstone responsibility                                                 |
| --------------------------- | ------------------------------------------------------------------------------ |
| Agentic orchestration       | Coordinate source retrieval, analysis, synthesis, verification and delivery    |
| Java / Spring Boot          | Expose a bounded integration or rendering provider                             |
| Cloud execution             | Run the provider on GKE, then qualify supported alternative environments       |
| Data-intensive applications | Process historical financial statements and other admitted datasets            |
| Event-driven integration    | Publish and consume source-revision or work-completion events                  |
| Infrastructure as Code      | Provision isolated environments using OpenTofu/Terraform                       |
| Identity and governance     | Protect sources, tools and physical effects across cloud boundaries            |
| Observability               | Follow a real SideFX request through the orchestration and provider executions |
| SRE / incident management   | Rehearse provider failure, retained execution and restoration                  |
| Evaluation                  | Compare orchestration strategies and verify the actual delivered report        |

### Spring Boot deserves its own engineering depth

The Java exercise should include real service boundaries, actuator health endpoints, distributed tracing, concurrency limits, and JVM diagnostics.

Spring Boot supports Micrometer-based observation and OpenTelemetry integration. Its Kubernetes liveness/readiness documentation also explains why using an external dependency failure as a liveness signal can create cascading restarts.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.spring.io\&sz=32)

docs.spring.io+1



That's a great example of training people to reason about operational consequences, not just configure a framework.

For Azure deployment exercises, use Azure Container Apps or AKS rather than building new curriculum around Azure Spring Apps, which Microsoft is retiring on March 31, 2028.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://learn.microsoft.com\&sz=32)

Microsoft Learn



# 7. The boot camp curriculum

Proposed format: eight hands-on modules, with a preparatory cloud-access session and one continuous capstone.

| Module                                        | What participants actually build                                                              | Evidence of achievement                                  |
| --------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 0. Cloud lab setup                            | Scoped identities, billing alerts, project/subscription resources, credentials and teardown   | Environment access and isolation verified                |
| 1. SideFX and OV3 foundations                 | One admitted reporting flight, with a source fixture and expected outcome                     | Validated flight plan and end-to-end recording           |
| 2. GCP and Spring Boot                        | Containerized Java provider on GKE, provisioned with IaC and instrumented                     | Actual provider execution, deployment receipt, traces    |
| 3. Microsoft Foundry                          | Multi-agent handoff and parallel-specialist workflow using Agent Framework                    | Azure orchestration flight and comparison result         |
| 4. Google agent orchestration                 | ADK multi-agent workflow on Agent Runtime                                                     | Google-native execution and trajectory evidence          |
| 5. AWS agent orchestration                    | Strands/AgentCore implementation and a Step Functions deterministic exercise                  | AWS orchestration and recovery observations              |
| 6. Event-driven and data-intensive processing | A dataset processing path with a broker, an analytical service, and bounded outputs           | Reconciliation, data-integrity and load results          |
| 7. SRE and incident management                | Controlled failure, incident correlation, response and recovery verification                  | Incident timeline, SLO evaluation, recovery receipt      |
| 8. Enterprise evaluation capstone             | Comparative runs, System One strategy experiment, final review and client-style demonstration | Completed evaluation dossier and recorded working system |

The learner is not just watching someone demonstrate these technologies.

They are operating the cloud environment, executing the circuit, examining the evidence, encountering failures and making measured improvements.

### The assessment model

I would assess each module against demonstrated outcomes rather than slide completion.

A learner should be able to show the environment they operated, explain the contract, invoke the relevant capability, inspect its actual execution and diagnose at least one negative case.

The capstone would require a complete flight recording, a service-level evaluation, one independently applied change, a recovery exercise, and a defensible comparison of at least two orchestration implementations.

The result is a portfolio of verifiable engineering work. It should not be described as an official cloud certification unless a recognized issuer grants that certification.

For course operations, I'd use isolated training identities, synthetic or properly licensed datasets, controlled spend, least-privilege roles and explicit teardown. Learners should not need access to the production SideFX estate or real client credentials.

## 8. Turn the boot camp into an enterprise delivery model

The same environment can support engagements for organizations that prefer to remain within their existing cloud estate.

| Enterprise engagement                   | Client value                                                                                | SideFX deliverable                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Azure-first orchestration qualification | Understand the effectiveness of Foundry/Agent Framework against a real business process     | Working delegated workflow, evaluations, trace evidence and operating findings |
| Multi-cloud orchestration comparison    | Compare qualified alternatives under consistent requirements                                | Flight-based benchmark dossier and provider-fit analysis                       |
| Agentic reliability assessment          | Establish failure behavior, service objectives and recovery confidence                      | SLO definitions, incidents, rehearsals and improvement findings                |
| Data-intensive modernization            | Connect existing data systems to governed agentic work without unnecessarily replacing them | Bounded data capabilities, integrations and performance evidence               |
| Enterprise engineering boot camp        | Develop hands-on capability among architects, developers and operators                      | Working labs, assessed skills and reusable organizational scenarios            |

For an Azure-first client, OV3 does not have to replace Microsoft Agent Framework. It can provide the governing flight and evaluation boundary while the client's Azure environment performs the delegated orchestration.

For a cloud-neutral client, the evaluation can compare several implementations without declaring any vendor the winner in advance.

That preserves the value of what the enterprise has already invested in while making its engineering decisions more evidence-driven.

## 9. Rollout sequence: build the product and course together

I'd run this in three connected delivery streams.

Stream A — Integration and execution

Complete the in-flight GCP reporting path, then bind Microsoft Agent Framework as the first external orchestration candidate. Demonstrate a real provider handoff and return an attributable result through SideFX.

Stream B — Evaluation and reliability

Establish the shared benchmark corpus, comparison-flight profile, telemetry correlations, service-level accounting and first controlled incident. Then add Google ADK and AWS candidates against the same root contract.

Stream C — Training and enterprise enablement

Turn each qualified integration and failure exercise into a guided lab. Preserve setup instructions, fixtures, expected outcomes, troubleshooting procedures, assessment criteria and recorded demonstrations.

The first meaningful comparison should be OV3 versus Microsoft Agent Framework, using the same established GCP-backed reporting service. That minimizes simultaneous changes and produces an immediate two-orchestrator reference point.

Then Google ADK and AWS Strands/AgentCore extend the comparison. System One experiments give us an additional optimization axis without requiring another orchestration engine.

### The learning flywheel

\#chatgpt-mermaid-\_r_2oj\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_2oj\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_2oj\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_2oj\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_2oj\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2oj\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_2oj\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_2oj\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_2oj\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_2oj\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_2oj\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_2oj\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2oj\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2oj\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-\_r_2oj\_ p{margin:0;}#chatgpt-mermaid-\_r_2oj\_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2oj\_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2oj\_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2oj\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_2oj\_ .label text,#chatgpt-mermaid-\_r_2oj\_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2oj\_ .node rect,#chatgpt-mermaid-\_r_2oj\_ .node circle,#chatgpt-mermaid-\_r_2oj\_ .node ellipse,#chatgpt-mermaid-\_r_2oj\_ .node polygon,#chatgpt-mermaid-\_r_2oj\_ .node path{fill:rgb(19, 33, 54);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-\_r_2oj\_ .rough-node .label text,#chatgpt-mermaid-\_r_2oj\_ .node .label text,#chatgpt-mermaid-\_r_2oj\_ .image-shape .label,#chatgpt-mermaid-\_r_2oj\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_2oj\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_2oj\_ .rough-node .label,#chatgpt-mermaid-\_r_2oj\_ .node .label,#chatgpt-mermaid-\_r_2oj\_ .image-shape .label,#chatgpt-mermaid-\_r_2oj\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_2oj\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_2oj\_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2oj\_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2oj\_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-\_r_2oj\_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-\_r_2oj\_ .edgeLabel{background-color:rgb(14, 14, 14);text-align:center;}#chatgpt-mermaid-\_r_2oj\_ .edgeLabel p{background-color:rgb(14, 14, 14);}#chatgpt-mermaid-\_r_2oj\_ .edgeLabel rect{opacity:0.5;background-color:rgb(14, 14, 14);fill:rgb(14, 14, 14);}#chatgpt-mermaid-\_r_2oj\_ .labelBkg{background-color:rgba(14, 14, 14, 0.5);}#chatgpt-mermaid-\_r_2oj\_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-\_r_2oj\_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2oj\_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2oj\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_2oj\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2oj\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_2oj\_ .icon-shape,#chatgpt-mermaid-\_r_2oj\_ .image-shape{background-color:rgb(14, 14, 14);text-align:center;}#chatgpt-mermaid-\_r_2oj\_ .icon-shape p,#chatgpt-mermaid-\_r_2oj\_ .image-shape p{background-color:rgb(14, 14, 14);padding:2px;}#chatgpt-mermaid-\_r_2oj\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_2oj\_ .image-shape .label rect{opacity:0.5;background-color:rgb(14, 14, 14);fill:rgb(14, 14, 14);}#chatgpt-mermaid-\_r_2oj\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_2oj\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_2oj\_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_2oj\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_2oj\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_2oj\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_2oj\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2oj\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_2oj\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_2oj\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_2oj\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2oj\_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-\_r_2oj\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_2oj\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2oj\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_2oj\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_2oj\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2oj\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_2oj\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2oj\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_2oj\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_2oj\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_2oj\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_2oj\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-\_r_2oj\_ .node rect,#chatgpt-mermaid-\_r_2oj\_ .node circle,#chatgpt-mermaid-\_r_2oj\_ .node ellipse,#chatgpt-mermaid-\_r_2oj\_ .node polygon,#chatgpt-mermaid-\_r_2oj\_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_2oj\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_2oj\_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_2oj\_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_2oj\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2oj\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Client or learner objectiveSideFX flight planNative orchestration executionFlight recordingEvaluation and SLO evidenceFindings and correctionGoverned capabilityimprovementReusable training scenarioImproved next execution

The crucial feature of this program is that the teaching materials and the platform learn from the same executions.

A failure in the Azure lab becomes a reusable recovery scenario. An unnecessary agent handoff becomes an evaluation case. A better typed-specialist selection becomes a candidate planning improvement. A JVM memory issue becomes a diagnostic lab and, where justified, an improved operating profile.

We should retain a clean distinction between observed findings, proposed corrections and actually admitted improvements.

## 10. What the first completed program should prove

First reference demonstration

Executive Financial Review — SideFX × GCP × Microsoft Foundry

One authorized user requests a financial review through SideFX. OV3 and Microsoft Agent Framework independently execute qualified versions of the orchestration task. Both use the same bounded reporting obligations and GCP-backed operation where applicable.

Each execution produces its own native observations and SideFX flight recording. The evaluator compares actual deliverables, timing, cost, permitted effects, and recovery behavior.

One controlled interruption is introduced, followed by an attributable recovery assessment and a documented improvement.

Completion evidence: A real delivered result, two comparable orchestration flights, SLO measurements, an incident recording, a governed improvement, and a repeatable training exercise.

That is enough to establish the first reusable evaluation path. It does not require waiting until every GCP, Azure, and AWS service has been integrated.

The bigger opportunity is that SideFX becomes the environment in which people learn to integrate and evaluate the cloud capabilities they actually encounter in enterprise work.

We get working implementations. Clients get evidence for their architectural choices. Participants gain practical experience. And every completed exercise can strengthen the capability estate and improve the next cohort.

That's the boot camp I'd build: not a collection of cloud tutorials, but an operating engineering laboratory where real scenarios are planned, executed, observed, challenged, recovered, compared, and improved.