# Spring Bootcamp — A Course Inside the Principal Software Engineering Path

Spring Bootcamp is where the principal engineering path starts reading a working system. You’ll use Java and Spring to see who can act, what happens when they do and which guarantees hold when a dependency fails. Then you’ll use those same questions to judge a change and explain how it would affect other teams. [Principal engineering path](PRINCIPAL-PATH.md)

In each lesson, start with something the service has to get right. Find the code that makes it work, then ask how it could fail or how a change might affect it. Bring back evidence and explain which decisions the shared service lets each product team stop making.

## Principal engineering crosswalk — all 36 Spring lessons

| Spring lesson | Principal competencies | Concrete engineering pressure / downstream benefit |
|---|---|---|
| `00.1` | PE-01 / PE-07 | Let the app show what it knows and the Host report what ran. Web and desktop teams can then show the same result. |
| `00.2` | PE-01 / PE-07 | Bean discovery tells you how the object is wired. A call through the real bean is where you test security and transactions. |
| `00.3` | PE-01 / PE-07 | A repository test and a live receipt answer different questions. Look at what each one actually observed before saying the system is ready. |
| `01.1` | PE-02 / PE-06 | A final field can still point to a mutable object. Changing a shared setting inside a request can affect the next caller. |
| `01.2` | PE-02 / PE-06 | Constructor injection makes the dependencies visible. Test a replacement against the same contract before switching beans. |
| `01.3` | PE-02 / PE-06 | Put cleanup where every caller gets it. A closed window shouldn’t leave a worker or response body consuming capacity. |
| `01.4` | PE-02 / PE-06 | A record clarifies which values an object carries. Virtual threads make waiting cheaper. Follow each guarantee to the code that actually enforces it. |
| `02.1` | PE-01 / PE-06 | Keep request handling in the controller so a change to an approval rule doesn’t require rewriting the web flow. |
| `02.2` | PE-01 / PE-06 | Put the check in the shared consumer boundary before any effect. Then every adapter uses the same rule. |
| `02.3` | PE-01 / PE-06 | The view can change how it presents a result while the service still owns what that result means. |
| `02.4` | PE-01 / PE-06 | Use a request-level test to show how the web layer applies security checks and handles errors. |
| `03.1` | PE-03 / PE-01 | Use the filter chain for shared HTTP checks. Keep the rules that also apply to desktop and in-process calls in the service. |
| `03.2` | PE-03 / PE-01 | Proving who someone is and deciding what they can do are separate checks. Each consumer should inherit the same decision. |
| `03.3` | PE-03 / PE-01 | Show where the proxy applies method security, including when a caller reaches the service without an HTTP request. |
| `03.4` | PE-03 / PE-01 | Check session and ownership in the shared service so JavaFX callers get the same protection as browser callers. |
| `04.1` | PE-02 / PE-04 | Show which rules the database enforces, who owns schema changes and where the local transaction ends. |
| `04.2` | PE-02 / PE-04 | Keep the rule that the database must commit the claim before the Host call, even if you change where the SQL lives. |
| `04.3` | PE-02 / PE-04 | Let one conditional write choose the winner. Product teams can then reuse the service without solving the race again. |
| `04.4` | PE-02 / PE-04 | Have the app show what it knows after an interrupted approval. A missing result must never turn into a second send. |
| `04.5` | PE-02 / PE-04 | Show that two concurrent approvers can send at most once, even when a subsequent read shows UNCERTAIN. |
| `05.1` | PE-04 / PE-07 | Put the HTTP contract, deadlines and credential handling in the Host gateway so every caller gets the same behavior. |
| `05.2` | PE-04 / PE-07 | Choose when to retry per operation. Retrying admitRun blindly can send the same approval twice. |
| `05.3` | PE-04 / PE-07 | Bound the stream and the UI’s polling. Keep evidence for any event you tell the user they observed. |
| `05.4` | PE-04 / PE-07 | Closing observation stops the local read. Tell the user separately what you know about the admitted run. |
| `06.1` | PE-01 / PE-07 | A module can own code that is public in Java and still keep it out of another module’s supported interface. |
| `06.2` | PE-01 / PE-07 | Choose the test that can actually see the claim. A unit, load or live operations test answers a different question from a contract test. |
| `06.3` | PE-01 / PE-07 | A response body can match its schema and still give the customer the wrong answer. |
| `06.4` | PE-01 / PE-07 | A passing build can qualify the code for review. Deployment still needs evidence for the resources and authority it will actually use. |
| `07.1` | PE-04 / PE-06 | Use profiles to vary resources across environments while keeping one implementation. |
| `07.2` | PE-04 / PE-06 | Check the process, database, Host and customer journey separately. Each can fail while another still works. |
| `07.3` | PE-04 / PE-06 | Bound concurrent work and give shutdown a clear owner so one busy peer can’t consume all remaining capacity. |
| `07.4` | PE-04 / PE-06 | Let the browser and JavaFX change their UX independently. Have both use the same service contract for approving a request. |
| `08.1` | PE-01 / PE-05 / PE-07 | Start with the one promise the feature has to keep. Make it specific enough to test before choosing an implementation. |
| `08.2` | PE-01 / PE-05 / PE-07 | Find the first point where the options behave differently. Judge that change against the guarantee the customer depends on. |
| `08.3` | PE-01 / PE-05 / PE-07 | Say what test would change your mind about security, reliability, scale, maintenance or rollback. |
| `08.4` | PE-01 / PE-05 / PE-07 | Explain why the decision is reversible, what could prove you wrong and how the change helps other teams do their work. |

