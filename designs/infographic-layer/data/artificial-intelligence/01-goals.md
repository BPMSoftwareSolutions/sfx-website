---
title: "Goals"
part: 1
source: "Artificial intelligence"
publisher: "Wikipedia"
revision: 1388322894
edited: "2026-11-27T16:17:37Z"
url: "https://en.wikipedia.org/w/index.php?title=Artificial_intelligence&oldid=1388322894"
license: "CC BY-SA 4.0"
---

# Goals

*From [Artificial intelligence](https://en.wikipedia.org/w/index.php?title=Artificial_intelligence&oldid=1388322894), Wikipedia, revision 1388322894 (27 November 2026), under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). This is its Goals section, split from the copied text, with the article's citations kept as footnotes.*

The general problem of simulating (or creating) intelligence has been broken down into subproblems. These consist of specific traits or capabilities that researchers expect an intelligent system to display. The traits described below have received the most attention and cover the scope of AI research.[^a]

## Reasoning and problem-solving

Early researchers developed algorithms that imitated step-by-step reasoning that humans use when solving puzzles or making logical deductions.[^12] By the late 1980s and 1990s, methods were developed for dealing with uncertain or incomplete information, employing concepts from probability and economics.[^13]

Many of these algorithms were insufficient for solving large reasoning problems because they experienced a 'combinatorial explosion', meaning they become exponentially slower as the problems grow.[^14] Even humans rarely use the step-by-step deduction that early AI research could model. Humans solve most of their problems using fast, intuitive judgments.[^15]

Reasoning models, a type of large language model (LLM) trained to generate intermediate chains of thought, emerged in 2024, and allowed improved performance on complex problems in mathematics and coding.[^16] These models can produce incorrect outputs or 'hallucinations', unlike symbolic reasoning systems.[^17]

## Knowledge representation

> ![An ontology represents knowledge as a set of concepts within a domain and the relationships between those concepts.](https://en.wikipedia.org/wiki/Special:FilePath/General_Formal_Ontology.svg)
> *An ontology represents knowledge as a set of concepts within a domain and the relationships between those concepts.*
> ([General Formal Ontology.svg](https://en.wikipedia.org/wiki/File:General_Formal_Ontology.svg))

AI programs use knowledge to answer questions intelligently and make deductions about real-world facts.

Formal knowledge representation and knowledge engineering use symbols to represent words, concepts, and things in the world.[^18][^c] A knowledge base is a body of knowledge represented in a form that can be used by a program. An ontology is a set of objects, relations, concepts, and properties used by a particular domain of knowledge.[^24] Formal knowledge has been studied extensively since the 1970s, and researchers have developed formalisms for a wide variety of difficult domains.[^d]

The symbolic approach has difficulty with several problems: the breadth of commonsense knowledge (the set of atomic facts the average person knows is enormous),[^30] the sub-symbolic form of most commonsense knowledge (much of what people know is not represented as facts or statements that they can express verbally),[^15] and knowledge acquisition (the problem of obtaining knowledge for AI applications).[^e]

Large language models (and some other AI programs developed since 2012) do not require explicit, symbolic knowledge. They acquire knowledge by being trained on the combined text of millions of books and billions of websites. Modern AI can also learn about a domain by running experiments (as when AlphaZero learns game strategy by playing against itself). Machine learning solves the problems of general knowledge, commonsense knowledge, and knowledge acquisition, but this approach has struggled with accurate recall and valid reasoning.[^33]

## Planning and decision-making

An 'agent' is any entity (artificial or not) that perceives and takes actions in the world. A rational agent has goals or preferences and takes actions to make them happen.[^f][^34] In automated planning, the agent has a specific goal.[^35] In automated decision-making, the agent has preferences—there are some situations it would prefer to be in and some situations it is trying to avoid. The decision-making agent assigns a number to each situation (called its 'utility') that measures how much the agent prefers it. For each possible action, it can calculate the 'expected utility': the utility of all possible outcomes of the action weighted by the probability that the outcome will occur. It can then choose the action with the maximum expected utility.[^36]

In classical planning, the agent knows what the effect of any action will be.[^37] In most real-world problems, however, the agent might not understand its current situation with certainty as it is unknown or unobservable, nor might it know for certain what will happen after each possible action as it is not deterministic. It must choose an action by making a probabilistic guess and then reassess the situation to see if the action had the desired effect.[^38]

Alongside thorough testing and improvement based on previous decisions, having an explanation for why the agent took certain decisions is a way to build trust, especially when the decisions have to be relied upon.[^39]

In some problems, the agent's preferences may be uncertain, especially if there are other agents or humans involved. These preferences may be learned (e.g., with inverse reinforcement learning), or the agent can seek information to improve them.[^40] Information value theory can be used to weigh the value of exploratory or experimental actions.[^41] The space of possible future actions and situations is typically intractably large, so the agents must take actions and evaluate situations while being uncertain of the outcome.

A Markov decision process has a transition model that describes the probability that a particular action will change the state in a particular way and a reward function that supplies the utility of each state and the cost of each action. A policy associates a decision with each possible state. The policy could be calculated, e.g., by policy iteration, or determined by a heuristic or learned.[^42]

Game theory describes the rational behavior of multiple interacting agents and is used in AI programs that make decisions involving other agents.[^43]

## Learning

Machine learning is the study of programs that can improve their performance on a given task automatically.[^44] It has been a part of AI from the beginning.[^g]

> ![In supervised learning, the training data is labelled with the expected answers, while in unsupervised learning, the model identifies patterns or structures in unlabelled data.](https://en.wikipedia.org/wiki/Special:FilePath/Supervised_and_unsupervised_learning.png)
> *In supervised learning, the training data is labelled with the expected answers, while in unsupervised learning, the model identifies patterns or structures in unlabelled data.*
> ([Supervised and unsupervised learning.png](https://en.wikipedia.org/wiki/File:Supervised_and_unsupervised_learning.png))

There are several kinds of machine learning:

- Unsupervised learning analyses a stream of data, finds patterns, and makes predictions without any other guidance.[^47]
- Supervised learning requires labelling the training data with the expected answers, and comes in two main varieties: classification (where the program must learn to predict what category the input belongs in) and regression (where the program must deduce a numeric function based on numeric input).[^48]
- Reinforcement learning is when the agent is rewarded for good responses and punished for bad ones. The agent learns to choose responses that are classified as "good".[^49]
- Transfer learning is when the knowledge gained from one problem is applied to a new problem.[^50]
- Deep learning is a type of machine learning that runs inputs through biologically inspired artificial neural networks for all of these types of learning.[^51]

Computational learning theory can assess learners by computational complexity, sample complexity (how much data is required), or other notions of optimisation.[^52]

## Natural language processing

Natural language processing (NLP) allows programs to read, write, and communicate in human languages.[^53] Specific problems include speech recognition, speech synthesis, machine translation, information extraction, information retrieval, and question answering.[^54]

Early work, based on Noam Chomsky's generative grammar and semantic networks, had difficulty with word-sense disambiguation[^h] unless restricted to small domains called "micro-worlds" (due to the common sense knowledge problem[^30]). British linguist and philosopher Margaret Masterman believed it was meaning and not grammar that was the key to understanding languages,[^55] and that dictionaries and especially thesauri should be the basis of computational language structure.[^56]

Modern deep learning techniques for NLP include word embedding (representing words, typically as vectors encoding their meaning),[^57] transformers (a deep learning architecture using an attention mechanism),[^58] and others.[^59] In 2019, generative pre-trained transformer (or "GPT") language models began to generate coherent text.[^60][^61] By 2023, these models were able to get human-level scores on the bar exam, SAT (Scholastic Assessment Test), GRE (Graduate Record Examination), and many other real-world applications.[^62]

## Perception

Machine perception is the ability to use input from sensors (such as cameras, microphones, wireless signals, active lidar, sonar, radar, and tactile sensors) to deduce aspects of the world. Computer vision is the ability to analyse visual input.[^63]

The field includes speech recognition,[^64] image classification,[^65] facial recognition, object recognition,[^66] object tracking,[^67] and robotic perception.[^68]

## Social intelligence

*See also: Android (robot)*

> ![Kismet, a robot head made in the 1990s, is a machine that can recognise and simulate emotions.](https://en.wikipedia.org/wiki/Special:FilePath/Kismet-IMG_6007-gradient.jpg)
> *Kismet, a robot head made in the 1990s, is a machine that can recognise and simulate emotions.[^69]*
> ([Kismet-IMG 6007-gradient.jpg](https://en.wikipedia.org/wiki/File:Kismet-IMG_6007-gradient.jpg))

Affective computing is a field that comprises systems that recognise, interpret, process, or simulate human affect (feeling, emotion, and mood).[^70] For example, some virtual assistants are programmed to speak conversationally or even banter humorously; it makes them appear more sensitive to the emotional dynamics of human interaction, or to otherwise facilitate human–computer interaction.

However, this tends to give naïve users an unrealistic conception of the intelligence of existing computer agents.[^71] Moderate successes related to affective computing include textual sentiment analysis and, more recently, multimodal sentiment analysis, wherein AI classifies the effects displayed by a videotaped subject.[^72]

## General intelligence

A machine with artificial general intelligence (AGI) would be able to solve a wide variety of problems with breadth and versatility similar to human intelligence.[^73]

## Notes

[^a]: This list of intelligent traits is based on the topics covered by the major AI textbooks, including: Russell & Norvig (2021), Luger & Stubblefield (2004), Poole, Mackworth & Goebel (1998) and Nilsson (1998).
[^12]: Problem-solving, puzzle solving, game playing, and deduction: Russell & Norvig (2021, chpt. 3–5), Russell & Norvig (2021, chpt. 6) (constraint satisfaction), Poole, Mackworth & Goebel (1998, chpt. 2, 3, 7, 9), Luger & Stubblefield (2004, chpt. 3, 4, 6, 8), Nilsson (1998, chpt. 7–12)
[^13]: Uncertain reasoning: Russell & Norvig (2021, chpt. 12–18), Poole, Mackworth & Goebel (1998, pp. 345–395), Luger & Stubblefield (2004, pp. 333–381), Nilsson (1998, chpt. 7–12)
[^14]: Intractability and efficiency and the combinatorial explosion: Russell & Norvig (2021, p. 21)
[^15]: Psychological evidence of the prevalence of sub-symbolic reasoning and knowledge: Kahneman (2011), Dreyfus & Dreyfus (1986), Wason & Shapiro (1966), Kahneman, Slovic & Tversky (1982)
[^16]: Metz, Rachel; Bloomberg. "OpenAI releases o1 model with human-like reasoning". Fortune. Retrieved 10 June 2026.
[^17]: Garcez, Artur (30 May 2025). Vass, Steven (ed.). "Neurosymbolic AI is the answer to large language models' inability to stop hallucinating". The Conversation. doi:10.64628/AB.5gpku36ct.
[^18]: Knowledge representation and knowledge engineering: Russell & Norvig (2021, chpt. 10), Poole, Mackworth & Goebel (1998, pp. 23–46, 69–81, 169–233, 235–277, 281–298, 319–345), Luger & Stubblefield (2004, pp. 227–243), Nilsson (1998, chpt. 17.1–17.4, 18)
[^24]: Russell & Norvig (2021), pp. 272.
[^c]: Formal knowledge representations are used in content-based indexing and retrieval,[^19] scene interpretation,[^20] clinical decision support,[^21] knowledge discovery (mining "interesting" and actionable inferences from large databases),[^22] and other areas.[^23]
[^d]: A complete formal knowledge base needs to represent things such as objects, properties, categories, and relations between objects;[^25] situations, events, states, and time;[^26] causes and effects;[^27] knowledge about knowledge (what we know about what other people know);[^28] default reasoning (things humans assume are true until they are told differently and will remain true even when other facts are changing);[^29] and many other aspects and domains of knowledge.
[^30]: Breadth of commonsense knowledge: Lenat & Guha (1989, Introduction), Crevier (1993, pp. 113–114), Moravec (1988, p. 13), Russell & Norvig (2021, pp. 241, 385, 982) (qualification problem)
[^e]: Knowledge acquistion is among the reasons that expert systems proved to be inefficient for capturing knowledge.[^31][^32]
[^33]: Huang, Lei; Yu, Weijiang; Ma, Weitao; Zhong, Weihong; Feng, Zhangyin; Wang, Haotian; Chen, Qianglong; Peng, Weihua; Feng, Xiaocheng; Qin, Bing; Liu, Ting (2025). "A Survey on Hallucination in Large Language Models: Principles, Taxonomy, Challenges, and Open Questions". ACM Transactions on Information Systems. 43 (2): 1–55. arXiv:2311.05232. doi:10.1145/3703155.
[^34]: Russell & Norvig (2021), p. 528.
[^35]: Automated planning: Russell & Norvig (2021, chpt. 11).
[^36]: Automated decision making, Decision theory: Russell & Norvig (2021, chpt. 16–18).
[^f]: "Rational agent" is general term used in economics, philosophy and theoretical artificial intelligence. It can refer to anything that directs its behaviour to accomplish goals, such as a person, an animal, a corporation, a nation, or in the case of AI, a computer program.
[^37]: Classical planning: Russell & Norvig (2021, Section 11.2).
[^38]: Sensorless or "conformant" planning, contingent planning, replanning (a.k.a. online planning): Russell & Norvig (2021, Section 11.5).
[^39]: Trust, interpretability, and explainability: Russell & Norvig (2021, Section 19.9.4).
[^40]: Uncertain preferences: Russell & Norvig (2021, Section 16.7) Inverse reinforcement learning: Russell & Norvig (2021, Section 22.6)
[^41]: Information value theory: Russell & Norvig (2021, Section 16.6).
[^42]: Markov decision process: Russell & Norvig (2021, chpt. 17).
[^43]: Game theory and multi-agent decision theory: Russell & Norvig (2021, chpt. 18).
[^44]: Learning: Russell & Norvig (2021, chpt. 19–22), Poole, Mackworth & Goebel (1998, pp. 397–438), Luger & Stubblefield (2004, pp. 385–542), Nilsson (1998, chpt. 3.3, 10.3, 17.5, 20)
[^g]: Alan Turing discussed the centrality of learning as early as 1950, in his classic paper "Computing Machinery and Intelligence".[^45] In 1956, at the original Dartmouth AI summer conference, Ray Solomonoff wrote a report on unsupervised probabilistic machine learning: "An Inductive Inference Machine".[^46]
[^47]: Unsupervised learning: Russell & Norvig (2021, pp. 653) (definition), Russell & Norvig (2021, pp. 738–740) (cluster analysis), Russell & Norvig (2021, pp. 846–860) (word embedding)
[^48]: Supervised learning: Russell & Norvig (2021, §19.2) (Definition), Russell & Norvig (2021, Chpt. 19–20) (Techniques)
[^49]: Reinforcement learning: Russell & Norvig (2021, chpt. 22), Luger & Stubblefield (2004, pp. 442–449)
[^50]: Transfer learning: Russell & Norvig (2021, pp. 281), The Economist (2016)
[^51]: "Artificial Intelligence (AI): What Is AI and How Does It Work?". Built In. Retrieved 30 October 2023.
[^52]: Computational learning theory: Russell & Norvig (2021, pp. 672–674), Jordan & Mitchell (2015)
[^53]: Natural language processing (NLP): Russell & Norvig (2021, chpt. 23–24), Poole, Mackworth & Goebel (1998, pp. 91–104), Luger & Stubblefield (2004, pp. 591–632)
[^54]: Subproblems of NLP: Russell & Norvig (2021, pp. 849–850)
[^55]: Masterman, Margaret (1939). "Language, cohesion and form". Alfred University Library. Retrieved 14 July 2026.
[^56]: Masterman, Margaret. Wilks, Yorick (ed.). "Language, Cohesion and Form" (PDF). Cambridge University Press. p. 7. Retrieved 14 July 2026.
[^h]: See AI winter § Machine translation and the ALPAC report of 1966.
[^57]: Russell & Norvig (2021), pp. 856–858.
[^58]: Dickson (2022).
[^59]: Modern statistical and deep learning approaches to NLP: Russell & Norvig (2021, chpt. 24), Cambria & White (2014)
[^60]: Vincent (2019).
[^61]: Russell & Norvig (2021), pp. 875–878.
[^62]: Bushwick (2023).
[^63]: Computer vision: Russell & Norvig (2021, chpt. 25), Nilsson (1998, chpt. 6)
[^64]: Russell & Norvig (2021), pp. 849–850.
[^65]: Russell & Norvig (2021), pp. 895–899.
[^66]: Russell & Norvig (2021), pp. 899–901.
[^67]: Challa et al. (2011).
[^68]: Russell & Norvig (2021), pp. 931–938.
[^69]: MIT AIL (2014).
[^70]: Affective computing: Thro (1993), Edelson (1991), Tao & Tan (2005), Scassellati (2002)
[^71]: Waddell (2018).
[^72]: Poria et al. (2017).
[^73]: Artificial general intelligence: Russell & Norvig (2021, pp. 32–33, 1020–1021); Proposal for the modern version: Pennachin & Goertzel (2007); Warnings of overspecialisation in AI from leading researchers: Nilsson (1995), McCarthy (2007), Beal & Winston (2009)
[^19]: Smoliar & Zhang (1994).
[^20]: Neumann & Möller (2008).
[^21]: Kuperman, Reichley & Bailey (2006).
[^22]: McGarry (2005).
[^23]: Bertini, Del Bimbo & Torniai (2006).
[^25]: Representing categories and relations: Semantic networks, description logics, inheritance (including frames, and scripts): Russell & Norvig (2021, §10.2 & 10.5), Poole, Mackworth & Goebel (1998, pp. 174–177), Luger & Stubblefield (2004, pp. 248–258), Nilsson (1998, chpt. 18.3)
[^26]: Representing events and time:Situation calculus, event calculus, fluent calculus (including solving the frame problem): Russell & Norvig (2021, §10.3), Poole, Mackworth & Goebel (1998, pp. 281–298), Nilsson (1998, chpt. 18.2)
[^27]: Causal calculus: Poole, Mackworth & Goebel (1998, pp. 335–337)
[^28]: Representing knowledge about knowledge: Belief calculus, modal logics: Russell & Norvig (2021, §10.4), Poole, Mackworth & Goebel (1998, pp. 275–277)
[^29]: Default reasoning, Frame problem, default logic, non-monotonic logics, circumscription, closed world assumption, abduction: Russell & Norvig (2021, §10.6), Poole, Mackworth & Goebel (1998, pp. 248–256, 323–335), Luger & Stubblefield (2004, pp. 335–363), Nilsson (1998, \~18.3.3) (Poole et al. places abduction under "default reasoning". Luger et al. places this under "uncertain reasoning").
[^31]: Newquist (1994), p. 296.
[^32]: Crevier (1993), pp. 204–208.
[^45]: Turing (1950).
[^46]: Solomonoff (1956).
