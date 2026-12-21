# Related work, as read

Looked up on 20 December 2026. Nothing is listed that could not be opened.

How each was read is marked. **[text]**: the full text was open and the passages named were read; that is not the same as the whole paper, and whoever cites one for anything else should read it first. **[page]**: a web page. A journal or a meeting is named only where the copy that was open names it.

Under each: what it shows, with the number and where it stands; then how the work here differs.

Which behaviours research ties to personality, channel by channel, with 166 checked sources and what the village records against them: [SIGNALS.md](SIGNALS.md).

## 1. One person out of many, from what they do

**Omi, Caccia, Sarkar, Ash, Sen (2025). Generative Modeling of Individual Behavior at Scale. arXiv:2502.14998.** [text]
A style vector for each player, over shared low-rank parts of a large network. Chess: 47,864 players, 94.4 % named from 100 games (Table 1, "MHR-Maia (seen)"). Rocket League: 2,000 players, 86.7 % from 100 games (contributions, p. 2, and the section on Rocket League). The network for the second has 87.7 M parameters and 2.2 M one-against-one replays behind it.
*How we differ.* A style vector has a fixed length and is fitted afterwards, by gradient descent on stored games. Here a person is a function without a last dimension plus a short place beside it, and both move while the person plays. They show real people at scale. We have measured no real person.

**McIlroy-Young, Wang, Sen, Kleinberg, Anderson (2022). Learning Models of Individual Behavior in Chess. KDD 2022, arXiv:2008.10086.** [text]
Networks fine-tuned to one player each; the player is named among 400 in 98 % of cases (introduction, p. 2).
*How we differ.* One network a person, and thousands of games each.

**Tang, Jiao, Xue, McIlroy-Young, Kleinberg, Sen, Anderson (2025). Learning to Imitate with Less: Efficient Individual Behavior Modeling in Chess (Maia4All). arXiv:2507.21488.** [text]
Accuracy at a player's moves goes from 51.4 to 53.2 % with 20 games, where earlier work needed 5,000 (introduction). What makes it possible is a strong shared model and a start from players who are alike.
*How we differ.* The same lesson, taken further towards Bayes' rule: what people have in common and *how they differ* are both learned first, and a new person only has to be placed. Chess moves are few and considered; here there are ten ticks a second, nearly all alike.

**McIlroy-Young, Wang, Sen, Kleinberg, Anderson (2021). Detecting Individual Decision-Making Style: Exploring Behavioral Stylometry in Chess. NeurIPS 2021, arXiv:2208.01366.** [text]
98 % from 100 games (abstract); 86 % among all 2,844 players with ten thousand games or more (evaluation).
*How we differ.* It names and does not act.

**McIlroy-Young, Sen, Kleinberg, Anderson (2020). Aligning Superhuman AI with Human Behavior: Chess as a Model System. KDD 2020, arXiv:2006.01855.** [text]
Trained on people's games instead of its own, a chess network foretells people's moves better than strong engines do, and best at the strength it was trained on (abstract).
*How we differ.* It is people at one strength, not one person: our "people in general".

**Pearce, Zhu (2021). Counter-Strike Deathmatch with Large-Scale Behavioural Cloning. arXiv:2104.04258.** [text]
From 5.5 M frames (95 hours) of people's play on public servers, a network plays from the screen (abstract).
**Durst, Xie, Sarukkai, Shacklett, Frosio, Tessler, Kim, Taylor, Bernstein, Choudhury, Hanrahan, Fatahalian (2024). Learning to Move Like Professional Counter-Strike Players. Computer Graphics Forum 43(8), arXiv:2408.13934.** [text]
123 hours of professional play; a step for all players takes under 0.5 ms; judged 16 to 59 % more human-like than the rules written by hand (by TrueSkill; abstract).
*How we differ.* Both move like people, or like professionals. Neither moves like somebody.

**Lin, Chiu, Wu (2021). An Unsupervised Video Game Playstyle Metric via State Discretization. UAI 2021, arXiv:2110.00950.** [text]
Compares what two sets of records do in the *same* states. Names one of 25 styles in TORCS 69.73 % of the time, and one of 5 in RGSK 91.20 and 81.33 % (Table 1).
*How we differ.* The styles there are mostly programs with other settings. The idea, to compare only where both have been, is ours as well: a point is asked about the moments that came, never about how often they came.

