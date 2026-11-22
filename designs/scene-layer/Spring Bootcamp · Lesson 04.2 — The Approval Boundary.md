# Spring Bootcamp · Lesson 04.2 — The Approval Boundary

**An immersive, cinematic, interactive 3D engineering investigation: from a customer incident to a support ticket, source-code change, transaction failure, production verification, and resolution.**

Create a richly detailed, photorealistic spatial experience in which learners follow a consequential software defect through the entire software development lifecycle. The experience takes place across a retail business, enterprise support center, professional software engineering workspace, and realistic integration-testing environment. Every environment contains independently modeled 3D objects, articulated people, animated equipment, interactive workstations, and operational systems.

The central mystery is deceptively simple: **an authorized approval appears to succeed, but nobody can establish whether the required local database change committed before the remote Host received the request.**

The lesson must make the invisible boundaries of Spring transactions physically understandable without sacrificing technical accuracy. Learners should experience the human consequences first, investigate the incident second, and discover the programming and architectural defects through observable execution.

All activity is a controlled teaching simulation. Technical evidence is generated from consistent scenario fixtures, never presented as actual production observations.

## Visual identity and spatial realism

Use sophisticated OpenArt-quality artistic direction throughout the environments, not as flat images replacing the world. Apply photographic detail, physically convincing textures, material maps, and authentic environmental references to independently modeled 3D objects.

The retail environment has warm golden lighting, polished oak counters with visible wood grain, subtly scratched payment terminals, glass doors reflecting an evening street, textured fabric clothing, paper receipts, and realistic computer equipment. Warm amber light communicates the end of a long business day.

The support center contrasts with cooler neutral lighting, charcoal acoustic wall panels, brushed-aluminum desks, glass partitions, glowing desktop monitors, ergonomic chairs, plants, and large operational displays. People type, swivel their chairs, review tickets, point at evidence, and speak to colleagues.

The engineering workspace has a sophisticated modern software-company atmosphere: dark graphite desks, ultrawide monitors, mechanical keyboards, coffee cups, whiteboards, laptops with realistic metal surfaces, and an engineering team collaborating around an incident. Screens display actual readable Java source, Git diffs, CI results, transaction timelines, database queries, and distributed execution evidence.

The integration laboratory is darker and more dramatic, with deep-blue ambient lighting, luminous cyan execution paths, warm amber transaction boundaries, violet concurrency indicators, and precisely defined red failure conditions. Its underlying systems are represented as elaborate interactive 3D objects, not generic floating cards.

Use physically coherent lighting, soft shadows, material reflections, ambient occlusion, believable perspective, and consistent scale. Every person, desk, laptop, server, database representation, and technical component must preserve its spatial identity as the camera moves around it.

The learner can orbit, zoom, inspect, select, follow, pause, rewind, and replay. Camera movement should feel like a carefully directed documentary filmed inside a real engineering environment.

## Scene 1 — The incident that starts everything

**Location: Regional retail store, 5:42 PM.**

We begin behind the counter of a busy retail business approaching closing time.

Avery, the store manager, is completing the day's settlement reconciliation. A colleague is closing another register. A wall clock advances; receipt printers chatter intermittently; the storefront's evening light slowly dims.

Avery's application displays a settlement lookup that cannot be completed reliably. The support organization has been preparing a corrective service change, and Avery is waiting for confirmation that the fix has been approved and made available.

Instead, the application continues displaying an unresolved status.

Avery refreshes the screen. A loading indicator appears. The request eventually times out.

The camera moves close enough to read the application message. Avery leans forward, checks the time, and reaches for the phone.

Her voice is tired but controlled:

"A customer needs this reconciliation, and I still can't tell whether we're ready to process it. Is the correction actually available?"

The atmosphere is quiet except for the air-conditioning hum, a distant closing announcement, and the faint electronic sounds of the checkout equipment.

The camera lingers on the incomplete business task rather than cutting immediately to servers.

**The important consequence is human:** a retailer cannot confidently complete a financial responsibility because the software organization cannot establish the state of a technical change.