Work through the Spring approval review, then take the same questions to an incident or a migration. In the capstone, show where the shared service owns a decision, what happens under failure, how to roll back and what changes for the teams adopting it.

---

# Spring Bootcamp — Complete Curriculum Design

**Design syllabus:** 9 modules, 36 specified lessons. Only lesson 04.2 is interactive. This is not a claim that 36 instructional lessons are fully authored, tested or deployed.

## Learning promise

By the end, you’ll be able to follow a real request through Spring and explain where the app checks access and commits data. You’ll compare designs and point to the code or test behind each claim.

### Intended audience

For experienced backend and platform engineers. Refresh your Java syntax as needed.

### Prerequisites

- Java 21 JDK
- Maven wrapper
- Ability to read Java and HTTP requests

## Teaching format

Follow the [authoring standard](AUTHORING.md): open with the governing invariant and the business promise, then the scenarios and their evidence, then the code that realizes them. At execution realization, give the learner pinned code, a realistic input and the mechanism that makes the outcome worth predicting. Ask for a trace, counterexample, test result or review decision that could be wrong. An explanation should say where the guarantee comes from, which assumption matters and what the cited evidence leaves unproven.

The [course](course.html) links all 36 investigations to their source and names the evidence to bring. Use the interactive cycle **Inspect → Predict → Compare/Test → Explain → Assess → Reinforce** for the worked lab. Definitions help the learner read the code. Assessment uses attributable attempts and a rubric.

Course references open the pinned source in Learning Studio. The language profile determines token colors and indentation using the Workbench's monospace typography. Keep the original line numbers and whitespace, mark the cited line, and keep the path and revision visible. Documents use the Workbench's readable content layout. Editor highlighting describes syntax. A highlighted type name does not establish its runtime binding.

Pair code-backed reasoning with a collapsed **Reveal code** control and, beside it, a **Reveal flow** of its own: the path that code takes, with what the code carries out marked. Give each answer or comparison lane the lines that support its own claim and the path its own code takes, then name what to look for in the excerpt. Keep the learner on the page with their draft or answer in place. Use pinned line references for repository code and label proposed refactors or test fragments at the point of reading.

## Full module and lesson map


### Module 00 — Follow a Real Enterprise Request
**Outcome:** Trace an actual request from presentation through governed authority to observable outcome.

