# Natural Technical Instruction

Write every lesson as if you’re an experienced engineer walking a teammate through a real problem. Keep the technical terms that matter and explain what they do in the code the learner can see.

- Start with a situation an engineer would recognize. A teammate proposes a change, a test passes for a surprising reason, or a customer sees a result the app can’t explain yet.
- Give each sentence one job. Show what happens, explain why, and give the learner something concrete to look for in the source or test.
- Use the terms engineers actually need. For example, keep `Propagation.NOT_SUPPORTED` in the source. In the lesson say, “Spring suspends an existing caller transaction while the method runs.” Explain what that means for the call at hand.
- Ask for a decision someone could question. In feedback, explain which part of the reasoning worked and what the other choices missed. Say what a test exercised and what still needs evidence.
- Use full sentences where a learner needs an explanation. A heading can be short. Write out the relationships in the paragraphs instead of compressing them into phrases such as “source-linked topology” or “claim-before-effect invariant.”

Apply this to the catalog, lesson setup, glossary, questions, feedback, comparisons, code investigations, incident cases, labs and review instructions in every course. Keep source, identifiers, digests, answer keys, evidence labels and contract conditions exact. They give the explanation something to stand on.

During editorial review, read the changed learner-facing copy aloud in page order. If a sentence takes a second pass to say or understand, rewrite it and check it against the code or evidence again. Schema checks validate the content format. A spoken review checks whether a learner can follow the explanation.
