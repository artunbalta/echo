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

**Nor does anything from the game.** Whether to ask is put to two readings of the same answers, one where the game leans on the starting point and one with nothing of the game in it, and the more careful one counts (SPEC 9.6). Somebody who is bold on a ferry is asked exactly as often as somebody who never played. The same goes for the village: what an echo does there is earned there, and changes nothing at work.

## What is learnt from reviews

People who have reviewed code for years have already answered hundreds of such questions. `forenod learn github` reads them on their own computer, with their own `gh`: their own remarks, approvals and requests for a change, and the titles of what those were on. It keeps no code, and it sends none of their words unless they say yes to exactly that after seeing three examples.

**A remark is a fork that was settled.** The change could have gone in as it was, and they asked for something, or said it was fine without. Seventeen kinds are known (a test, a way back, a smaller change, a name, leftovers, ask the owner first ...) and one for letting a change in or not. Each is a fixed question with two ways on, in the same shape agents use. They are found with plain patterns in English and Turkish, in one order, with no model behind them: the same remark is always read the same way, and anybody can see why.

**What that is worth, measured.** On 3,467 public remarks from 42 projects the rules understood 738, about one in five. The rest is left out, counted and said. Of 120 readings checked by hand, on remarks the rules had not been made with, 82 were right (68%, between 60 and 76%). Of the 38 that were wrong only 4 had the person going the opposite way; the others had found a choice where there was none, or the wrong kind.

So a choice out of a review counts half of one made by hand. It counts towards knowing somebody well enough to answer at all, and never towards a permission.

**One remark says two things.** That they went this way; and that they said something about *this* and not about the many other things one can remark on. The second says more. Everybody asks for something seven times in eight, so an ask alone tells little of who wrote it, while letting something go tells much. How often people in general do either was counted on 2,483 public remarks from 21 projects, and is what each choice is held against.

**What can't be seen.** What somebody let pass without a word. An approval without a word is left out for that reason: it could mean anything.

### Would it have known you?

`forenod learn github --test` asks that before anybody pays, on their own past, and keeps and sends nothing. It goes through their asks in the order they happened. Each change is guessed by a point that has learnt only from what was said before the first word on that change, so nothing is guessed from itself, from the same change or from later. Each question puts what they did ask for beside something else reviewers ask for, and goes through all of those others, each as often as people ask for it.

Beside the echo stand two that know nothing of the person: whatever they have asked for the most so far, and whatever reviewers in general ask for more often. The score is the share each had right, by change, with a range that covers the true one 95 times in 100. Under 70 asks it says "too few to say" and how many are missing.

On made-up reviewers with a leaning of their own the echo came out 17 to 31 points ahead of people in general, and was called better every time from 150 asks on. On made-up reviewers without one it came out between 5 behind and 2 ahead, and was never called better. Nobody real has taken the test yet. It can't be compared with a language model that has read the project's own rules, because there is none in it: that comparison is made later, on the Friday page, by the agent itself.

## An echo that is lent

Somebody can let their teammates' agents ask their echo "which way would they go?" ([API.md](API.md), `as`). It is the same point and the same guess, with stricter rules around it:

- For the first two weeks it only keeps score: it guesses and seals, says nothing, and every question goes to its owner. Whether it would have answered is sealed with the guess. Its owner can shorten that with a yes, or begin it again without one.
- It answers only when it is sure (the first row of the table above), and only while nothing happens at once.
- What it does not know goes to its owner as a question, and the agent that asked is told so, not what the echo leans to.
- The first ten it is sure of all go to the owner as well, unopened, those of the two weeks counted in, and after that one answer in five, by lot. Those are what its score is made of. The owner says what they would have done before they see what the echo said; an answer they looked at first is left out of the score.
- After fourteen of those that nobody has settled, it says nothing until the owner looks. No more than twenty questions wait at a time.
- What the owner settles teaches their own point and nobody else's.

**The Friday page** counts a week of that for the team: how many questions, how many the echo answered, how many of the checked ones it had right, how many questions never reached the owner. Where everything is put together, what it would have said in the two weeks, what it answered and what it did not know are three sorts: of the first and the last all is checked, of the answers about a fifth, and each sort counts for as many questions as there were of it. The share comes with its range by Wilson's formula, and with few answers the page says that they are few.

Beside it stands what the agent would have done alone. Every agent says which way it would take itself before it hears the echo, and it has read the project and its rules. So "the echo is worth something" means: it agrees with its owner more often than an agent that knows everything but the owner. The bar is ten points, and the lower end of the range above zero.

## The question in the dark

In the village a network in somebody's browser learns how they play: one point, ten times a second, from every step and every stillness. Does that say anything about how they decide at work? Nobody knows. It would be easy to believe, so it is asked in a way that can come out as no.

**What is done.** Whoever switches it on in their settings lends a signature of how their echo plays. Their own browser asks the point how it would go on at 256 moments that are the same for everybody, lays the answers beside those of people in general, and folds the differences into 64 numbers. These go to Forenod, once a day at most and not before ten minutes of play. The point itself stays where it is. The numbers are in the file somebody takes with them, and switching it off deletes them.