**00.1 Map the source and ownership**
- A support engineer opens an already approved request in the browser while a desktop operator opens the same record.
- Trace both reads to the ledger that looks up a record by owner. For each step, say whether the app or the Host can prove what happened.
- **What to bring.** Draw the call path and mark four boundaries. Include a call log that shows neither read admits a run.
- Source: [`docs/architecture.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/architecture.md)
- Source: [`src/main/java/com/sidefx/consumer/ConsumerApplication.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/ConsumerApplication.java)

**00.2 Understand the Spring entry point**
- A unit test creates WorkbenchService with new and passes. The same call behaves differently when Spring supplies the service.
- Which parts work because the constructor received its dependencies? Which need Spring’s advice? Follow the service reference the web adapter actually receives.
- **What to bring.** Draw the managed and directly constructed calls side by side. Show separately where authorization and transaction advice run.
- Source: [`src/main/java/com/sidefx/consumer/ConsumerApplication.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/ConsumerApplication.java)

**00.3 Classify claims and evidence**
- A run read says completed, the output says NOT_FULFILLED, and the workbench has a validated transport receipt.
- For each status, say what evidence supports it. What would you tell the customer, and what would you verify before saying the business objective was met?
- **What to bring.** Make one row each for completion, integrity and fulfillment. For each claim, name the evidence and what it leaves unresolved.
- Source: [`README.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/README.md)
- Source: [`docs/implementation-status.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/implementation-status.md)


### Module 01 — Java 21 & Spring Dependency Injection
**Outcome:** Explain Java object semantics and Spring-managed dependency construction.

**01.1 private, final and object identity**
- A teammate wants each request to set transaction propagation on the shared TransactionTemplate. They point out that the field is still final.
- Have A change the setting, B change it again, and then A call execute. Explain what Java’s final-field rules guarantee after construction and what can happen when someone changes the shared object later.
- **What to bring.** Use the Java Memory Model to explain the difference. Show a schedule where both requests use the same template but one gets the other’s setting.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)

**01.2 Constructor injection and bean selection**
- You add a reporting datasource and its transaction manager alongside the consumer database.
- Follow the JdbcClient and PlatformTransactionManager that the constructor receives. Could the service open a transaction on one datasource and update the row through another?
- **What to bring.** Draw the beans and the datasource each uses. Force a rollback and read the workbench row through a separate connection to check that it hasn’t changed.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)

**01.3 Bean lifecycle and cleanup**
- Someone closes the desktop window while the worker is waiting for a server-sent event (SSE).
- Follow the stream, response body and cancel signal through the gateway. Which resources have to close, and how does the worker know it’s time to stop?
- **What to bring.** Use a latch to hold the read open. Count workers and open bodies before and after shutdown, and say which work may still be running remotely.
- Source: [`src/main/java/com/sidefx/consumer/host/HostGateway.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/HostGateway.java)

**01.4 Java records and virtual threads**
- One caller hashes the original JSON bytes and then edits the parsed tree. Elsewhere, the executor switches to virtual threads while the downstream capacity limit stays the same.
- What can a Java record promise about the body it carries? Then switch to virtual threads and identify the downstream limit that still applies.
- **What to bring.** Compare the original bytes with the mutated tree. Then run a load test that counts how much downstream work is in flight as concurrency rises.
- Source: [`src/main/java/com/sidefx/consumer/host/HostResponse.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/HostResponse.java)
- Source: [`src/test/java/com/sidefx/consumer/host/HostGatewayTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/host/HostGatewayTest.java)


### Module 02 — Spring MVC & Presentation Contracts
**Outcome:** Explain binding, routing and delivery without turning HTTP controllers into domain authorities.