**Holmgård, Green, Liapis, Togelius (2018). Automated Playtesting with Procedural Personas through MCTS with Evolved Heuristics. arXiv:1802.06881.** [text]
Players as a handful of made-up types, each with its own aims, to test levels with.
**Zhao, Borovikov, de Mesentier Silva, Beirami and others, Electronic Arts (2019). Winning Isn't Everything: Enhancing Game Development with Intelligent Agents. arXiv:1903.10545.** [text]
Agents with skill and style, for testing games and for playing in somebody's place; "style may fall out of the human-like region" when skill is trained alone (Fig. 1).
*How we differ.* A persona is a type with a name. Here nobody is given one, and the types are exactly what is refused.

**Thompson (2021). How Forza's Drivatar Actually Works. Game Developer, 1 June 2021.** [page]
The oldest product of this kind: since 2005 a racing game has learned how its owner drives (angle and speed at points of the track; a Bayesian network at first), and the car drives on against friends when they are away. How the later versions work has not been published, as the article says.
*How we differ.* It is the nearest in spirit. What is learned there is one skill on known tracks. No test of whether friends are known again was found.

## 2. Copycats

**de Haan, Jayaraman, Levine (2019). Causal Confusion in Imitation Learning. NeurIPS 2019, arXiv:1905.11979.** [text]
More to look at can make an imitator worse, because it picks up what merely goes along with the action (abstract, Fig. 1).
**Wen, Lin, Darrell, Jayaraman, Gao (2020). Fighting Copycat Agents in Behavioral Cloning from Observation Histories. NeurIPS 2020, arXiv:2010.14876.** [text]
Given the past, an imitator learns to repeat the last action. Their answer takes the last action out of what the network keeps (abstract).
**Wen, Lin, Qian, Gao, Jayaraman (2021). Keyframe-Focused Visual Imitation Learning. ICML 2021, arXiv:2106.06452.** [text]
Counting the moments at which the action changes more: 33.0 to 43.4 successes in CARLA; leaving history out half of the time, 34.0 (Table 1).
**Bansal, Krizhevsky, Ogale (2018). ChauffeurNet. arXiv:1812.03079.** [text]
Past motion is hidden in half of the examples (section 4.2); 30 M examples were not enough for cloning alone (abstract).
*How we differ.* We do three things. The network tells its own copying apart: "as it was" is an answer like any other. Changes are counted more, with the weight inside the guess as well, so that the chances stay true (docs/MATH.md, 4). And the score is asked at changes given that there was one, against a rival who always says "as it was".

## 3. Twins of people out of words and surveys

**Park, Zou, Kamphorst, Egan, Shaw, Hill, Cai, Morris, Liang, Willer, Bernstein (2024, revised 2026). AI Simulations Grounded in Rich Self-Reports Increase Accuracy and Reduce Distortion (first "Generative Agent Simulations of 1,000 People"). arXiv:2411.10109.** [text]
1,052 adults of the United States, a two-hour interview each. On the General Social Survey a language model given the interview is right 69.3 %, given survey answers 69.4 %, both 72.8 %, demographics only 60.4 %; people repeating themselves two weeks later 79.5 % (abstract).
**Toubia, Gui, Peng, Merlau, Li, Chen (2025). Twin-2K-500. arXiv:2505.17479.** [text]
2,058 people, over 500 questions: 71.72 % against 81.72 % for people repeating themselves (Table 2).
**Peng, Gui, Brucks, Merlau, Fan and others (2025, revised 2026). Digital Twins are Funhouse Mirrors: Five Systematic Distortions. arXiv:2509.19088.** [text]
19 pre-registered studies, 164 outcomes: one by one, a twin's answers go with its person's at r = 0.20 on average (abstract).
**Binz and others (2025). Centaur: a foundation model of human cognition. arXiv:2410.20268 (version 3).** [text]
A language model tuned on more than 60,000 people and 10 M choices in 160 experiments foretells people it was not trained on better than the models written for those experiments (abstract).
*How we differ.* All of these start from what people *say*, or from experiments they are set. We ask nothing. The warning in the third stands for us too: to be better than chance about *people* is easy, to be right about *this* person is not. Hence every comparison here is with people in general first.

