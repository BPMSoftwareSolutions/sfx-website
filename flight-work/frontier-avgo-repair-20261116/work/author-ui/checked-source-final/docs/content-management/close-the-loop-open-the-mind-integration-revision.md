When I start building a product, I begin with something I already know:

**Whatever we implement will need to change.**

We are working with what we understand today. Once people use the product, once we connect the systems, once we see the actual workload, we will know more.

I want the architecture to make room for that learning.

My first thought is about the person who will experience what we build. What will they need to do? What might they want to do differently? Where should we give ourselves room to discover a better experience?

That brings me to two questions:

> **What needs to be able to change that matters to the user?**
>
> **What must remain stable to enable and reinforce that change?**

The relationship between those answers is the first loop I close. Boundaries and contracts come next, to protect that relationship.

Then I do it again wherever the work reveals another need for stability and change.

**Closing the loop is not something we save for the end of the project. It is how we open possibilities throughout the project.**

## Start with an integration people actually need

Imagine a project that brings customer data from Salesforce into an Oracle database. A related business process also needs to connect with J.P. Morgan.

The operations team needs to move work forward without reentering information. They need to know which records are ready, which operations have completed, and which need attention.

We have an idea of the result we want. We have not settled every field mapping, every delivery decision, or every detail of the working experience.

That is where architectural optionality becomes practical. We need to learn without turning each discovery into a rewrite of the integration.

I do not begin by choosing a connector or drawing every component. I begin with what needs room to change.

Perhaps the customer information we collect will expand. Perhaps the operations team will need a different way to review exceptions. Perhaps we will discover that work should be processed in groups rather than one item at a time.

Those possibilities give us somewhere concrete to start.

## Close the first loop: what varies, and what supports it?

Start with the customer data.

We need room to change which Salesforce fields we use and how we translate them into the information the business process needs.

What must hold steady underneath that freedom?

For this example, we establish that a record must remain associated with the correct customer, and that translating its representation must preserve the agreed meaning of its values. We also need to identify where the information came from so that an operations user can investigate a problem.

Now we can describe the relationship clearly:

**The source mapping can vary. Customer identity, agreed meaning, and source traceability must be preserved.**

That closes the first loop. We have identified a useful area of change and the stable obligations that support it.

We have not completed the whole architecture. We have established a foundation for this part of the work.

Already, the discussion opens up. We can explore alternative mappings and representations without treating customer identity as something to reinvent with every variation.

## Close the next loop: boundaries and contracts

Now boundaries have a reason to form.

The part that interprets Salesforce data needs responsibility for translating its source-specific representation. The part that stores the resulting business record needs responsibility for persistence. The part that communicates with the external service needs responsibility for that service's exchange.

We want those responsibilities separated because we want to change their details independently while preserving the business obligations between them.

Then we establish the contracts at those handoffs.

For our example, we specify what an accepted customer record must contain, how its source is identified, how an invalid record is reported, and what a successful storage acknowledgment actually confirms.

A successful write to Oracle means the record was stored. It does not, by itself, mean a subsequent operation with J.P. Morgan has completed.

That distinction belongs in the agreement between the parts, not in somebody's memory.

We implement the checks that enforce those agreements. A source mapping that produces the wrong shape is rejected at its handoff. A record that cannot be accepted produces an identifiable failure rather than disappearing.

Now the next loop is closed: the relationship between stability and variability has boundaries and contracts that protect it.

**We can revise a compatible source mapping without rewriting persistence. We can revise a service-specific translation without making the screen understand that service's format.**

That is freedom we can use on the project, not a general claim that the system is flexible.

## Learning reveals the next loop

As implementation progresses, suppose we discover that an external operation takes too long for a person to wait on the submission screen.

This is not an abstract performance discussion. Someone is looking at the screen wondering whether their work went through.

We return to the same two questions.

What needs to change? The way the work is delivered and the way the person experiences waiting. Perhaps they should receive an acknowledgment, continue with other work, and return to the result later.

What must remain stable? The system must preserve the identity of the request and report its actual progress. Accepting a request must not be presented as completing it.

**Delivery timing and presentation can vary. The identity and meaning of the work's status must remain dependable.**

That is the next invariant–variability loop.

From there, we establish a boundary between accepting work and completing it. We define the contract for acknowledgment, progress, and the terminal result. We decide how pending, failed, and completed work will be represented and observed.

Now the UX team has options. They can explore a progress view, a work queue, or a notification that brings the person back when something changes. Those experiences consume the same agreed status meanings rather than inventing their own definition of completion.

The execution team can explore how to deliver the work without requiring the user to remain on the page.

We have closed another loop, and another area of creativity has opened.

## A bottleneck takes us back down the stack

Now suppose a volume test reveals a different problem: the first implementation writes records to Oracle individually, and that approach is too slow for the workload.

We apply the same process at the storage boundary.

What needs room to change? Batch size, write scheduling, and the persistence strategy.

What must remain stable? An acknowledgment must correspond to records actually stored. Each record's outcome must remain identifiable. A change in processing strategy must not turn a partial failure into an apparent complete success.

That gives us the stable relationship we need before selecting an optimization.

Next, we establish what the storage contract must report when records are processed together. If some records succeed and others fail, the caller must be able to distinguish them. If the operation is all-or-nothing, that behavior must be explicit instead.

With the chosen behavior enforced, we can experiment with the implementation behind that contract. We can compare performance without asking the operations screen to understand batch internals.

We started near the user, moved into data translation, returned to the experience of waiting, and moved down into persistence.

**At every point, we are closing the same kinds of loops around different discoveries.**

## The foundation is established repeatedly

There is not one set of invariants at the bottom of the system and unrestricted change everywhere above it.

Each part can support consumers of its own. Each can reveal another relationship between what must remain dependable and what needs freedom to change.

In our integration, the data translation supports the business process. The persistence capability supports the integration. The status contract supports the user experience. Within that experience, we may discover further stable interactions that support different layouts and ways of working.

We do not need to settle all of these at once. We establish them as the work reveals what needs support.

The sequence stays simple: identify the needed variability, establish the invariants that reinforce it, then set the boundaries and contracts that make the relationship dependable.

Repeat that work wherever the next opportunity or bottleneck appears.

## See the freedom in an actual change

The practical test is what the team can now do.

A Salesforce mapping changes. We check that the resulting customer record still satisfies the agreed identity, meaning, and traceability requirements. Persistence does not need to be rewritten merely because the source representation changed.

The storage strategy changes. We check its outcome reporting against successful writes, rejected records, and partial failures. The user experience continues to rely on the same business status meanings.

The screen changes. A designer replaces the original waiting page with a work queue. The new presentation does not acquire authority to declare unfinished work complete.

These are the changes we wanted to make independently. The checks give us evidence that the supporting obligations still hold.

That is how we learn whether a closure has created the freedom we intended.

## Close the loop. Open the mind.

The first closure happens when we establish what needs to change and what must remain stable to support it.

The next closure happens when boundaries and contracts make that relationship dependable.

Then the work teaches us something else. We find another opportunity, another consumer need, or another bottleneck. We apply the same reasoning again, up and down the system.

We are not trying to close off future learning. We are making decisions dependable enough that learning does not force us to reopen everything around them.

That is what makes this process exciting to me. Each closure gives us something we can rely on—and room to explore what we could not see before.

**The foundation remains stable. The discoveries and decisions remain open.**

**Close the loop. Open the mind. Then do it again where the work takes you.**
