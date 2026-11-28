---
title: "Techniques"
part: 2
source: "Artificial intelligence"
publisher: "Wikipedia"
revision: 1388322894
edited: "2026-11-27T16:17:37Z"
url: "https://en.wikipedia.org/w/index.php?title=Artificial_intelligence&oldid=1388322894"
license: "CC BY-SA 4.0"
---

# Techniques

*From [Artificial intelligence](https://en.wikipedia.org/w/index.php?title=Artificial_intelligence&oldid=1388322894), Wikipedia, revision 1388322894 (27 November 2026), under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). This is its Techniques section, split from the copied text, with the article's citations kept as footnotes.*

AI research uses a wide variety of techniques to accomplish the goals above.[^b]

## Search and optimisation

There are two different kinds of search used in AI: state space search and local search:

### State space search

State space search searches through a tree of possible states to try to find a goal state.[^74] For example, planning algorithms search through trees of goals and subgoals, attempting to find a path to a target goal, a process called means-ends analysis.[^75]

Simple exhaustive searches[^76] are rarely sufficient for most real-world problems: the search space (the number of places to search) quickly grows to impractically large numbers. The result is a search that is too slow or never completes.[^14] "Heuristics" or "rules of thumb" can help prioritise choices that are more likely to reach a goal.[^77]

Adversarial search is used for game-playing programs, such as chess or Go. It searches through a tree of possible moves and countermoves, looking for a winning position.[^78]

### Local search

> ![Illustration of gradient descent for three different starting points; two parameters (represented by the plan coordinates) are adjusted in order to minimise the loss function (the height).](https://en.wikipedia.org/wiki/Special:FilePath/Gradient_descent.gif)
> *Illustration of gradient descent for three different starting points; two parameters (represented by the plan coordinates) are adjusted in order to minimise the loss function (the height).*
> ([Gradient descent.gif](https://en.wikipedia.org/wiki/File:Gradient_descent.gif))

Local search uses mathematical optimisation to find a solution to a problem. It begins with some form of guess and refines it incrementally.[^79]

Gradient descent is a type of local search that optimises a set of numerical parameters by incrementally adjusting them to minimise a loss function. Variants of gradient descent are commonly used to train neural networks,[^80] through the backpropagation algorithm.

Another type of local search is evolutionary computation, which aims to iteratively improve a set of candidate solutions by "mutating" and "recombining" them, selecting only the fittest to survive each generation.[^81]

Distributed search processes can coordinate via swarm intelligence algorithms. Two popular swarm algorithms used in search are particle swarm optimisation (inspired by bird flocking) and ant colony optimisation (inspired by ant trails).[^82]

## Logic

Formal logic is used for reasoning and knowledge representation.[^83] Formal logic comes in two main forms: propositional logic (which operates on statements that are true or false and uses logical connectives such as "and", "or", "not" and "implies")[^84] and predicate logic (which also operates on objects, predicates and relations and uses quantifiers such as "Every X is a Y" and "There are some Xs that are Ys").[^85]

Deductive reasoning in logic is the process of proving a new statement (conclusion) from other statements that are given and assumed to be true (the premises).[^86] Proofs can be structured as proof trees, in which nodes are labelled by sentences, and children nodes are connected to parent nodes by inference rules.

Given a problem and a set of premises, problem-solving reduces to searching for a proof tree whose root node is labelled by a solution of the problem and whose leaf nodes are labelled by premises or axioms. In the case of Horn clauses, problem-solving search can be performed by reasoning forwards from the premises or backwards from the problem.[^87] In the more general case of the clausal form of first-order logic, resolution is a single, axiom-free rule of inference, in which a problem is solved by proving a contradiction from premises that include the negation of the problem to be solved.[^88]

Inference in both Horn clause logic and first-order logic is undecidable, and therefore intractable. However, backward reasoning with Horn clauses, which underpins computation in the logic programming language Prolog, is Turing complete. Moreover, its efficiency is competitive with computation in other symbolic programming languages.[^89]

Fuzzy logic assigns a "degree of truth" between 0 and 1. It can therefore handle propositions that are vague and partially true.[^90]

Non-monotonic logics, including logic programming with negation as failure, are designed to handle default reasoning.[^29] Other specialised versions of logic have been developed to describe many complex domains.

## Probabilistic methods for uncertain reasoning

> ![A simple Bayesian network, with the associated conditional probability tables](https://en.wikipedia.org/wiki/Special:FilePath/SimpleBayesNet.svg)
> *A simple Bayesian network, with the associated conditional probability tables*
> ([SimpleBayesNet.svg](https://en.wikipedia.org/wiki/File:SimpleBayesNet.svg))

Many problems in AI (including reasoning, planning, learning, perception, and robotics) require the agent to operate with incomplete or uncertain information. AI researchers have devised a number of tools to solve these problems using methods from probability theory and economics.[^91] Precise mathematical tools have been developed that analyse how an agent can make choices and plan, using decision theory, decision analysis,[^92] and information value theory.[^93] These tools include models such as Markov decision processes,[^94] dynamic decision networks,[^95] game theory, and mechanism design.[^96]

Bayesian networks[^97] are a tool that can be used for reasoning (using the Bayesian inference algorithm),[^i][^99] learning (using the expectation–maximisation algorithm),[^j][^101] planning (using decision networks)[^102] and perception (using dynamic Bayesian networks).[^95]

Probabilistic algorithms can also be used for filtering, prediction, smoothing, and finding explanations for streams of data, thus helping perception systems analyse processes that occur over time (e.g., hidden Markov models or Kalman filters).[^95]

> ![Expectation–maximisation clustering of Old Faithful eruption data starts from a random guess but then successfully converges on an accurate clustering of the two physically distinct modes of eruption.](https://en.wikipedia.org/wiki/Special:FilePath/EM_Clustering_of_Old_Faithful_data.gif)
> *Expectation–maximisation clustering of Old Faithful eruption data starts from a random guess but then successfully converges on an accurate clustering of the two physically distinct modes of eruption.*
> ([EM\_Clustering\_of\_Old\_Faithful\_data.gif](https://en.wikipedia.org/wiki/File:EM_Clustering_of_Old_Faithful_data.gif))

## Classifiers and statistical learning methods

The simplest AI applications can be divided into two types: classifiers (e.g., "if shiny then diamond"), on one hand, and controllers (e.g., "if diamond then pick up"), on the other hand. Classifiers[^103] are functions that use pattern matching to determine the closest match. They can be fine-tuned based on chosen examples using supervised learning. Each pattern (also called an "observation") is labeled with a certain predefined class. All the observations combined with their class labels are known as a data set. When a new observation is received, that observation is classified based on previous experience.[^48]

There are many kinds of classifiers in use.[^104] The decision tree is the simplest and most widely used symbolic machine learning algorithm.[^105] K-nearest neighbour algorithm was the most widely used analogical AI until the mid-1990s, and Kernel methods such as the support vector machine (SVM) displaced k-nearest neighbour in the 1990s.[^106] The naive Bayes classifier is reportedly the "most widely used learner"[^107] at Google, due in part to its scalability.[^108] Neural networks are also used as classifiers.[^109]

## Artificial neural networks

> ![A neural network is an interconnected group of nodes, akin to the vast network of neurons in the human brain.](https://en.wikipedia.org/wiki/Special:FilePath/Artificial_neural_network.svg)
> *A neural network is an interconnected group of nodes, akin to the vast network of neurons in the human brain.*
> ([Artificial\_neural\_network.svg](https://en.wikipedia.org/wiki/File:Artificial_neural_network.svg))

An artificial neural network is based on a collection of nodes also known as artificial neurons, which loosely model the neurons in a biological brain. It is trained to recognise patterns; once trained, it can recognise those patterns in fresh data. There is an input, at least one hidden layer of nodes and an output. Each node applies a function and once the weight crosses its specified threshold, the data is transmitted to the next layer. A network is typically called a deep neural network if it has at least 2 hidden layers.[^109]

Learning algorithms for neural networks use local search to choose the weights that will get the right output for each input during training. The most common training technique is the backpropagation algorithm.[^110] Neural networks learn to model complex relationships between inputs and outputs and find patterns in data. In theory, a neural network can learn any function.[^111]

In feedforward neural networks the signal passes in only one direction.[^112] The term perceptron typically refers to a single-layer neural network.[^113] In contrast, deep learning uses many layers.[^114] Recurrent neural networks (RNNs) feed the output signal back into the input, which allows short-term memories of previous input events. Long short-term memory networks (LSTMs) are recurrent neural networks that better preserve long-term dependencies and are less sensitive to the vanishing gradient problem.[^115] Convolutional neural networks (CNNs) use layers of kernels to more efficiently process local patterns. This local processing is especially important in image processing, where the early CNN layers typically identify simple local patterns such as edges and curves, with subsequent layers detecting more complex patterns like textures, and eventually whole objects.[^116]

### Deep learning

> ![Deep learning is a subset of machine learning, which is itself a subset of artificial intelligence.](https://en.wikipedia.org/wiki/Special:FilePath/AI-ML-DL.svg)
> *Deep learning is a subset of machine learning, which is itself a subset of artificial intelligence.[^117]*
> ([AI-ML-DL.svg](https://en.wikipedia.org/wiki/File:AI-ML-DL.svg))

Deep learning uses several layers of neurons between the network's inputs and outputs.[^114] The multiple layers can progressively extract higher-level features from the raw input. For example, in image processing, lower layers may identify edges, while higher layers may identify the concepts relevant to a human such as digits, letters, or faces.[^118]

Deep learning improves the performance of computer vision, speech recognition, natural language processing, image classification and many other applications.[^9][^119]

### GPTs and LLMs

Generative pre-trained transformers (GPTs) are large language models (LLMs) that generate text based on the semantic relationships between words in sentences. Text-based GPT models are pre-trained on a large corpus of text that can be from the Internet. The pretraining consists of predicting the next token (a token being usually a word, subword, or punctuation). Throughout this pretraining, GPT models accumulate knowledge about the world and can then generate human-like text by repeatedly predicting the next token. Typically, a subsequent training phase makes the model more truthful, useful, and harmless, usually with a technique called reinforcement learning from human feedback (RLHF). Current GPT models are prone to generating falsehoods called "hallucinations". These can be reduced with RLHF and quality data, but the problem has been getting worse for reasoning systems.[^120] Such systems are used in chatbots, which allow people to ask a question or request a task in simple text.[^121][^122]

Current models and services include ChatGPT, Claude, Gemini, Copilot, and Meta AI.[^123] Multimodal GPT models can process different types of data (modalities) such as images, videos, sound, and text.[^124]

## Hardware and software

*Main articles: Programming languages for artificial intelligence and Hardware for artificial intelligence*

> ![Raspberry Pi AI Kit](https://en.wikipedia.org/wiki/Special:FilePath/Raspberry_Pi_AI_Kit_for_Raspberry_Pi_5_complete_Kit_07.jpg)
> *Raspberry Pi AI Kit*
> ([Raspberry Pi AI Kit for Raspberry Pi 5 complete Kit 07.jpg](https://en.wikipedia.org/wiki/File:Raspberry_Pi_AI_Kit_for_Raspberry_Pi_5_complete_Kit_07.jpg))

In the late 2010s, graphics processing units (GPUs) that were increasingly designed with AI-specific enhancements and used with specialized TensorFlow software had replaced previously used central processing units (CPUs) as the dominant means for large-scale (commercial and academic) machine learning models' training.[^125] Specialized programming languages such as Prolog were used in early AI research,[^126] but general-purpose programming languages like Python have become predominant.[^127]

The transistor density in integrated circuits has been observed to roughly double every 18 months—a trend known as Moore's law, named after the Intel co-founder Gordon Moore, who first identified it. Improvements in GPUs have been even faster,[^128] a trend sometimes called Huang's law,[^129] named after Nvidia co-founder and CEO Jensen Huang.

## Notes

[^b]: This list of tools is based on the topics covered by the major AI textbooks, including: Russell & Norvig (2021), Luger & Stubblefield (2004), Poole, Mackworth & Goebel (1998) and Nilsson (1998).
[^74]: State space search: Russell & Norvig (2021, chpt. 3)
[^75]: Russell & Norvig (2021), sect. 11.2.
[^76]: Uninformed searches (breadth first search, depth-first search and general state space search): Russell & Norvig (2021, sect. 3.4), Poole, Mackworth & Goebel (1998, pp. 113–132), Luger & Stubblefield (2004, pp. 79–121), Nilsson (1998, chpt. 8)
[^14]: Intractability and efficiency and the combinatorial explosion: Russell & Norvig (2021, p. 21)
[^77]: Heuristic or informed searches (e.g., greedy best first and A\*): Russell & Norvig (2021, sect. 3.5), Poole, Mackworth & Goebel (1998, pp. 132–147), Poole & Mackworth (2017, sect. 3.6), Luger & Stubblefield (2004, pp. 133–150)
[^78]: Adversarial search: Russell & Norvig (2021, chpt. 5)
[^79]: Local or "optimisation" search: Russell & Norvig (2021, chpt. 4)
[^80]: Singh Chauhan, Nagesh (18 December 2020). "Optimization Algorithms in Neural Networks". KDnuggets. Retrieved 13 January 2024.
[^81]: Evolutionary computation: Russell & Norvig (2021, sect. 4.1.2)
[^82]: Merkle & Middendorf (2013).
[^83]: Logic: Russell & Norvig (2021, chpts. 6–9), Luger & Stubblefield (2004, pp. 35–77), Nilsson (1998, chpt. 13–16)
[^84]: Propositional logic: Russell & Norvig (2021, chpt. 6), Luger & Stubblefield (2004, pp. 45–50), Nilsson (1998, chpt. 13)
[^85]: First-order logic and features such as equality: Russell & Norvig (2021, chpt. 7), Poole, Mackworth & Goebel (1998, pp. 268–275), Luger & Stubblefield (2004, pp. 50–62), Nilsson (1998, chpt. 15)
[^86]: Logical inference: Russell & Norvig (2021, chpt. 10)
[^87]: logical deduction as search: Russell & Norvig (2021, sects. 9.3, 9.4), Poole, Mackworth & Goebel (1998, pp. \~46–52), Luger & Stubblefield (2004, pp. 62–73), Nilsson (1998, chpt. 4.2, 7.2)
[^88]: Resolution and unification: Russell & Norvig (2021, sections 7.5.2, 9.2, 9.5)
[^89]: Warren, D.H.; Pereira, L.M.; Pereira, F. (1977). "Prolog-the language and its implementation compared with Lisp". ACM SIGPLAN Notices. 12 (8): 109–115. doi:10.1145/872734.806939.
[^90]: Fuzzy logic: Russell & Norvig (2021, pp. 214, 255, 459), Scientific American (1999)
[^29]: Default reasoning, Frame problem, default logic, non-monotonic logics, circumscription, closed world assumption, abduction: Russell & Norvig (2021, §10.6), Poole, Mackworth & Goebel (1998, pp. 248–256, 323–335), Luger & Stubblefield (2004, pp. 335–363), Nilsson (1998, \~18.3.3) (Poole et al. places abduction under "default reasoning". Luger et al. places this under "uncertain reasoning").
[^91]: Stochastic methods for uncertain reasoning: Russell & Norvig (2021, chpt. 12–18, 20), Poole, Mackworth & Goebel (1998, pp. 345–395), Luger & Stubblefield (2004, pp. 165–191, 333–381), Nilsson (1998, chpt. 19)
[^92]: decision theory and decision analysis: Russell & Norvig (2021, chpt. 16–18), Poole, Mackworth & Goebel (1998, pp. 381–394)
[^93]: Information value theory: Russell & Norvig (2021, sect. 16.6)
[^94]: Markov decision processes and dynamic decision networks: Russell & Norvig (2021, chpt. 17)
[^95]: Stochastic temporal models: Russell & Norvig (2021, chpt. 14) Hidden Markov model: Russell & Norvig (2021, sect. 14.3) Kalman filters: Russell & Norvig (2021, sect. 14.4) Dynamic Bayesian networks: Russell & Norvig (2021, sect. 14.5)
[^96]: Game theory and mechanism design: Russell & Norvig (2021, chpt. 18)
[^97]: Bayesian networks: Russell & Norvig (2021, sects. 12.5–12.6, 13.4–13.5, 14.3–14.5, 16.5, 20.2–20.3), Poole, Mackworth & Goebel (1998, pp. 361–381), Luger & Stubblefield (2004, pp. \~182–190, ≈363–379), Nilsson (1998, chpt. 19.3–19.4)
[^99]: Bayesian inference algorithm: Russell & Norvig (2021, sect. 13.3–13.5), Poole, Mackworth & Goebel (1998, pp. 361–381), Luger & Stubblefield (2004, pp. \~363–379), Nilsson (1998, chpt. 19.4 & 7)
[^101]: Bayesian learning and the expectation–maximisation algorithm: Russell & Norvig (2021, chpt. 20), Poole, Mackworth & Goebel (1998, pp. 424–433), Nilsson (1998, chpt. 20), Domingos (2015, p. 210)
[^102]: Bayesian decision theory and Bayesian decision networks: Russell & Norvig (2021, sect. 16.5)
[^i]: Compared with symbolic logic, formal Bayesian inference is computationally expensive. For inference to be tractable, most observations must be conditionally independent of one another. AdSense uses a Bayesian network with over 300 million edges to learn which ads to serve.[^98]
[^j]: Expectation–maximisation, one of the most popular algorithms in machine learning, allows clustering in the presence of unknown latent variables.[^100]
[^103]: Statistical learning methods and classifiers: Russell & Norvig (2021, chpt. 20),
[^48]: Supervised learning: Russell & Norvig (2021, §19.2) (Definition), Russell & Norvig (2021, Chpt. 19–20) (Techniques)
[^104]: Ciaramella, Alberto; Ciaramella, Marco (2024). Introduction to Artificial Intelligence: from data analysis to generative AI. Intellisemantic Editions. ISBN 978-8-8947-8760-3.
[^105]: Decision trees: Russell & Norvig (2021, sect. 19.3), Domingos (2015, p. 88)
[^106]: Non-parameteric learning models such as K-nearest neighbour and support vector machines: Russell & Norvig (2021, sect. 19.7), Domingos (2015, p. 187) (k-nearest neighbour); Domingos (2015, p. 88) (kernel methods)
[^107]: Domingos (2015), p. 152.
[^108]: Naive Bayes classifier: Russell & Norvig (2021, sect. 12.6), Domingos (2015, p. 152)
[^109]: Neural networks: Russell & Norvig (2021, chpt. 21), Domingos (2015, Chapter 4)
[^110]: Gradient calculation in computational graphs, backpropagation, automatic differentiation: Russell & Norvig (2021, sect. 21.2), Luger & Stubblefield (2004, pp. 467–474), Nilsson (1998, chpt. 3.3)
[^111]: Universal approximation theorem: Russell & Norvig (2021, p. 752) The theorem: Cybenko (1988), Hornik, Stinchcombe & White (1989)
[^112]: Feedforward neural networks: Russell & Norvig (2021, sect. 21.1)
[^113]: Perceptrons: Russell & Norvig (2021, pp. 21, 22, 683, 22)
[^114]: Deep learning: Russell & Norvig (2021, chpt. 21), Goodfellow, Bengio & Courville (2016), Hinton et al. (2016), Schmidhuber (2015)
[^115]: Recurrent neural networks: Russell & Norvig (2021, sect. 21.6)
[^116]: Convolutional neural networks: Russell & Norvig (2021, sect. 21.3)
[^117]: Sindhu V, Nivedha S, Prakash M (February 2020). "An Empirical Science Research on Bioinformatics in Machine Learning". Journal of Mechanics of Continua and Mathematical Sciences (7). doi:10.26782/jmcms.spl.7/2020.02.00006.
[^118]: Deng & Yu (2014), pp. 199–200.
[^9]: Deep learning revolution, AlexNet: Russell & Norvig (2021, p. 26), Christian (2020, pp. 21–22), Goldman (2022), McKinsey (2018)
[^119]: Russell and Norvig wrote: "the true reasons for the success of deep learning have yet to be fully elucidated". (Russell & Norvig 2021, p. 750)
[^120]: Metz, Cade; Weise, Karen (5 May 2025). "A.I. Hallucinations Are Getting Worse, Even as New Systems Become More Powerful". The New York Times. ISSN 0362-4331. Retrieved 6 May 2025.
[^121]: Smith (2023).
[^122]: "Explained: Generative AI". MIT News | Massachusetts Institute of Technology. 9 November 2023.
[^123]: "AI Writing and Content Creation Tools". MIT Sloan Teaching & Learning Technologies. Archived from the original on 25 December 2023. Retrieved 25 December 2023.
[^124]: Marmouyet (2023).
[^125]: Kobielus (2019).
[^126]: Thomason, James (21 May 2024). "Mojo Rising: The resurgence of AI-first programming languages". VentureBeat. Archived from the original on 27 June 2024. Retrieved 26 May 2024.
[^127]: Wodecki, Ben (5 May 2023). "7 AI Programming Languages You Need to Know". AI Business. Archived from the original on 25 July 2024. Retrieved 5 October 2024.
[^128]: Plumb, Taryn (18 September 2024). "Why Jensen Huang and Marc Benioff see 'gigantic' opportunity for agentic AI". VentureBeat. Archived from the original on 5 October 2024. Retrieved 4 October 2024.
[^129]: Mims, Christopher (19 September 2020). "Huang's Law Is the New Moore's Law, and Explains Why Nvidia Wants Arm". The Wall Street Journal. ISSN 0099-9660. Archived from the original on 2 October 2023. Retrieved 19 January 2025.
[^98]: Domingos (2015), chpt. 6.
[^100]: Domingos (2015), p. 210.