## 4. Learning online with a kernel, and keeping it small

**Kivinen, Smola, Williamson (2004). Online Learning with Kernels. IEEE Transactions on Signal Processing 52(8), 2165–2176.** [text]
Stochastic gradient descent in the space of a kernel (NORMA), with forgetting, and worst-case bounds.
*How we differ.* The same step. Nothing here is drawn towards nothing every tick, and each held moment has a rate of its own.

**Orabona, Keshet, Caputo (2009). Bounded Kernel-Based Online Learning (Projectron). JMLR 10, 2643–2666.** [text]
Projects a new moment on those held when little is lost; a bound on mistakes holds.
**Wang, Crammer, Vucetic (2012). Breaking the Curse of Kernelization: Budgeted Stochastic Gradient Descent for Large-Scale SVM Training. JMLR 13, 3103–3131.** [text]
Removing, projecting and merging under a budget; what is lost on the whole is bounded by the mean of what is lost at each step.
*How we differ.* We merge into the single nearest one and say what that loses each time (docs/MATH.md, 5). Their bounds do not carry over, and we say so (6).

**Wilson, Hu, Salakhutdinov, Xing (2015). Deep Kernel Learning. arXiv:1511.02222.** [text]
A kernel on what a network makes of the input.
**Lee, Bahri, Novak, Schoenholz, Pennington, Sohl-Dickstein (2018). Deep Neural Networks as Gaussian Processes. ICLR 2018, arXiv:1711.00165.** [text]
A network with endlessly many units a layer and random weights is a draw from a Gaussian process.
*How we differ.* The network is frozen and the kernel over it is a plain one. No claim is made that the object *is* an infinitely wide network.

**Rahimi, Recht (2007). Random Features for Large-Scale Kernel Machines. NIPS 2007.** [text]; **Sutherland, Schneider (2015). On the Error of Random Fourier Features. arXiv:1506.02785.** [text]; **Yu, Suresh, Choromanski, Holtmann-Rice, Kumar (2016). Orthogonal Random Features. NeurIPS 2016, arXiv:1610.09072.** [text]
Waves in place of a kernel; how far off they are at most and on average; and fewer waves when they stand at right angles.
*How we differ.* Used only for the copy that may leave a device. The number needed is counted from the length of the person's function (docs/MATH.md, 12).

## 5. A prior over people, and Bayes' rule while they play

**Harrison, Sharma, Pavone (2018). Meta-Learning Priors for Efficient Online Bayesian Regression (ALPaCA). arXiv:1807.08912.** [text]
A network is trained so that Bayesian linear regression on top of it, with a learned prior, adapts to a new task online. The nearest method to section 14 of docs/MATH.md.
*How we differ.* Answers here are choices and events, not numbers, so the step is an approximate one; the place has a part for who somebody is and a part for today; and beside it stands a half that can go where nobody has gone.

**Tossou, Dura, Laviolette, Marchand, Lacoste (2019). Adaptive Deep Kernel Learning. arXiv:1905.12131.** [text]; **Bonilla, Chai, Williams (2007). Multi-task Gaussian Process Prediction. NIPS 2007.** [text]; **Rothfuss, Fortuin, Josifoski, Krause (2021). PACOH. ICML 2021, arXiv:2002.05551.** [text]
Kernels and priors learned from many tasks for a new one; the last with a bound on how well that carries over, which says in our terms that S has to come from *enough people*.

**Ollivier (2018). Online Natural Gradient as a Kalman Filter. arXiv:1703.00209.** [text]
The extended Kalman filter on a model's parameters and the online natural gradient are the same thing (abstract). So the step of section 14 has two names.
**Chang, Durán-Martín, Shestopaloff, Jones, Murphy (2023). Low-rank Extended Kalman Filtering for Online Learning of Neural Networks from Streaming Data. CoLLAs 2023, arXiv:2305.19535.** [text]
The same step for a whole network, with a cheap form for what is unsure.
*How we differ.* Only 4 × 48 numbers are treated so, hence exactly and not in a cheap form.