## Scene 2 — The support ticket

**Location: Enterprise support operations center.**

Transition from Avery's phone to Ren, the support liaison, answering at a workstation in a busy but controlled operations room.

Ren has two monitors. One shows the support console; the other shows application status, recent deployment activity, and an incident timeline.

A realistic support ticket opens.

**INC-204 — Settlement correction approval status uncertain**

The ticket contains the customer report, affected retail operation, timestamps, attempted actions, business impact, responsible teams, associated change request, and known evidence.

Ren enters Avery's report while speaking with her. The microphone indicator pulses. Ticket activity appears as real interface updates rather than decorative text.

A timeline shows a corrective change waiting for approval. The approval request was submitted, but its response was not observed.

The engineering team can find evidence that the request reached the system. What is not yet established is whether the local claim was committed before the remote Host call, whether the Host completed its work, and whether the caller simply lost the reply.

Ren escalates the ticket to the application engineering team and an SRE.

The support case remains open.

Ren explains:

"We know the approval was attempted. That doesn't tell us what committed or what the Host actually did."

Use a measured, reassuring support voice. Ren remains calm, specific, and careful not to promise an outcome without evidence.

The camera follows the escalation as the ticket's correlation identity appears on a shared engineering incident board.

## Scene 3 — The engineering investigation and pull request

**Location: Software engineering workspace, following morning.**

Three engineers work at adjacent desks.

Priya, the application developer, has a Spring Boot project open in an IDE. Elena, the principal engineer and pull-request reviewer, examines the proposed change on an ultrawide monitor. Marcus, the SRE, studies the application logs and database telemetry on a laptop.

The room feels actively occupied. Mechanical keyboards click. Terminal lines scroll. A CI pipeline updates. Someone walks behind the desks carrying coffee. A notification quietly announces that a code review is ready.

The incident has produced a pull request intended to simplify the approval implementation.

The developer has extracted the guarded database UPDATE into a private helper annotated with `@Transactional(propagation = REQUIRES_NEW)`. The public `approve()` method remains `@Transactional(propagation = NOT_SUPPORTED)` and calls the helper through `this`.

The author believes the annotation preserves the original transaction boundary.

The standard tests are green.

On the main monitor, show a readable side-by-side source diff with the original `TransactionTemplate` implementation and the proposed helper extraction. Highlight the public method, the private helper, the transaction annotations, and the self-invocation.

Priya says confidently:

"The helper starts a new transaction. The tests passed, and the code is cleaner."

Elena studies the diff, pauses, then asks:

"Where does Spring actually intercept that helper call?"

The soundtrack drops to a low atmospheric note.

The camera moves slowly toward the code while the characters continue small natural movements.

The lesson's investigation begins here.

## Scene 4 — The Spring proxy boundary

Transform the engineering workstation into an interactive technical inspection surface without abandoning the existing 3D world.

The code remains available on the monitor while a spatial execution model becomes visible above the engineering table.

Represent the Approvers, Spring proxy, WorkbenchService, TransactionTemplate, Consumer database, HostGateway, and Host as distinct, detailed technical objects with their own visual identities, movement, inspection surfaces, and declared responsibilities.

A visible request travels from an Approver through Spring's proxy to WorkbenchService.

The security boundary evaluates the authorized session. The request is permitted to continue.

The learner watches the public `approve()` invocation enter through the proxy. The `NOT_SUPPORTED` transaction policy is applied at that intercepted boundary.

Next, the proposed implementation calls its private helper on `this`.

Instead of inventing a transaction around the annotation, show the internal call remaining inside the target object. The proxy interception path is visibly bypassed.

The private helper's `REQUIRES_NEW` annotation remains readable, but no new transaction boundary appears merely because the annotation exists.

Elena explains in a precise, conversational voice:

"An annotation isn't proof that a transaction started. We need to establish whether the invocation crossed the interception boundary."

Now compare this against the `TransactionTemplate` implementation.

