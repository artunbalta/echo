# How Forenod knows a person

A person is a point. Everybody starts where people in general stand, and every choice moves the point a little, in a direction of its own. There is no fixed list of directions, and the same person may lean one way when there is time and another way when there is none.

This page says how that works, how well it works, and where it stops working. The code is `packages/game/src/space.ts`; nothing here is computed anywhere else.

## In plain words

**A choice is a bundle of reasons.** Helping a stranger with a trunk while your ferry is leaving speaks for *a stranger* and against *being on time*. Each reason is a direction. Forenod begins with 15 scales (does this person help, push back, say it straight, dare, check first …) and a book of 58 reasons (a promise, a child, a way back, the money, being sure …). The book is a beginning and not a limit: when an agent brings a reason nobody has used before, that word becomes a direction of its own.

**How much a reason weighs depends on where you are.** Who pays, can it be undone, is there time, is somebody watching, how much hangs on it, is it work, is it a friend or the one who pays you. The weight changes smoothly with all of these, so what is learnt in one situation counts fully there, half in an unlike one, and more the more alike the two are. That is what makes the space endless: it holds a weight for every reason in every situation there could be.

**A surprise pushes harder.** Choosing what nearly everybody chooses says little. Choosing what few people choose moves the point a long way.

**Nothing is cut off.** The point itself is never written down, because it has no end. What is kept is the choices. Everything asked of the point, such as "which way would they go here?", is answered from how alike that question is to each choice they have made.

**So every guess can be traced.** It is a sum, and each earlier choice put a known part into it. When Forenod says "I went by this: *Ninety steps*: take the other end", that is the largest part of the sum and not a story told afterwards.

## On the ferry, then at work

| On the ferry | What it moves | At work, later |
|---|---|---|
| A man slides in front of you at the ticket window. You say: "The queue starts back there." | pushing back, saying it straight, fairness | A supplier sends the wrong boxes a second time. Your agent writes a firm letter |
| Your ferry leaves in eight minutes. You still take the other end of the trunk | helping, also when it costs time | Somebody's half-finished page is in the way. Your agent helps them finish before it goes on |
| The sail is too long. It could be cut now, for good. You leave it for now | keeping a way back | Two ways to move the data. Your agent takes the one that can be undone |

The examples are invented. The lines between the two columns are real: both sides are described with the same reasons, so they lie in the same space, and a choice on the left moves the guess on the right. The first page of the site lets anyone try that with three questions.

## The same thing in formulas

A choice offers the ways on `a = 1 … m`. A way on has a direction `d_a`: its scales and reasons, each with a sign and a size. The person's utility is

```
u(a) = b(a) + f(a)
```

where `b(a)` is the logarithm of how people in general split, and `f` is what this person adds. They choose `a` with probability `exp u(a) / Σ exp u(·)`, which is McFadden's conditional logit. `f` is a Gaussian process, zero before the first choice. Two ways on, `a` in question `x` and `b` in question `y`, are alike by

```
k = time(x, y) · [ (0.30 + 0.30 · near(sx, sy)) · ⟨d_a, d_b⟩ + 0.15 · ⟨words_a, words_b⟩ + 0.25 · (same story, same answer) ]
near(s, s') = exp(−|s − s'|² / 2)          how alike two situations are, over eleven features
time(x, y)  = 0.7 + 0.3 · exp(−days / 120)   people change, slowly
```

The factor `near` is a Gaussian kernel. Its feature space has infinitely many dimensions, so the product with `⟨d_a, d_b⟩` has too. That is meant literally and costs nothing: by the representer theorem the point is a weighted sum over the choices made, and only products between choices are ever needed.

The posterior is found with Laplace's approximation (Newton steps on the softmax likelihood, stable in the form of Rasmussen and Williams, chapter 3). A prediction averages the softmax over 128 fixed draws from what is still unknown about the person, so doubt pulls a guess towards even odds by itself. The same answers always give the same point.

**Which question comes next.** The one whose answer would tell the most: the mutual information between the answer and the person, with extra weight on the scales still least known. Rules come on top of that: no family of scenes twice running, never the same story close together, and one of the best few at random.

**The same question with one thing changed.** "Now the same, but your boss is watching." 100 of these are made from the scenes. Nothing says more about what turns somebody around.