**02.1 Controller, model and redirect**
- A user reloads the result of approving a request after the server redirects.
- Trace the POST, redirect and GET. Which service calls run, and what still protects the API if someone sends the POST again?
- **What to bring.** Record the HTTP verbs, service calls and Host admissions. Repeat the POST with the same reviewed version.
- Source: [`src/main/java/com/sidefx/consumer/web/WorkbenchController.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/web/WorkbenchController.java)

**02.2 Contract admission before delivery**
- A submitted number passes the JSON shape check, but conversion to the shared wire representation changes its value.
- Compare the original number, canonical bytes and parsed value. Which checks must pass before a user can approve, and which checks apply to the request the app saves?
- **What to bring.** Use one number that survives conversion exactly and one that loses precision. Predict what staging returns and confirm the Host gets no admission on rejection.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)

**02.3 HTML rendering vs domain execution**
- An output contains a valid string that looks like markup, and a separate output says its objective was unfulfilled.
- What text should the renderer escape? Which status should it display unchanged? Find the code that decided what the result means.
- **What to bring.** Check that the DOM displays the markup as plain text. In a separate assertion, check that the outcome stays NOT_FULFILLED.
- Source: [`src/main/java/com/sidefx/consumer/web/WorkbenchController.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/web/WorkbenchController.java)
- Source: [`src/test/java/com/sidefx/consumer/web/WebJourneyTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/web/WebJourneyTest.java)

**02.4 MockMvc across boundaries**
- The approve controller returns a successful redirect even though several different downstream histories are possible.
- Use MockMvc to check routing and model data. Then say which claims need a database test or an HTTP fixture.
- **What to bring.** Assert CSRF handling, the redirect URL and the service arguments. Name the tests that would verify commit order and what went over the wire.
- Source: [`src/test/java/com/sidefx/consumer/web/WebJourneyTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/web/WebJourneyTest.java)


### Module 03 — Spring Security & Identity
**Outcome:** Distinguish authentication, authorization, session validity and proof of a consequential effect.

**03.1 FilterChain as an HTTP boundary**
- An engineer moves an access rule from a shared service to a servlet route.
- Try the action from the browser and from an in-process caller. Where does the servlet filter run? Where does Spring apply method advice, and where does the service check ownership?
- **What to bring.** Map the three checks. Call the managed service directly as a denied user and verify that it neither writes the row nor calls the Host.
- Source: [`src/main/java/com/sidefx/consumer/configuration/WebSecurityConfiguration.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/configuration/WebSecurityConfiguration.java)

**03.2 Host identity vs consumer authority**
- A customer retains a browser session after the upstream identity changes or can no longer be verified.
- Follow the session identity, the consumer role and the live recheck. What can the app still show, and when must it stop the operation?
- **What to bring.** Trace a valid request and one with invalid authority. Record a safe status for each and independently count any effects.
- Source: [`src/main/java/com/sidefx/consumer/identity/IdentityService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/identity/IdentityService.java)
- Source: [`src/test/java/com/sidefx/consumer/web/SignInJourneyTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/web/SignInJourneyTest.java)

**03.3 Method security and Spring proxies**
- A refactor moves an authorized operation behind a same-object helper and leaves the helper annotated.
- Draw the external call through the proxy, then the Java call on the same object. Which check still runs on the outer call? What would you test through the injected bean?
- **What to bring.** Call the injected service with and without authentication. Explain which advice a test using new would skip.
- Source: [`src/main/java/com/sidefx/consumer/ConsumerApplication.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/ConsumerApplication.java)
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)

**03.4 CSRF, session invalidation, and ownership**
- A legitimate user has two tabs open. One signs out just after the second submits an approved request.
- Follow CSRF, the local session, ownership and the Host call separately. Compare a sign-out before the final identity check with a sign-out after the Host accepts.
- **What to bring.** For each timing, record the stored status, what the browser can see and how many calls reached the Host. Which observation needs evidence outside the browser?
- Source: [`src/main/java/com/sidefx/consumer/configuration/WebSecurityConfiguration.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/configuration/WebSecurityConfiguration.java)
- Source: [`src/test/java/com/sidefx/consumer/web/WebJourneyTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/web/WebJourneyTest.java)


### Module 04 — JDBC, Transactions & Distributed Effects
**Outcome:** Predict the guarantee a local Spring transaction can and cannot provide during a remote effect.