The invocation enters the template's explicitly managed transaction boundary. The guarded claim executes through the database connection. The transaction completes and commits before WorkbenchService proceeds to HostGateway.

Use amber illumination around the active transaction scope. The color disappears when the transaction commits, leaving a small durable commit marker associated with the local database record.

Make the distinction visually unmistakable: the intended **commit-before-send ordering** must be established by execution, not inferred from source-code decoration.

## Scene 5 — The database fixture and controlled Host pause

**Location: Integration laboratory.**

The learner enters a sophisticated 3D testing environment where the components of the application are visible and independently inspectable.

At the center stands a detailed relational database representation: dark metal enclosure, storage modules, illuminated status indicators, and a close-up data inspection surface.

The database contains one staged row:

- State: `READY`
- Version: `7`
- Digest: `D`

Flyway owns the relational schema migrations. JdbcClient is the Spring-side database access mechanism. The row's durable state is the object of investigation.

An authorized approval request begins its path.

The Spring security check succeeds. WorkbenchService attempts the guarded claim. The execution progresses toward HostGateway.

When the fake Host receives the request, everything pauses.

A soft mechanical click marks the hold point. The Host request appears in a retained observation window. Its receipt does not automatically imply that the complete remote business effect has finished.

A separate database-reader workstation illuminates. This reader uses a **different physical database connection**, `READ COMMITTED` isolation, and auto-commit enabled.

The learner can inspect the row through this connection while the Host remains paused.

Show the exact SQL read, the connection identity, transaction isolation, returned state, version, and digest.

Place the sending transaction and reading connection side by side, each represented by its own visible session boundary.

The crucial observation is whether the committed approval claim is visible to this independent reader before the Host request is released.

If a candidate implementation fails to establish the required local commit, the display must expose that failure rather than showing a reassuring green success state.

Use silence at the critical observation moment. The learner should hear a quiet keyboard tap followed by the simulated database response.

## Scene 6 — Two callers, one authorized session, one valid claim

The test laboratory expands horizontally to reveal two independent callers.

Both use the same authorized test-session identity. This is a controlled concurrency fixture, not an endorsement of sharing personal credentials.

Caller A is displayed on the left in cool blue. Caller B appears on the right in violet.

Their requests begin together, their execution tracks advancing concurrently rather than one artificially waiting for the other.

Both target the same staged row at version 7 with digest D.

The Spring security boundary permits both requests because both are authorized.

Now follow each caller into WorkbenchService and the transaction boundary.

Both attempt a guarded compare-and-set operation against the same record.

Show the database's concurrency behavior as a physically observable event. One eligible transaction acquires the successful claim, advances the row according to the fixture's declared transition, and commits. The competing operation discovers that the original version-and-digest condition no longer matches.

Its affected-row count is zero.

The second caller cannot legitimately proceed as another successful approval merely because it passed security.

The winning route continues toward HostGateway. The losing route terminates with a clear conflict or already-claimed disposition.

The learner can switch between alternate simulated schedules to see how transaction timing affects the intermediate observations without changing the required invariant.

An animation highlights the critical difference:

**Authorization allows a request to attempt approval. Compare-and-set determines whether that request successfully claims the current intent.**

The test should make incorrect double-claim behavior unmistakable if a faulty implementation permits it.

## Scene 7 — The remote effect that cannot be rolled back

The camera follows the winning approval from WorkbenchService to HostGateway and then across the remote boundary to Host.

This boundary looks physically different from the local transaction. The local database remains inside the application's transactional domain. The Host appears in an independently operating environment connected through a network path.

HostGateway sends the authorized request once.

Inside the remote environment, the fake Host receives the request. In this controlled branch, the Host performs its simulated remote operation and emits an internal completion observation.

The response begins traveling back.

Then the network connection fails.

The response disappears from the caller's reachable path.

Use a subtle audio interruption, a flicker across the network telemetry, and a sudden disappearance of the returning response signal.

Do not erase the Host's earlier activity.

The local database transaction cannot roll back an already completed remote effect.

The caller now faces an ambiguous result.