**Kunstner, Balles, Hennig (2019). Limitations of the Empirical Fisher Approximation for Natural Gradient Descent. NeurIPS 2019, arXiv:1905.12558.** [text]
The squares of the slopes that really came are not how curved the loss is, unless the model is right.
*Why it is here.* We made this mistake in the trainer and it hid what acts tell about people (docs/MATH.md, 14.4).

**Kakade, Ng (2004). Online Bounds for Bayesian Algorithms. NIPS 2004.** [text]
Theorem 2.2: whatever comes, Bayes' rule loses at most ‖θ*‖²/2ν² plus half a logarithm a dimension more than the best fixed θ*.
*How we differ.* Our 14.11 is that theorem for several answers and for a prior with a shape.

**Angelopoulos, Jordan, Tibshirani (2025). Gradient Equilibrium in Online Learning. arXiv:2501.08330.** [text]
With a constant rate the mean of the slopes goes to nothing on any sequence as long as the iterate grows slowly (Propositions 2 and 3).
*How we use it.* Cell by cell: at each kind of moment held (docs/MATH.md, 6.3).

## 6. Acts in time

**Mei, Eisner (2017). The Neural Hawkes Process. NeurIPS 2017, arXiv:1612.09328.** [text]; **Du, Dai, Trivedi, Upadhyay, Gomez-Rodriguez, Song (2016). Recurrent Marked Temporal Point Processes. KDD 2016.** [text]
Which event and when, from a rate for each kind that goes up and down with what has happened.
*How we differ.* The rate is constant within a tick and depends on what is in sight, with the things themselves as the marks. Nothing having been done counts, tick by tick.

## 7. Better at it, and still them

**Jacob, Wu, Farina, Lerer, Hu, Bakhtin, Andreas, Brown (2022). Modeling Strong and Human-Like Gameplay with KL-Regularized Search (piKL). arXiv:2112.07544.** [text]
Held near a policy learned from people, search in chess and Go foretells people better *and* plays better than imitation alone; in no-press Diplomacy equally human and much stronger (abstract).
**Bakhtin, Wu, Lerer, Gray, Jacob and others (2022). Mastering the Game of No-Press Diplomacy via Human-Regularized Reinforcement Learning and Planning (Diplodocus). arXiv:2210.05492.** [text]
200 games with 62 people: first and third by Elo (abstract).
**Hu, Wu, Lerer, Foerster, Brown (2022). Human-AI Coordination via Human-Regularized Search and Learning. arXiv:2210.05125.** [text]
The same for Hanabi with people as partners.
**Cornelisse, Vinitsky (2024). Human-compatible Driving Partners through Data-regularized Self-play Reinforcement Learning (HR-PPO). RLC 2024, arXiv:2403.19648.** [text]
With 30 minutes of imperfect human driving: goals reached 93.35 %; at λ = 0.06 the distance from human driving falls from 1.32 to 0.54, for about 1 % fewer goals (results, Fig. 3).
**Cornelisse, Hunt, Zhang, Doulazmi, Joseph, Fernández Fisac, Vinitsky (2026). Human-like Autonomy Emerges from Self-play and a Pinch of Human Data. arXiv:2606.19370.** [text]
30 minutes to 3 hours of human driving with self-play at scale; 15 hours on one consumer card (abstract).
**Silver, Allen, Tenenbaum, Kaelbling (2018). Residual Policy Learning. arXiv:1812.06298.** [text]
A correction that starts at nothing is learned on top of a policy that works.
*How we differ.* All of these are held near *people*. Ours is held near *one person*, so the leash is counted in how much more that person would surprise the skilled echo than their own point (docs/MATH.md, 11.1), and the exam asks whether the echo is still taken for its person.