**04.1 JdbcClient, Flyway and local consistency**
- A draft creation writes a pointer and an immutable revision, then throws before the transaction exits.
- Check what another transaction can see before and after rollback. Which rules come from Flyway’s schema, and which guarantee comes from writing both rows in one transaction?
- **What to bring.** Read both tables from a separate transaction after a rollback. Use a successful commit as your control.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)
- Source: [`src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java)

**04.2 TransactionTemplate versus proxy interception**
- The private-helper refactor passes with the default JDBC pool. What happens to the commit guarantee when you turn off auto-commit?
- Compare both versions with auto-commit on and off. Follow the call through Spring, the JDBC connection and the commit. Then predict what you’d see if the process stopped after the claim.
- **What to bring.** Record commit before send and verify visibility on a separate connection. Test two failure points and explain whether you’d merge. The interactive lab works through the full review.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)
- Source: [`src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java)

**04.3 Compare-and-set protects intent**
- Two approvals both read READY at version 7 for the same digest before either reaches the conditional UPDATE.
- Predict what each UPDATE returns and which commit makes the winner visible. What changes if you keep the SELECT but remove the conditions from the UPDATE?
- **What to bring.** Give a two-session schedule with a lock wait or conflict, affected rows and the number of Host calls. Test a stale digest separately.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)
- Source: [`src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java)

**04.4 The remote effect cannot be rolled back**
- The Host accepts the request, but the client’s response deadline expires before the full body arrives.
- Construct two histories with the same local timeout, one accepted and one never received. Decide what an operator can safely tell the customer.
- **What to bring.** A failure table with one send, no automatic replay and the remote evidence required to tell acceptance from non-delivery.
- Source: [`src/main/java/com/sidefx/consumer/host/HostGateway.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/HostGateway.java)
- Source: [`src/test/java/com/sidefx/consumer/host/HostGatewayTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/host/HostGatewayTest.java)

**04.5 Concurrent approval and transaction isolation**
- The existing latch test parks one caller in the Host stub, then starts the second approval.
- Identify when the existing test starts each caller. Add a barrier so both callers can read READY before either runs the conditional UPDATE.
- **What to bring.** Record isolation level, committed states, update counts or serialization errors, and how many calls can reach the Host.
- Source: [`src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java)


### Module 05 — Host Integration, Retry & Streaming
**Outcome:** Classify transport failures and preserve execution evidence across bounded external calls.

**05.1 RestClient transport design**
- The local HTTP stub returns a redirect and a separate run returns valid JSON with different original bytes.
- Follow where headers go, what limits the response and which bytes get hashed. What can the caller conclude when the JSON parses correctly?
- **What to bring.** Capture sanitized header names, the exact response digest and the call count. Verify that a redirect can’t forward the bearer credential to another destination.
- Source: [`src/main/java/com/sidefx/consumer/host/HostGateway.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/HostGateway.java)

**05.2 Retry policy is not a blanket default**
- Reading an existing run returns a status the gateway treats as transient. A separate call to admit a run times out.
- Read the retry rule for each operation. How many attempts and how much wait time can the read use? What happens when admission times out?
- **What to bring.** Record the operation, error or disposition, number of attempts and total deadline. Count calls at the stub so timing alone doesn’t decide the result.
- Source: [`src/main/java/com/sidefx/consumer/host/HostGateway.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/HostGateway.java)
- Source: [`src/test/java/com/sidefx/consumer/host/HostGatewayTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/host/HostGatewayTest.java)

**05.3 SSE and bounded observation**
- A peer sends keepalive lines but never finishes an event. A second peer sends many small, valid events.
- Which limits apply to event count, elapsed time and idle reads? Can the stream stay within one limit while hitting another?
- **What to bring.** Use both slow or busy streams and a clean completion as a control. Record why each ends, how many events arrive and which resources close.
- Source: [`src/main/java/com/sidefx/consumer/host/HostGateway.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/HostGateway.java)
- Source: [`src/main/java/com/sidefx/consumer/host/EventStreamParser.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/EventStreamParser.java)

**05.4 Cancellation is not revocation of execution**
- A learner closes the observation window just after a Host run starts.
- Trace what happens to the local stream and worker when the window closes. Use a later authorized read of the same run ID to check whether the Host’s status changed.
- **What to bring.** Show when the app releases the stream and what independent evidence would establish a change to the remote run.
- Source: [`src/main/java/com/sidefx/consumer/host/StreamCancellation.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/host/StreamCancellation.java)
- Source: [`README.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/README.md)


### Module 06 — Modulith, Tests & Architecture Conformance
**Outcome:** Verify that packages, services and observations preserve declared boundaries.

**06.1 Spring Modulith module boundaries**
- A module wants to reuse a neighboring module’s internal implementation because the method is already public in Java.
- Find the declared interface and the allowed dependency direction. Which import does Spring Modulith see, even though the method is public in Java?
- **What to bring.** Draw the rejected dependency and the proposed one. List the behavior you still have to test after the dependency check passes.
- Source: [`src/test/java/com/sidefx/consumer/ArchitectureTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/ArchitectureTest.java)
- Source: [`docs/architecture.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/architecture.md)

**06.2 Choose the right test boundary**
- A regression could arise in request binding, transaction ordering or the gateway’s response deadline.
- Choose a test for each hypothesis. What observation would rule it out, and what needs to stay real in the fixture?
- **What to bring.** Give one row per fixture: MVC, persistence and wire. Explain why a simpler observation couldn’t settle each question.
- Source: [`src/test/java/com/sidefx/consumer/web/WebJourneyTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/web/WebJourneyTest.java)