Show three separate statements of evidence: the local approval claim committed, the Host request was transmitted, and the reply was not received. Host-side completion is visible only when its own evidence is inspected.

A response timeout must not be represented as proof that the Host did nothing.

Marcus says:

"If the reply never came back, we don't get to pretend the send never happened."

The learner investigates how the system can use retained evidence and authorized status or reconciliation mechanisms to establish what is known without blindly replaying the remote request.

The support ticket remains unresolved until sufficient evidence exists.

## Scene 8 — The SDLC: correction, verification, and review

Return to the software engineering workspace.

The atmosphere has changed from uncertain investigation to deliberate engineering.

The pull request now carries concrete findings from the controlled experiments.

A large monitor displays the engineering lifecycle: incident, reproduction, diagnosis, correction, verification, review, release, and post-release observation.

Priya revises the implementation to retain an explicitly executed `TransactionTemplate` for the short local claim. The Host call remains outside that transaction.

The original proposed private annotated helper is removed or revised so the code no longer depends on a self-invocation creating a transaction.

Elena reviews the change against the required behavior, not merely the number of lines removed.

Automated integration tests exercise the staged row, independent database connection, Host pause, competing approval requests, and lost-reply condition.

A test console shows the observed schedule, affected-row counts, commit markers, invocation counts, and evidence identities.

Do not make every test green automatically. Let the flawed implementation produce visible failures in the exercises designed to expose it. Show the corrected implementation satisfying those same obligations.

The CI environment is detailed and active: pipeline progress, test runners, source revision identity, failure reports, and review commentary are displayed on real workstation screens.

The team verifies that:

- The approval's local claim is committed before the Host call.
- The competing caller cannot successfully claim the same original intent.
- The remote call is not accidentally executed twice.
- The lost reply produces an honest uncertain state.
- The relevant schema remains managed by Flyway.
- Tests demonstrate the required ordering using separate database connections.

A final review discussion occurs beside the code.

Elena asks:

"Are we proving the transaction boundary, or are we proving that the happy path happened to pass?"

The engineer points to the independent database observation and the controlled Host timeline.

The answer is now supported by evidence.

## Scene 9 — Release and operational verification

**Location: Production operations center.**

The corrected change enters a controlled release sequence after its required checks and approvals.

The scene shows realistic deployment and application-observability surfaces, but does not invent a successful outcome before the evidence is available.

SREs work actively at laptops, comparing the candidate's verified behavior with operational observations.

Telemetry scrolls continuously through structured application logs, transaction observations, guarded UPDATE results, HostGateway request records, latency measurements, error classifications, and correlation identifiers.

The screens are physically part of detailed 3D laptop objects. Characters type, scroll, move their hands across trackpads, and discuss the changing results.

One engineer examines approval claim latency. Another checks the relationship between committed local claims and outbound Host requests.

When an operational observation matches the expected sequence, the corresponding step illuminates along the same spatial circuit used during the integration test.

When evidence is missing, the step remains visibly unresolved.

No HTTP response, deployment status, green pipeline indicator, or successful Host send is allowed to substitute for confirmation of the actual promised result.

The release is evaluated against the incident's acceptance criteria.

## Scene 10 — Back to the person who was waiting

Return to Avery's retail store.

The lighting now feels softer. It is another business day, and Avery is completing the settlement activity that originally triggered the support request.

The application displays a confirmed state supported by the relevant operational and settlement evidence. The screen should show the actual business result being verified, not merely an engineering deployment message.

Avery checks the reconciliation result against the expected transaction information.

The camera moves from the application to Avery's face. The tension gives way to a small, believable expression of relief.

Avery calls Ren:

"Okay. I can see the result now, and it matches what we're expecting."

Ren verifies the ticket's acceptance conditions and supporting evidence before recording resolution.

The incident timeline now connects the original report, support ticket, reproduction, pull request, integration tests, review, release, operational observations, and customer confirmation.

Use a restrained, warm resolution soundtrack. Avoid exaggerated celebration; the emotional payoff is the restoration of confidence.