**Schulman, Levine, Moritz, Jordan, Abbeel (2015). Trust Region Policy Optimization. ICML 2015, arXiv:1502.05477.** [text]; **Achiam, Held, Tamar, Abbeel (2017). Constrained Policy Optimization. ICML 2017, arXiv:1705.10528.** [text]; **Schulman, Wolski, Dhariwal, Radford, Klimov (2017). Proximal Policy Optimization Algorithms. arXiv:1707.06347.** [text]; **Yu, Velu, Vinitsky, Gao, Wang, Bayen, Wu (2022). The Surprising Effectiveness of PPO in Cooperative Multi-Agent Games. NeurIPS 2022, arXiv:2103.01955.** [text]; **Jaques, Ghandeharioun, Shen and others (2019). Way Off-Policy Batch Deep Reinforcement Learning of Implicit Human Preferences in Dialog. arXiv:1907.00456.** [text]
How far a policy may go for a step to be safe (TRPO, Theorem 1; CPO, Theorem 1); the step that is used; the same with many players; and KL to a policy learned from people as a price.

**Ross, Gordon, Bagnell (2011). A Reduction of Imitation Learning and Structured Prediction to No-Regret Online Learning (DAgger). AISTATS 2011, arXiv:1011.0686.** [text]
An imitator wrong with the chance ε at its teacher's states can lose T²ε over T steps (section 2).
**Kelly, Sidrane, Driggs-Campbell, Kochenderfer (2018). HG-DAgger: Interactive Imitation Learning with Human Experts. arXiv:1810.02890.** [text]
A person takes the wheel when they see fit, and only what they do then is added.

**Interactive Agents Team, DeepMind (2021). Creating Multimodal Interactive Agents with Imitation and Self-Supervised Learning. arXiv:2112.03763.** [text]; **(2022). Improving Multimodal Interactive Agents with Reinforcement Learning from Human Feedback. arXiv:2211.11602.** [text]
In a 3D room with people: 75 % of people's own success by cloning; after people had marked moments of progress and of going back, 93 % (abstracts).

## 8. Learning for a long time

**Dohare, Hernandez-Garcia, Rahman, Mahmood, Sutton (2023). Maintaining Plasticity in Deep Continual Learning. arXiv:2306.13812.** [text]; **Dohare and others (2024). Loss of Plasticity in Deep Continual Learning. Nature 632, 768.** [text]
Networks that go on learning lose the ability to: 89 % on an early task, 77 % on the 2,000th, about that of a linear network (abstract of the first).
**Elsayed, Lupu, Vasan, Mahmood and others (2024, revised). Streaming Deep Reinforcement Learning Finally Works (Stream-X). arXiv:2410.14606.** [text]
Deep networks taught tick by tick mostly fail (58 Atari games, 50 control tasks), and learn when signals are brought to scale and steps are bounded (abstract).
*How we differ.* Nothing deep learns live. The network is frozen, and what moves is linear in what it says.

## 9. How to keep score

**Gneiting, Raftery (2007). Strictly Proper Scoring Rules, Prediction, and Estimation. JASA 102, 359–378.** [text]; **Lerch, Thorarinsdottir, Ravazzolo, Gneiting (2017). Forecaster's Dilemma: Extreme Events and Forecast Evaluation. Statistical Science (the version submitted to it, arXiv:1512.09244).** [text]
A score must be best for whoever says the true chances. Scoring only where something happened, with the plain score, rewards whoever always cries it; equation 2.11 has the form that does not.
*How we use it.* "Which change was it, given that there was one."
**Waudby-Smith, Arbour, Sinha, Kennedy, Ramdas (2021, revised). Time-uniform Central Limit Theory and Asymptotic Confidence Sequences. arXiv:2103.06476.** [text]
A bound that may be looked at at any moment (Proposition B.1 is the one-sided one used here).
**Kanagawa, Hennig, Sejdinovic, Sriperumbudur (2018). Gaussian Processes and Kernel Methods: A Review on Connections and Equivalences. arXiv:1807.02582.** [text]
A draw from a Gaussian process is not in its own kernel's space (Corollary 4.10). Why invented villagers are not "points of H".

## 10. A way of moving is a fingerprint