## What is shown

**How many directions.** The number on the page counts the directions there is something to say about: the choices have moved the point along it, it has a name, and it does not repeat another one that rests on the same choices. It grows with every sitting. "There is no last one" is true of the method and not a figure of speech.

**The map.** A sheet of paper holds two directions. The map shows the point's way along two of them, always at the same scale, and can be turned to the next. The directions follow one another by how sure they are, each nearly square to the two before it.

**What comes first, and when.** "Mostly: first the other person, then a way back. When time is short: first being on time." The order is by how sure it is that a reason counts for this person at all. A situation gets a row only if they have been in it at least twice and something else clearly comes out on top there.

**What an agent reads.** At most eight such lines from the game, and how the person writes once there are three lines of their own to go by. The person can change, remove or add lines, and theirs win.

## When an agent asks which way to go

An agent describes the decision: two to four ways on, and what speaks for each, in its own words. Forenod places it in the same space, seals its guess, and answers.

| | When | What the agent is told |
|---|---|---|
| **Sure** | The guess stands at 68% or more for two ways (62% for three, 59% for four) | Go on, and say what you chose |
| **Leaning** | 58% (55%, 54%), and not a lot hangs on it | Go on, and note that it was not a sure thing |
| **Not known, and small** | Being wrong until the evening costs some minutes | Choose yourself, and say that the choice was yours |
| **Otherwise** | | Ask them |

Four things come before that table:

- It is answered for them only while it is a draft, a plan, a file or code that can still be changed. What at once reaches somebody, spends money or can't be undone is always theirs.
- Not before eight choices in the game and three directions.
- When its guesses about such decisions have lately been too confident, both bars go up.
- After seven choices the person has not looked at yet (twenty while they are away), no more are made for them until they look. The small ones are then the agent's own, the rest are asked.

The third row is there because stopping somebody costs them something too. An agent that asks about the colour of a line is worse than one that picks a colour and says so. Forenod does not dress that up as knowing them: it says that it does not know, and the agent says that the choice was its own.

In the evening the same decisions come back as a round of the game: "What would you have done?" The ones the agent chose by itself are among them, and they teach the most, since nothing was known there. What the agent chose is shown only after the answer, so it can't lead it. The envelope sealed at the time then opens.

**These answers never open a door.** They sharpen guesses, the portrait and what an agent reads. They never count towards handing over a kind of action ("run the tests without asking"), because the words in them were written by an agent, and an agent could otherwise ask its way to a permission.

## How well it works

### Made-up people

Sixty people with a character that bends with the situation play as a real person would. After a first crossing of about twelve choices, the estimated weights correlate with the true ones at 0.49; after forty more, at 0.79. A first crossing yields 8 to 10 directions, and about 55 choices yield 17 to 25.

When the same kind of decision comes back in somebody's project, the guess gets surer: 50% the first time, then 59, 65, 70, 73, 75, 77, 79, 80 and 82%.

**How often it has something to say.** Another 120 made-up people met 108 decisions each of the kind agents bring, described partly with the words real agents had used. A decision with two ways passed the lower bar of the table in about one case in six after a first crossing, and in about three in ten after 30 more choices; the person then went that way in 62 to 67% of them, and in 57 to 61% when people are made only half as steady as the method supposes. With three or four ways it almost never passed. `research/directions/bars.ts` repeats it. So in the first days most small decisions are the agent's own. What changes that fastest is the evening: as the line above shows, a kind of decision they have settled once already passes the bar.

### Real people

Nobody outside has played yet, so the question "is one person really that many directions?" was put to data that exists: Twin-2K-500, the answers of 2,058 adults in the United States to more than 500 questions. Some of a person's answers were shown, and the rest guessed, with what is known about people squeezed into a few directions or into none. Whole questions were held out, so nothing is guessed from a near copy of itself.

Share of the difference between people that is guessed right, over 228 decisions (judgements, money, purchases):

| Answers seen | 5 directions | 15 | all |
|---|---|---|---|
| 10 | 2.9% | 3.8% | 4.0% |
| 40 | 7.3% | 10.4% | 11.4% |
| 160 | 12.5% | 18.0% | 20.1% |
| 320 | 13.1% | 18.9% | 19.0% |

Read it three ways:

- **Five directions are not enough.** Given 160 answers they guess 12.5% of the difference. With every direction kept, the same answers give 20.1%, half as much again. 51 directions stand out from chance; 13 of them hold 80% of what people share, and 20 hold 90%.
- **The more somebody answers, the better.** From 10 to 160 answers the share grows five times. After that it stops growing, at least with questions as mixed as these.
- **Most of an answer stays their own.** Even with everything used, about a fifth of the difference between people can be guessed on a question unlike the ones seen. For money it is more than a quarter, for purchases almost nothing. Forenod will often be unsure, and has to say so.

This was an exploration and was not registered beforehand. `research/directions/directions.py` repeats it.

### What nobody knows yet

- How often an agent that goes on at the "leaning" step does what the person would have done. Every such guess is sealed and opened by the person's own answer, so it will be counted. Until then the numbers in that table are a design decision.
- Whether what somebody does on a ferry in a game carries over to their work. The method assumes that it does to some degree, and the first weeks with real people have to show it.
- Whether the author's guesses of how people in general split are right. No scene has been calibrated.

## Where this stands in the literature

None of the parts is new. What is put together here in an unusual way is a game as the source, a space with a kernel over situations, reasons that agents may add to, and guesses sealed before the answer.

| What is used | From |
|---|---|
| Choice as utility plus noise | McFadden, "Conditional logit analysis of qualitative choice behavior", in Zarembka (ed.), *Frontiers in Econometrics*, 1974 |
| Learning preferences with a Gaussian process | Chu and Ghahramani, [Preference learning with Gaussian processes](https://doi.org/10.1145/1102351.1102369), 2005 |
| Its approximation for several answers | Williams and Barber, [Bayesian classification with Gaussian processes](https://doi.org/10.1109/34.735807), 1998; Rasmussen and Williams, [Gaussian Processes for Machine Learning](https://doi.org/10.7551/mitpress/3206.001.0001), chapter 3 |
| Infinitely many directions, finitely many numbers | Schölkopf, Herbrich and Smola, [A generalized representer theorem](https://doi.org/10.1007/3-540-44581-1_27), 2001 |
| Asking what tells the most | Houlsby, Huszár, Ghahramani and Lengyel, [Bayesian active learning for classification and preference learning](https://arxiv.org/abs/1112.5745), 2011 |

| What it agrees or argues with | |
|---|---|
| A person is "if this, then that", and not one number for each trait | Mischel and Shoda, [A cognitive-affective system theory of personality](https://doi.org/10.1037/0033-295X.102.2.246), 1995 |
| What one prefers depends on what else is there | Tversky and Simonson, [Context-dependent preferences](https://doi.org/10.1287/mnsc.39.10.1179), 1993 |
| People go through reasons in an order and do not weigh them all | Brandstätter, Gigerenzer and Hertwig, [The priority heuristic](https://doi.org/10.1037/0033-295X.113.2.409), 2006. Here reasons are weighed, and the order is read off the weights |
| Many measures of risk and taste fold into few factors | Frey and others, [Risk preference shares the psychometric structure of major psychological traits](https://doi.org/10.1126/sciadv.1701381), 2017; Chapman and others, [Econographics](https://doi.org/10.1086/723044), 2023. The table above says so too: fifteen directions carry most of it, and the ones after that add a little |
| Copies of people made from what they say of themselves | Park and others, [arXiv:2411.10109](https://arxiv.org/abs/2411.10109), 2024; Toubia and others, [Twin-2K-500](https://arxiv.org/abs/2505.17479), 2025. Forenod goes by what people do in a scene, and asks them about themselves only in passing |

## Where to change what

| To change | Look at |
|---|---|
| How far a choice moves the point, how much situations matter | `K` in `packages/game/src/space.ts` |
| What makes two situations alike | `place` there |
| The scales | `AXES` in `packages/model/src/traits.ts` |
| The book of reasons | `packages/game/src/reasons.ts`, and `scenes/reasons.yaml` for which answer speaks for which |
| Which question comes next | `packages/game/src/select.ts` |
| What is said about somebody | `packages/game/src/portrait.ts` |
| When an agent may go on | `BEARS`, `FORKS`, `clear` and `leaning` in `apps/api/src/decide.ts` |