**06.3 Contract tests vs execution evidence**
- A Host response matches the published schema and the application keeps its original digest. The delivered business artifact has an unverified balance.
- Follow the schema check and the stored bytes, then find who can verify the balance. Which evidence supports each claim?
- **What to bring.** Show a sample receipt and what it proves. Include changed bytes and a well-formed answer with the wrong balance.
- Source: [`src/test/java/com/sidefx/consumer/host/HostGatewayTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/host/HostGatewayTest.java)

**06.4 When a passing build proves too little**
- CI is green. A rollout proposes a different datasource, runtime configuration and session authority.
- Read the fixtures behind the green tests. Which combinations did CI run, and what would you still verify in the new environment?
- **What to bring.** List what the repository tests cover, what you’d rehearse with the deployed configuration and what still needs evidence from the provider or identity system.
- Source: [`docs/implementation-status.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/implementation-status.md)
- Source: [`README.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/README.md)


### Module 07 — Operations, Runtime Profiles & JavaFX
**Outcome:** Separate application process readiness, transport availability and desktop interaction safety.

**07.1 Configuration, profiles and resource policies**
- A developer uses the default file-backed database; another runs with a different database URL and a local profile.
- Follow how the profile and environment choose the resources. Which settings could change the race, and which values are safe to include in a trace?
- **What to bring.** Compare the actual datasource kind, pool settings, timeout and test scope. Use placeholders for credentials.
- Source: [`src/main/resources/application.yml`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/resources/application.yml)
- Source: [`src/main/resources/application-local.yml`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/resources/application-local.yml)

**07.2 Actuator and the readiness contract**
- The health route answers while configured dependencies vary in availability.
- Read what the health response actually checks. Design a probe for whether customers can view their interactions. What would you still need to test before accepting new approvals?
- **What to bring.** Give expected results for process health, readiness and the viewing journey when the database is unavailable.
- Source: [`src/main/java/com/sidefx/consumer/operations/HealthController.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/operations/HealthController.java)
- Source: [`src/main/resources/application.yml`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/resources/application.yml)