**Nair, Guo, Mattern, Wang, O'Brien, Rosenberg, Song (2023). Unique Identification of 50,000+ Virtual Reality Users from Head & Hand Motion Data. arXiv:2302.08927.** [text]
55,541 people: 94.33 % named from 100 seconds of head and hands, 73.20 % from 10 (abstract).
**Miller, Herrera, Jun, Landay, Bailenson (2020). Personal Identifiability of User Tracking Data during Observation of 360-degree VR Video. Scientific Reports 10, 17404.** [text]
511 people, 95 % from less than five minutes (abstract).
**Gadaleta, Rossi (2016). IDNet: Smartphone-based Gait Recognition with Convolutional Neural Networks. arXiv:1606.03238.** [text]
Wrong less than 0.15 % of the time after fewer than five walking cycles (abstract).
**Acien, Morales, Monaco, Vera-Rodriguez, Fierrez (2021). TypeNet: Deep Learning Keystroke Biometrics. arXiv:2101.05570.** [text]
Equal error rates of 2.2 % on keyboards and 9.2 % on touch screens, with up to 100,000 people (abstract).
**Antal, Egyed-Zsigmond (2018). Intrusion Detection Using Mouse Dynamics. arXiv:1810.04668.** [text]
AUC 0.92 on the test sessions of the Balabit set (abstract); ten people.
*What it means here.* A record of somebody's walking is like a fingerprint, and so is the point, and so is a compiled copy of it (docs/MATH.md, 12). To recognise somebody is the test we ask for, and the danger as well.

## 11. Not obtained, and not cited

- Steinwart, Hush, Scovel (2006), on the space of the Gaussian kernel: the one fact that was wanted (constants are not in it) is proved here (docs/MATH.md, 1.1).
- Diks, Panchenko, van Dijk (2011), the conditional likelihood score: known through Lerch and others, and cited so.
- Berger (1982), on intersection and union of tests: proved in a line here (9.1).
- Kakade, Langford (2002): known through TRPO.
- US patent 10,940,393 B2 (named in the owner's section 19): not opened. Whether it touches this is a question for a patent lawyer.

## 12. The owner's own list, checked

Section 21 of the instruction. "Yes" means that the source says what the document takes from it.

| | Source | What the document takes from it | Says it? |
|---|---|---|---|
| 1 | Omi and others 2025 | 86.7 % of 2,000 players; 87.7 M parameters, 2.2 M games; 100 games each | Yes |
| 2 | Neural Hawkes | marked temporal point process | Yes. The form used here is simpler: no memory of events beyond what is in the moment |
| 3 | Networks as Gaussian processes | "the same family as a layer of an infinitely wide network" | As a family, yes. The kernel used is a Gaussian one, not the kernel of that limit |
| 4 | Deep Kernel Learning | a kernel on a learned network | Yes |
| 5 | Copycat agents | the copycat problem | Yes. Their remedy is another one (adversarial); dropping history is ChauffeurNet's, and counting changes more is Keyframe's |
| 6 | Maintaining plasticity | 89 to 77 on ImageNet, 2,000th task | Yes |
| 7 | Stream-X | "learning one by one from a stream spoils the network"; as remedies normalised input, bounded steps, **a rate that falls with each support's visits** | The first three, yes. The last is not in it: it is a design choice of this project (it is close to AdaGrad, and to counting visits) |
| 8 | DAgger | small errors add up | Yes: T²ε |
| 9 | piKL; Diplodocus | more human and stronger than imitation in chess and Go; as human and stronger in Diplomacy | Yes |
| 10 | HR-PPO | 30 minutes; 93 %; 1.32 to 0.54; about 1 % fewer goals | Yes. The 93.35 % and the 0.54 are of the same method and not of the same table |
| 11 | A pinch of human data | reward +1 / −1; 30 minutes; 15 hours on one card | Yes; "30 minutes to 3 hours" |
| 12 | Residual policy learning | a correction on top, starting at nothing | Yes |
| 13 | HG-DAgger | what is done after taking control back **counts double** | No. It only adds what people did while they had control; nothing is weighted double. The double weight is this project's choice |
| 14 | DeepMind's agents | people mark progress and regress, a reward is learned from it | Yes |
| 15 | 50,000 VR users | 55,541; 94.33 % from 100 s | Yes |
| 16 | Maia4All | 20 games instead of 5,000, because of a strong shared model | Yes |
| 17 | PPO; with several players | the method | Yes |
| 18 | Electronic Arts 2019 | an early example of an avatar in the player's place | Yes; as an aim in one of four case studies, without a test of likeness to one person |