Every night, how far people lie apart at work is written as

```
k(i, j) = size · ( ρ · alike(i, j) + (1 − ρ) · [i is j] )
```

`alike` comes from the signatures alone, measured from the middle of the people there are. `ρ` is the share of what sets people apart at work that play already says, and `size` is found for each scale. Out of it comes a place where a guess about each person would start, learnt from the others and from nobody else: their own answers are taken out exactly, also out of what is thought of `ρ` and of the sizes.

From then on each guess for their agents has two more beside it: the same answers weighed anew from where all of these people start, and from that place moved by what play says. Both are sealed with the real guess, which holds nothing of them but their seal. Nobody is shown them, the person included, and no answer, bar, letter or page knows of them. `apps/api/test/shadow.test.ts` goes red if one does.

**When it may be used.** When the guess out of play was less surprised by what people then chose than both of the others: today's guess, and the one that knows what these people share. By person, however many choices each of them brought; with the one-sided lower bound at 95% above zero for both; with ten people and five answers each at the least. An answer given after something had been chosen for the person does not count, because it leans to that. `npm run shadow` says how it stands, and it is for a person to decide what follows.

**Why both comparisons.** People who work with agents may all lie to one side of people in general. Then any guess that has learnt where they lie beats today's, with no play in it at all. On a hundred made-up people whose play says nothing, all lying a little to one side, the guess out of play beat today's in 10 of 12 runs. It beat the one that knows what they share in none.

**Today it says nothing, because there is nothing.** Nobody real has played, and nobody has said yes:

```
0 people said yes to being asked this in the dark. The browsers of 0 have sent how their echo plays.
0 guesses sealed in the dark, 0 of them answered since.

NOT SHOWN TO HELP. Nothing of it is used, and nobody is shown it.
It takes 10 people with 5 answers each to say anything, and there are 0.
```

**What made-up people say of the method**, and nothing of play and work (`npm run shadow -- --invented`). Twelve answers before the night, twelve runs each; all of these people lie a little to one side of people in general:

| Play says | People | Answers each | Share found (lowest to highest run) | Said to help | Beats today’s guess, taken alone |
|---|---|---|---|---|---|
| nothing | 12 | 8 | 43% (33% to 61%) | 0 of 12 | 0 of 12 |
| nothing | 40 | 8 | 34% (21% to 53%) | 0 of 12 | 1 of 12 |
| nothing | 100 | 8 | 24% (7% to 80%) | 0 of 12 | 4 of 12 |
| nothing | 100 | 40 | 24% (9% to 39%) | 0 of 12 | 10 of 12 |
| half | 12 | 8 | 46% (29% to 59%) | 0 of 12 | 1 of 12 |
| half | 40 | 8 | 63% (41% to 81%) | 1 of 12 | 2 of 12 |
| half | 100 | 8 | 86% (66% to 91%) | 12 of 12 | 12 of 12 |
| half | 40 | 40 | 63% (43% to 78%) | 5 of 12 | 6 of 12 |
| half | 100 | 40 | 84% (67% to 91%) | 12 of 12 | 12 of 12 |

**What to keep in mind.**

- It takes many people. A link that says half of it was seen in 1 of 12 runs with forty people and eight answers each, in 5 of 12 when the forty answered forty times, and in all 12 with a hundred people. A weaker link takes more.
- `ρ` is a rough number. While people have answered little it can't be told from the noise in their places, and it errs upwards: with a hundred people, where nothing was there it came out at 24%, and half of it at 86%. It is not what decides.
- Every look is one more chance to be fooled by luck. Set out for a number of people, and look once, when they are there.
- A signature is somebody's own. On 40 invented walkers, each learnt on two days, the nearest signature of the other day was the same walker's 8 times; by luck it would be once. So it is kept as theirs, and it goes with their no, with an erasure in the village and with the account.
- The 256 moments are invented walkers'. What only real people do in the village is not in them.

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
- Whether what somebody does on a ferry in a game carries over to their work. The method assumes that it does to some degree, and the first weeks with real people have to show it. Whether how they move about in the village does is asked apart, and assumed nowhere ([the question in the dark](#the-question-in-the-dark)).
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
| What a remark in a review is read as | `REVIEWS` in `packages/taxonomy/src/reviews.ts`; what it counts for, `packages/game/src/past.ts` |
| The test on somebody's own past | `packages/game/src/pretest.ts` |
| What a lent echo may answer, and who settles it | `LENT` in `apps/api/src/lend.ts`; how a week is counted, `apps/api/src/friday.ts` |
| The question in the dark | `packages/model/src/shadow.ts`, `apps/api/src/shadow.ts`, `packages/brain/src/signature.ts` |
| When an agent may go on | `BEARS`, `FORKS`, `clear` and `leaning` in `apps/api/src/decide.ts` |