**07.3 Executor bounds and shutdown**
- Workers are waiting on open response bodies, and the bounded pool has run out of slots. New client threads are still cheap to create.
- Read the limits on the executor and gateway. How many workers and open bodies can the service hold? Predict what happens at the limit, on the next request and during shutdown.
- **What to bring.** Hold a peer open. Count active work and record which requests get rejected or closed. Include the configuration and deadline used in the test.
- Source: [`src/main/java/com/sidefx/consumer/configuration/ExecutionConfiguration.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/configuration/ExecutionConfiguration.java)

**07.4 Shared service, different presentation**
- The browser and desktop call the same service but expose different navigation and session surfaces.
- Choose something web and desktop can present differently and one rule the shared service must enforce. Trace how the service checks proxy entry, ownership and authorization in each path.
- **What to bring.** Show one browser journey and one desktop journey. Test that they get the same admission decision for the same approved request.
- Source: [`src/desktop/java/com/sidefx/consumer/desktop/DesktopLauncher.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/desktop/java/com/sidefx/consumer/desktop/DesktopLauncher.java)
- Source: [`docs/architecture.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/architecture.md)


### Module 08 — Capstone: Review an Enterprise Refactor
**Outcome:** Produce a defensible, source-grounded architecture review before permitting a consequential change.

**08.1 State the feature obligation**
- A stakeholder says an approval should always either complete or let the operator try again.
- Write what the customer sees, what the app can safely do and what it still needs to learn from the Host. What would you show if two remote outcomes fit the same stored row?
- **What to bring.** For each step, name the state, owner, precondition, observable evidence and transition the service must block.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)

**08.2 Compare two implementation paths**
- The team can keep TransactionTemplate, extract a separate advised bean, or move the full operation under one database transaction.
- For each design, put the SQL and HTTP call in order. What locks or connections can stay open if the Host stalls, and what can you still roll back?
- **What to bring.** Compare all options against the same rule. Commit the guarded claim before sending, keep uncertainty visible and save the answer in a separate write.
- Source: [`src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java)

**08.3 Derive proof obligations**
- The release review cites one green persistence test and one green wire test.
- Read the order each passing fixture actually forces. Add a failure test for each gap around commit, send and saving the result.
- **What to bring.** Record where to pause, the expected state and version, and the wire count. Name one claim each fixture leaves open.
- Source: [`src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java)
- Source: [`src/test/java/com/sidefx/consumer/host/HostGatewayTest.java`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/test/java/com/sidefx/consumer/host/HostGatewayTest.java)

**08.4 Defend the engineering decision**
- A later team wants to reuse the approval mechanism from a new adapter and promises faster delivery.
- What could another adapter reuse without learning the database or Host details? Pick an operational metric and a threshold you can check with the new team.
- **What to bring.** Write down the alternatives, the owner and what triggers rollback. Before calling the mechanism reusable, bring evidence from a second adopter.
- Source: [`docs/architecture.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/architecture.md)
- Source: [`docs/implementation-status.md`](https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/docs/implementation-status.md)


## The interactive lesson: 04.2

The [interactive code review](lesson.html) asks whether an annotation-only helper preserves the actual `TransactionTemplate` boundary. The default pool can make both implementations return the same result. Disabling auto-commit and observing the row from a separate connection makes the alternatives distinguishable.

Learners predict both callers' behavior from a shared READY row and explain what remains durable at each point between claim commit, transport, remote acceptance and result retention. The [Check tab](assessment.html) identifies the limits of the existing latch and wire tests. The proposed fault schedules are exercises with expected results. The pinned source links show the implementation and fixtures that already exist.

## Assessment design for the complete course

- **Knowledge:** precise explanation of Java syntax and Spring semantics in the given context.
- **Prediction:** choose an execution outcome before looking at a trace or test.
- **Evidence:** match a claim to the exact source/test and state its scope.
- **Architecture:** compare alternatives by invariants, not by superficial amount of code.
- **Transfer:** apply the same principle to a different service or environment.

The capstone requires a named invariant, two competing designs, a behavior forecast, an evidence plan, a residual uncertainty statement and a falsifiable review disposition. A learner should be able to fail one element without losing independent evidence of others.

## Learning record minimum

`learnerId`, `courseId`, `courseRevision`, `lessonId`, `competencyIds`, `attemptId`, `responseDigest`, `evaluationProfile`, `assessmentDisposition`, `sourceRevision`, `feedbackRef`, `evaluatedAt`. Separate a source observation from an assessor interpretation and from the learner-facing competency state. Do not collect more personal data than the course legitimately needs.

## Content lifecycle

Source discovery → factual anchor verification → lesson design → learner trial → factual and pedagogical review → lesson revision → assessment verification → release. An upstream source change produces a new candidate revision; it must not silently rewrite an existing lesson’s meaning or evidence.