The scene ends with the engineering team returning to ordinary work while the retailer continues normal business.

The support ticket closes only after the customer-visible outcome has been established.

## Interactive learning experience

The complete experience should preserve spatial exploration and meaningful learner participation.

At critical moments, pause the story and invite the learner to inspect the relevant objects and evidence. The learner should be able to investigate Spring proxy interception, compare the annotated private helper with TransactionTemplate, examine the staged database row, advance competing callers, inspect the separate reader connection, and determine what a lost Host response actually proves.

Provide selectable technical objects with detailed inspection panels containing their responsibilities, transaction context, connection identity, relevant source code, current state, and observable evidence.

Allow learners to compare a flawed candidate implementation against the corrected realization. Keep the same initial fixture and declared acceptance criteria so differences are attributable to the implementation and chosen schedule.

Use cinematic camera direction to guide attention naturally, but preserve free camera control and independent object interaction. The experience must remain an actual spatial simulation, never a prerecorded video or flat photographic stage.

The five lesson paths must remain distinguishable within the continuous story: **04.1 JdbcClient, Flyway and local consistency; 04.2 TransactionTemplate versus proxy interception; 04.3 Compare-and-set protects intent; 04.4 The remote effect cannot be rolled back; and 04.5 Concurrent approval and transaction isolation.**

Where parallelism occurs, display the concurrent execution paths simultaneously and show where they compete or converge. Runtime invocations should have observable direction and timing. Teaching-category outlines may group objects visually but must never be misrepresented as processes, ownership boundaries, or transactions.

## Sound, performance, voice, and emotional direction

Make sound part of the lived environment.

Use understated retail ambience, ringing support phones, office conversation, keyboard sounds, chair movement, computer fans, notification sounds, and faint HVAC noise. The integration laboratory introduces subdued electronic tones synchronized to significant execution events.

Voice performances should sound natural and conversational, not like a synthetic narrator reading a technical manual.

Avery speaks with mounting concern as the unresolved business task interferes with closing. Ren is empathetic, calm, and precise. Priya initially sounds confident about the implementation and gradually becomes more curious as the tests challenge the assumption. Elena is inquisitive and disciplined rather than accusatory. Marcus speaks with operational urgency, carefully distinguishing observed facts from unproven explanations.

Give conversations natural interruptions, thinking pauses, gestures, eye contact, and changes of attention between people and screens.

Use a deliberate rhythm: establish the incident at a human pace, accelerate during escalation and engineering investigation, slow dramatically at transaction and concurrency boundaries, then return to normal human pacing during verification and resolution.

The critical pause at the fake Host should feel especially important. Let the learner absorb the contrast between the request being received and the local commit becoming independently observable.

Color should communicate consistent meaning across the technical world: cyan for active runtime invocation, amber for local transaction scope and unresolved obligations, violet for competing execution, red for demonstrated violations, and restrained green for verified conditions. Never turn a condition green merely because the animation reached its endpoint.

## Final learning outcome

The entire experience should leave learners with a precise understanding of why passing unit tests and attaching a Spring annotation are insufficient to establish transactional correctness.

They must be able to explain why a private helper called through `this` does not pass through the usual Spring proxy interception boundary, why an explicitly executed TransactionTemplate establishes a different execution path, why compare-and-set protects against concurrent approval of stale intent, and why a committed database transaction cannot undo an independent remote Host effect.

Most importantly, learners must connect those technical conclusions to the original customer incident.

The story is not complete when the source code compiles, the CI pipeline succeeds, the database row changes, or an HTTP call returns.

**The engineering obligation closes when the approved local state, authorized remote effect, and customer-visible result are supported by evidence appropriate to each boundary—and uncertainty remains visible wherever that evidence is insufficient.**

End with the camera slowly pulling back from Avery's resolved business task, through the support and engineering environments, revealing the connected spatial execution circuit.

The final spoken line, delivered by Elena with quiet confidence:

**"The approval was authorized. The claim was committed. The Host effect was verified. And the customer can finally complete the work. That's what we needed to prove."**