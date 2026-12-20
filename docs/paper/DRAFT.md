# One point for one person: learning how somebody plays, while they play

*Draft, 20 December 2026. Numbers in double brackets are filled by `fill.mjs` from what was measured; those about real people are not measured yet, and stay blank until they are. Authors, affiliation and thanks: to be added by the owner.*

## Abstract

A person walks about in a village in their browser. Ten times a second a small frozen network sees what they see and foretells what they will do next, as people in general would. Beside it stands one function that belongs to them alone. It corrects the network for this person, and is corrected itself after every answer. Nothing is asked of them, and nothing about them is given a name.

<!-- measured -->
With [[sim.people]] invented walkers whom the network had never seen, [[sim.minutes]] minutes of a first day were enough to know [[sim.t3.ofTen:.1]] of ten again on a second day in another village ([[sim.t3.low:.1]] to [[sim.t3.high:.1]]; by chance, one), and a single minute was enough for [[sim.minutesOfDayOne.1.t3.ofTen:.1]]. Where something changed, their own point foretold the second day better than people in general for [[sim.t4.own.share:%]] of them, and better than the mean of the others' points for [[sim.t4.others.share:%]].
<!-- /measured -->

It is quick because how people differ is learned beforehand. A new person only has to be placed, by Bayes' rule with two levels: who they are, and how they are today. It stays open because of a second part without a last dimension, so that nobody is confined to the ways in which others differ. Both together are one point of one Hilbert space.

<!-- measured -->
On these walkers that second part added nothing: [[sim.lacking.whole.t3.ofTen:.1]] of ten with it and [[sim.lacking.ways.t3.ofTen:.1]] without. Only real people can show whether it is needed.
<!-- /measured -->

We show what such a learner can promise. Moments of change can be made to count more without bending the chances. In its plain form, and on any sequence at all, the part without a last dimension never loses more than a known small factor to people in general. And at each moment it can say in how many directions it has evidence.

The same study looks at what such a test can pass on without knowing anybody: the second day itself, the village, the hand. The plan for ten people closes each of these doors. That test is planned and has not been run. Nothing here is a claim about real people.

## 1. Introduction

Models of what people in general do have become very good: at chess positions, on roads, in shooting games. A model of *one* person is another thing. It has to be learned from little, it has to be told apart from what everybody does, and it is easy to believe one has it when one has not.

Three difficulties come together when somebody simply plays.

*Nearly every moment is the last one again.* At ten ticks a second a forecast of "what they were doing goes on" is right almost always, and a learner that finds this out stops learning (the copycat problem: Wen and others 2020; de Haan and others 2019).

*There is little of it.* Earlier work that names players needs on the order of a hundred games from each (Omi and others 2025; McIlroy-Young and others 2021), or twenty with a strong shared model (Tang and others 2025).

*What is learned early is hard to leave.* Networks that go on learning for long lose the ability to (Dohare and others 2024), and deep networks taught one tick at a time mostly fail (Elsayed and others 2024).

Our answer is to let nothing deep learn while somebody plays. What many have in common and how many differ are learned beforehand and frozen. What moves is one function, linear in what it says, and it moves by a step whose size comes from how unsure it is.

**What we contribute.**

1. A model of one person as one point of one Hilbert space, with a learned part and a part without a last dimension, and a live step for it that runs in a browser tab beside a game (sections 2 and 3).
2. What can be proved of it, and a plain account of what cannot (section 3; proofs in `docs/MATH.md`).
3. A way to keep score that a copycat cannot win, and bounds that hold however often one looks (section 5).
4. A study on invented people that measures the instrument: how much play it needs, which part does the work, and what the obvious test can pass on without knowing anybody (section 6).
5. A test with ten people, fixed before anybody real has played (section 7).

![**Figure 1. One tick.** What a body sees and does goes through a network that is the same for everybody. It says what people in general would do next. The point of one person adds what is theirs, and a second later it is moved by what surprised it. The petals are the chances of sixteen ways to go, straight ahead upwards; the larger the area, the likelier. The moment is one invented walker's, looked for among those where the two differ and the walker went the way the point leaned to: it shows how the two are put together and measures nothing. The ring is where the walker went.](figures/1.png)

## 2. The model

**What is seen.** In a tenth of a second t a body is somewhere, going some way, looking some way. A tick holds that, how the last 3.2 seconds went, the hour and the weather, and up to 24 things and people in sight, each with where it is and what it is. Standing still is a tick like any other. No position on the map is in it, and no word anybody said.

**What is asked.** Five questions. Where will the body be in a second, in 33 classes, "as it is now" among them, and will it jump? How will the eye have turned, in 45 classes, and at which thing will it look? Which act begins now, if any? Where are they headed, once it is known where they came? And with somebody met: do they greet, how long do they stay, who ends it?

**The scores.** A shared network turns the tick into z, 64 numbers, and gives each answer y a score g(x, y): people in general. A person adds

> F(z, δ_y) = ⟨b + h(z) + D(z)c, δ_y⟩,

where δ_y says which of 218 leanings belong to the answer y. A class of movement has its own leaning. A thing is never the same twice, so it is leant to by what it is. The three parts are the same everywhere (b), tied to kinds of moments (h), and along the ways people differ (D(z)c).

**The part without a last dimension.** h lives in the space of a Gaussian kernel on z: h(z) = Σ_j α_j k(z_j, z). No finite list of numbers is enough for that space, and any way of behaving that changes without jumps can be come as near to as one likes. What has been *learned* is always finite: it is in the moments seen. We therefore never say that a person is known in infinitely many dimensions. We say that the space is endless and the evidence is not, and count the evidence.

**The ways people differ.** D(z)c = M((Vc) ∘ tanh(Qz + β)) + M₀c, with 48 numbers c for each of four groups of questions. It is trained on many, with one lesson: from how somebody was on one day, foretell their other day. Then S, how far people lie apart for good, and E, how far anybody lies from themselves from one day to another, are found by expectation and maximisation over everybody's two days; how much of S to believe is one number a question, chosen on people the network was not trained on.

> **One person is one point.** The three parts together are one element of the space of one kernel, K = v_b + v k(z, z′) + D(z)(S + E)D(z′)ᵀ, in exactly one way. Its length says how far somebody is from people in general, who are the point 0. (`docs/MATH.md`, 1.)

**Acts.** Nothing being done is an answer too, and happens nearly always. Each act k in reach has a rate λ_k, e to its score. In a tick Δ nothing begins with the chance e^(−ΔΣλ). Forty seconds beside a well without drawing water are four hundred ticks of evidence.

## 3. Learning while they play

**The order.** Guess, see, score, learn. No moment is learned from before it has been scored, and no guess is shown before it has been answered.

**The step.** Let ε be the surprise: for each answer what was done less what was expected, put on the leanings. The free part moves by ηε at the moment it happened and by less at moments like it. That is gradient descent in the space. The place c moves by

> c ← c + τPu,  P⁻¹ ← P⁻¹ + τ Σ u′u′ᵀ,  u = D(z)ᵀε,

where P is how unsure it still is and u′ are the surprises the guess itself would expect. With Gaussian readings that is Bayes' rule exactly. With choices it is one step of Laplace's method, the same as an extended Kalman filter or an online natural gradient (Ollivier 2018). Two things in it are easy to get wrong. The curvature has to come from what the guess expects and not from what came (Kunstner and others 2019): with the second, somebody who always does the same would hardly become known, and for acts it hid everything we had learned. And the ticks of one second are not ten looks, so each counts a tenth.

<!-- measured -->
Measured, the surprises of the body and the eye add up as if one tick in [[math.looks.found.body.inflated.200:.0]] told something new, those about goals as if one in [[math.looks.found.goal.inflated.120:.0]] did, and those about acts as if all did. A tenth for the first, and a thirtieth for goals, is on the careful side.
<!-- /measured -->

**Who and today.** A place is s + e. While somebody plays, both are learned as one sum. When a night has passed, s keeps S(S + E)⁻¹ of what was found and e is let go. Done so, the numbers are exactly those of Bayes' rule over all days at once.

**Changes.** A tick in which nothing changed has the weight 0.6. If only the push is weighted, the learner comes to rest at the wrong chances, p ∝ wP. With the weight inside the guess as well, it rests where the chances are true, and then the weight does almost nothing: where a change comes three times in a hundred, it takes 2 % off one of the two parts of the surprise. What it takes to beat a copycat is therefore not the weight. It is to have "as it was" as an answer like any other, and to keep score as in section 5.

<!-- measured -->
A change can be made to count more without bending anything, by counting twice *which* change it was and once whether there was one. It does not help. On the second day the eye is then foretold [[math.change.found.1.still.eye.0:.3]] bits a moment better than by people in general, where it is [[math.change.found.0.still.eye.0:.3]] with everything counted once. What is counted twice is believed twice.
<!-- /measured -->

**What it can promise.** For the plain version of the free part, which keeps every moment and moves at one rate, the books balance exactly on any sequence. Two things follow. Its loss on classes is never more than 0.25 % above that of people in general, whatever is done to it (`docs/MATH.md`, 6.2). And at every kind of moment it holds, how often each thing was done and how often it was expected come to agree. The code merges moments and lets old ones go, and for that we have no useful bound and claim none. What each merge loses is known exactly, and is measured.

**What not standing still costs.** A rate that never goes to nothing keeps shaking: (ηm/4)(1 − Σp²) nats a tick at rest, with m ticks to an answer. We had set the free part to a rate 25 times that of Bayes' rule, in a time when it did all the work. On a second day it then did worse than people in general where somebody's eye goes. At Bayes' pace it does not.

## 4. The world and the records

The village is one of a planet's, drawn from its own rules: its people have houses, trades and days of their own, and go about them whether anybody is there or not. A visitor walks, looks, picks things up, trades, sits down, talks. There is nothing to win.

The same world runs without a screen, at the same ten ticks a second and under the same rules, for **invented walkers**. Each is a seed. From it come some seventy numbers about hands, feet and time, and a set of functions nobody has named, random and smooth, over what is there, how far, how new, at what hour. Everybody shares a part of them. A day has a part of its own, and within a day one drifts. They were written so that the instrument has something to learn and to be measured on. That they differ, we made. How much people differ, they cannot say.

<!-- measured -->
The shared network ([[sim.network.size:,]] numbers) was trained on [[sim.network.measured.people:,]] of them, on two days each, and tested on [[sim.network.measured.testPeople]] others. The study uses [[sim.people]] of those others, with [[sim.minutes]] minutes on each of two days, in [[sim.villages]] villages, never the same one twice.
<!-- /measured -->

## 5. How it is judged

**Against whom.** Each moment is guessed four times: by the point, by people in general, by a copycat who says that what they were doing goes on, and by somebody else's point. The unit is the bit: how much less surprised was the point?

**Where something changed.** The whole score over all moments hides the interesting ones. The plain score over changes only is worse than useless: it rewards whoever says "change" all the time, because the moments where that was wrong have been left out (Lerch and others 2017). We ask *which* change it was, given that there was one, −log₂ p_y/(1 − p_c). That is proper by itself.

**How sure.** A lower bound over stretches of ten seconds, since neighbouring ticks are nearly the same. While somebody plays, the claim can be looked at at any time, and a bound made for one look is then wrong far too often. So what is said on the page goes by a bound that holds at every moment at once (Waudby-Smith and others 2021).

**T3: whose second day is it?** Every second day is asked of everybody's points. Named is whoever is least surprised.

**T4: is the own point better than people in general?** On the second day, where something changes.

**The point as the first day left it.** For both, nothing is learned on the second day.

## 6. The instrument, measured on invented people

*Nobody in this section is real.*

### 6.1 Twelve minutes are enough to know them again

<!-- measured -->
Of ten drawn at random, [[sim.t3.ofTen:.1]] second days are given to the right point ([[sim.t3.low:.1]] to [[sim.t3.high:.1]], leaving out one walker after another); by chance it is one. A group of ten passes T3 [[sim.t3.pass:%]] of the time. Among all [[sim.t3.among]] at once, [[sim.t3.right]] are right, and [[sim.t3.firstFive]] are among the five least surprised. The pace of the free part had been chosen on a dozen of these walkers; the other [[sim.notChosenOn.people]] by themselves give [[sim.notChosenOn.t3.ofTen:.1]] of ten.

| | people in general | copycat | their point, as day one left it | and going on learning |
|---|---|---|---|---|
| body, bits a moment | [[sim.questions.body.bits.general:.3]] | [[sim.questions.body.bits.copycat:.3]] | [[sim.questions.body.gain.still.mean:+.4]] | [[sim.questions.body.gain.on.mean:+.4]] |
| eye | [[sim.questions.eye.bits.general:.3]] | [[sim.questions.eye.bits.copycat:.3]] | [[sim.questions.eye.gain.still.mean:+.4]] | [[sim.questions.eye.gain.on.mean:+.4]] |
| acts | [[sim.questions.act.bits.general:.3]] | [[sim.questions.act.bits.copycat:.3]] | [[sim.questions.act.gain.still.mean:+.4]] | [[sim.questions.act.gain.on.mean:+.4]] |
| goals | [[sim.questions.goal.bits.general:.3]] | [[sim.questions.goal.bits.copycat:.3]] | [[sim.questions.goal.gain.still.mean:+.4]] | [[sim.questions.goal.gain.on.mean:+.4]] |
| people | [[sim.questions.people.bits.general:.3]] | as people in general | [[sim.questions.people.gain.still.mean:+.4]] | [[sim.questions.people.gain.on.mean:+.4]] |

Table 1. The first two columns are bits a moment; the last two, how many fewer the point needs (mean over people). With intervals: body [[sim.questions.body.gain.still.low:+.4]] to [[sim.questions.body.gain.still.high:+.4]], eye [[sim.questions.eye.gain.still.low:+.4]] to [[sim.questions.eye.gain.still.high:+.4]].

![**Figure 2. Everybody's second day against everybody's point.** **a**, one row for each second day, one column for each point, shaded by how many bits more the point needs than the least surprised one in that row. Where the points know their people the diagonal is dark. **b**, the place of the own point in its row.](figures/2.png)

What is won at a moment is small beside what the moment holds. Most of what anybody does next is what anybody would do. It is enough all the same, because a day has thousands of moments.

### 6.2 Better than people in general, and better than the others

At changes the own point is less surprised than people in general for [[sim.t4.own.up]] of [[sim.t4.own.of]] ([[sim.t4.own.mean:+.3]] bits a change, [[sim.t4.own.low:+.3]] to [[sim.t4.own.high:+.3]]), and less than the mean of the other points for [[sim.t4.others.up]] ([[sim.t4.others.mean:+.3]]). A stranger's point beats people in general for [[sim.t4.handedRound:%]] of second days. The rule of T4, nine of ten, is met by [[sim.t4.own.pass:%]] of groups of ten drawn from these walkers: it is a hard rule even where the gain is there.

### 6.3 How much play it takes

| minutes of the first day | right of ten | T4, share of people | at changes, bits |
|---|---|---|---|
| one | [[sim.minutesOfDayOne.1.t3.ofTen:.1]] | [[sim.minutesOfDayOne.1.t4.share:%]] | [[sim.minutesOfDayOne.1.t4.mean:+.4]] |
| three | [[sim.minutesOfDayOne.3.t3.ofTen:.1]] | [[sim.minutesOfDayOne.3.t4.share:%]] | [[sim.minutesOfDayOne.3.t4.mean:+.4]] |
| six | [[sim.minutesOfDayOne.6.t3.ofTen:.1]] | [[sim.minutesOfDayOne.6.t4.share:%]] | [[sim.minutesOfDayOne.6.t4.mean:+.4]] |
| twelve | [[sim.minutesOfDayOne.12.t3.ofTen:.1]] | [[sim.minutesOfDayOne.12.t4.share:%]] | [[sim.minutesOfDayOne.12.t4.mean:+.4]] |

Table 2. Here the body and the eye are asked once a second, so goals count for more in the last column than they do in section 6.2, where every tick is asked.

![**Figure 3. How much play it takes.** **a**, second days given to the right one of ten, by minutes of the first day. **b**, how much less surprised the own point is where something changed, than the mean of the others' points (full) and than people in general (hollow). The thin lines are intervals over people, nineteen times in twenty.](figures/3.png)

The directions in which there is evidence can be counted as well: tr(I − P(S + E)⁻¹), and the like for the free part. After twelve minutes there are [[math.sure.found.day.ways:.0]] ([[math.sure.found.day.least:.0]] to [[math.sure.found.day.most:.0]] among [[math.sure.on.people]] walkers), and [[math.sure.found.ways:.0]] on the next morning, when what the day brought has been let go. That says how much of somebody is known. It does not say where: at moments it is surer of, the point foretells no better.

### 6.4 Which part does the work

| the point has | right of ten | T4, share of people | at changes, bits |
|---------|----|-----|-----|
| all of it | [[sim.lacking.whole.t3.ofTen:.1]] | [[sim.lacking.whole.t4.share:%]] | [[sim.lacking.whole.t4.mean:+.4]] |
| only the ways people differ | [[sim.lacking.ways.t3.ofTen:.1]] | [[sim.lacking.ways.t4.share:%]] | [[sim.lacking.ways.t4.mean:+.4]] |
| only the half without a last dimension | [[sim.lacking.free.t3.ofTen:.1]] | [[sim.lacking.free.t4.share:%]] | [[sim.lacking.free.t4.mean:+.4]] |
| one leaning, the same at every moment | [[sim.lacking.flat.t3.ofTen:.1]] | [[sim.lacking.flat.t4.share:%]] | [[sim.lacking.flat.t4.mean:+.4]] |

Table 3. The last two at the rates that were best for each when it was alone.

The learned part does the work. The part without a last dimension adds nothing to it here, since these walkers differ in the ways the network was taught. It is there for whoever does not, and whether real people do not, only they can show. And a single leaning, the same wherever they are, already goes a long way: much of what tells these walkers apart is how often they do each thing.

By one question alone, of ten: body [[sim.t3.byQuestion.body.ofTen:.1]], eye [[sim.t3.byQuestion.eye.ofTen:.1]], acts [[sim.t3.byQuestion.act.ofTen:.1]], goals [[sim.t3.byQuestion.goal.ofTen:.1]], people [[sim.t3.byQuestion.people.ofTen:.1]].

### 6.5 What the test can pass on without knowing anybody

**The second day itself.** Give each second day to the point of a *stranger* and let it learn while it is asked. It then beats people in general at changes for [[sim.t4.strangerLearningOn.up]] of [[sim.t4.strangerLearningOn.of]], and groups of ten would pass T4 [[sim.t4.strangerLearningOn.pass:%]] of the time, though nobody's first day was their own. Held still, strangers do it for [[sim.t4.handedRound:%]].

**The village.** When somebody's second day is walked in the village where *somebody else* learned, the point of whoever walked is [[math.place.found.person.bitsADay:.1]] bits a day less surprised than the rest (standard error [[math.place.found.person.se:.1]]), and the point of whoever learned there [[math.place.found.village.bitsADay:.1]] ([[math.place.found.village.se:.1]]). Among ten, the first is named [[math.place.found.ofTen.whoeverWalked:%]] of the time and the second [[math.place.found.ofTen.whoeverLearnedThere:%]]. So what is learned of these walkers is them, and hardly the place.

**The hand.** Some of the walkers have a thumb on glass and some have keys and a mouse. To tell the two apart would pass for knowing the person. Here it is not what does the work: among the [[sim.t3.sameHand.keys.people]] with keys on both days [[sim.t3.sameHand.keys.ofTen:.1]] of ten are known again, among the [[sim.t3.sameHand.thumb.people]] with a thumb [[sim.t3.sameHand.thumb.ofTen:.1]]. Real hands may differ more than ours do.
<!-- /measured -->

So of the three only the first is a real hole here, and it is a wide one. But handing the days round, the usual control, would not have shown either of the other two, since the village and the device are handed round with the day. They had to be looked at by themselves, and for people nothing is known of them. The plan therefore holds the point still, sends everybody to the same two villages, and gives everybody the same kind of device.

### 6.6 Does the echo move like them?

So far the point was asked about somebody. It can also be let go: what it would do is drawn, twice a second, and carried out by a body in the village. That is the echo.

<!-- measured -->
Each of [[math.alike.found.people]] walkers was watched for [[sim.minutes]] minutes. Then their echo walked as long in another village. From every walk [[math.alike.found.facts]] plain facts were read: how often it stops and for how long, how fast it goes, how far the eye is off the way, and the like. Of two echoes, their own and another's, the own one is the nearer to their next day [[math.alike.found.echo.share:%]] of the time ([[math.alike.found.echo.low:%]] to [[math.alike.found.echo.high:%]]; by chance half). Their own first day, set against another's, is the nearer [[math.alike.found.own.share:%]] of the time, and an echo cannot be asked for more than that.

This says less than it seems to. The facts were chosen by us after a first look at what echoes did wrong. The way an echo is carried out was mended on some of the same walkers; on the other [[math.alike.found.notMendedOn.people]] the share is [[math.alike.found.notMendedOn.echo.share:%]]. Echoes as a whole still differ from walkers: their eye is [[math.alike.found.each.eye off the way.echo:.2]] radians off their way, a walker's [[math.alike.found.each.eye off the way.person:.2]]. And that an echo is nearer to its person than an echo of people in general was not shown ([[math.alike.found.notMendedOn.nearerThanGeneral]] of those [[math.alike.found.notMendedOn.people]]).
<!-- /measured -->

One mistake on the way there is worth telling, since others may make it. A network taught to say how far a body *comes* in the next second does not say what the body *does* when the second is over. Somebody who walks and stops within the second has mostly come too far to be counted as standing. Drawn with as it stood, the answer made echoes stop an eighth as often as their people, and no score of the forecasts could show it, because as forecasts they were right. (`docs/MATH.md`, 10.2.)

### 6.7 Better, or still them: not both

While nobody plays, a correction to where the body goes is learned by practice. It is the same for everybody, and a leash λ holds it near each person: what it pays is how much more that person would surprise the corrected echo than their own point. The exam asks for two things at once: half the time stood against things, and no more than ten points fewer echoes taken for their own person.

<!-- measured -->
One correction, learned in a night from copies of [[math.exam.found.people]] walkers, has sat it twice. In the first exam [[math.exam.found.echoes]] echoes of the same walkers walked ten minutes each in places nobody had practised in, without the correction and with it at each of four leashes. No leash passed. Without any, an echo stood against something for [[math.exam.found.leashes.0.stuck.is:.1]] seconds in an hour on its way somewhere; at the tightest leash it was [[math.exam.found.leashes.4.stuckOfWithout.is:.2]] of that. But the interval ([[math.exam.found.leashes.4.stuckOfWithout.low:.2]] to [[math.exam.found.leashes.4.stuckOfWithout.high:.2]]) held a half and no change at all, and so did every other.

So a longer exam was written down, and that the same correction would sit it was decided before it ran: [[math.exam.found.next.hours]] hours for the seconds, and [[math.exam2.found.echoes]] echoes, each asked of its own point and nine others. The rule was not moved. It says the same: no leash passes, and no correction is used.

| leash λ | seconds an hour against something | of what it is without | of a hundred, taken for their own person | fewer than without | goals reached in an hour |
|-----|---------|----------|---------|---------|----------|
| none | [[math.exam2.found.leashes.0.stuck.is:.1]] ([[math.exam2.found.leashes.0.stuck.low:.1]] to [[math.exam2.found.leashes.0.stuck.high:.1]]) | | [[math.exam2.found.leashes.0.ownOf100.is:.0]] ([[math.exam2.found.leashes.0.ownOf100.low:.0]] to [[math.exam2.found.leashes.0.ownOf100.high:.0]]) | | [[math.exam2.found.leashes.0.reached.is:.0]] ([[math.exam2.found.leashes.0.reached.low:.0]] to [[math.exam2.found.leashes.0.reached.high:.0]]) |
| [[math.exam2.found.leashes.4.leash]] | [[math.exam2.found.leashes.4.stuck.is:.1]] ([[math.exam2.found.leashes.4.stuck.low:.1]] to [[math.exam2.found.leashes.4.stuck.high:.1]]) | [[math.exam2.found.leashes.4.stuckOfWithout.is:.2]] ([[math.exam2.found.leashes.4.stuckOfWithout.low:.2]] to [[math.exam2.found.leashes.4.stuckOfWithout.high:.2]]) | [[math.exam2.found.leashes.4.ownOf100.is:.0]] ([[math.exam2.found.leashes.4.ownOf100.low:.0]] to [[math.exam2.found.leashes.4.ownOf100.high:.0]]) | [[math.exam2.found.leashes.4.points.is:.0]] ([[math.exam2.found.leashes.4.points.low:.0]] to [[math.exam2.found.leashes.4.points.high:.0]]) | [[math.exam2.found.leashes.4.reached.is:.0]] ([[math.exam2.found.leashes.4.reached.low:.0]] to [[math.exam2.found.leashes.4.reached.high:.0]]) |
| [[math.exam2.found.leashes.3.leash]] | [[math.exam2.found.leashes.3.stuck.is:.1]] ([[math.exam2.found.leashes.3.stuck.low:.1]] to [[math.exam2.found.leashes.3.stuck.high:.1]]) | [[math.exam2.found.leashes.3.stuckOfWithout.is:.2]] ([[math.exam2.found.leashes.3.stuckOfWithout.low:.2]] to [[math.exam2.found.leashes.3.stuckOfWithout.high:.2]]) | [[math.exam2.found.leashes.3.ownOf100.is:.0]] ([[math.exam2.found.leashes.3.ownOf100.low:.0]] to [[math.exam2.found.leashes.3.ownOf100.high:.0]]) | [[math.exam2.found.leashes.3.points.is:.0]] ([[math.exam2.found.leashes.3.points.low:.0]] to [[math.exam2.found.leashes.3.points.high:.0]]) | [[math.exam2.found.leashes.3.reached.is:.0]] ([[math.exam2.found.leashes.3.reached.low:.0]] to [[math.exam2.found.leashes.3.reached.high:.0]]) |
| [[math.exam2.found.leashes.2.leash]] | [[math.exam2.found.leashes.2.stuck.is:.1]] ([[math.exam2.found.leashes.2.stuck.low:.1]] to [[math.exam2.found.leashes.2.stuck.high:.1]]) | [[math.exam2.found.leashes.2.stuckOfWithout.is:.2]] ([[math.exam2.found.leashes.2.stuckOfWithout.low:.2]] to [[math.exam2.found.leashes.2.stuckOfWithout.high:.2]]) | [[math.exam2.found.leashes.2.ownOf100.is:.0]] ([[math.exam2.found.leashes.2.ownOf100.low:.0]] to [[math.exam2.found.leashes.2.ownOf100.high:.0]]) | [[math.exam2.found.leashes.2.points.is:.0]] ([[math.exam2.found.leashes.2.points.low:.0]] to [[math.exam2.found.leashes.2.points.high:.0]]) | [[math.exam2.found.leashes.2.reached.is:.0]] ([[math.exam2.found.leashes.2.reached.low:.0]] to [[math.exam2.found.leashes.2.reached.high:.0]]) |
| [[math.exam2.found.leashes.1.leash]] | [[math.exam2.found.leashes.1.stuck.is:.1]] ([[math.exam2.found.leashes.1.stuck.low:.1]] to [[math.exam2.found.leashes.1.stuck.high:.1]]) | [[math.exam2.found.leashes.1.stuckOfWithout.is:.2]] ([[math.exam2.found.leashes.1.stuckOfWithout.low:.2]] to [[math.exam2.found.leashes.1.stuckOfWithout.high:.2]]) | [[math.exam2.found.leashes.1.ownOf100.is:.0]] ([[math.exam2.found.leashes.1.ownOf100.low:.0]] to [[math.exam2.found.leashes.1.ownOf100.high:.0]]) | [[math.exam2.found.leashes.1.points.is:.0]] ([[math.exam2.found.leashes.1.points.low:.0]] to [[math.exam2.found.leashes.1.points.high:.0]]) | [[math.exam2.found.leashes.1.reached.is:.0]] ([[math.exam2.found.leashes.1.reached.low:.0]] to [[math.exam2.found.leashes.1.reached.high:.0]]) |

Table 4. The second exam. By chance one echo in ten would be taken for its own person. Intervals leave out one person after another.

The likeness pays for the seconds. At the two loose leashes echoes stand against things for [[math.exam2.found.leashes.2.stuckLess.is:.1]] and [[math.exam2.found.leashes.1.stuckLess.is:.1]] seconds an hour less ([[math.exam2.found.leashes.2.stuckLess.low:.1]] to [[math.exam2.found.leashes.2.stuckLess.high:.1]], and [[math.exam2.found.leashes.1.stuckLess.low:.1]] to [[math.exam2.found.leashes.1.stuckLess.high:.1]]), and [[math.exam2.found.leashes.2.points.is:.0]] and [[math.exam2.found.leashes.1.points.is:.0]] in a hundred fewer are taken for their own person. Held tight they are taken for themselves as often as before, give or take [[math.exam2.found.leashes.3.points.high:.0]] in a hundred, and no seconds are won that could be told from luck.
<!-- /measured -->

There was little to win. The network knows the ways round things by itself, and an echo that stands against something for seven seconds in an hour has no more than those to gain. What practice did teach is to hurry, which nobody had asked for: the reward pays nothing for speed, but discounting it does. Whether the hurry is what costs the likeness was not tried.

## 7. Ten people

**Not run.** The plan is `ANALYSIS-PLAN.md`, dated before anybody real had played. Ten people, two days at least twelve hours apart, twenty minutes each, the same two villages in one build and the same kind of device for all. T3 is passed at five of ten; by luck that happens at most 37 times in ten thousand. T4 is passed at nine of ten. Beside T4 stands the comparison with the other nine points, since people in general were learned from invented walkers and any real person may beat them.

<!-- measured -->
| | result | by luck |
|---------|---------|------|
| T3, second days given to the right point | [[human.t3.right]] of [[human.people]] | [[human.t3.luck:p]] |
| T4, better than people in general at changes | [[human.t4.up]] of [[human.people]] | [[human.t4.luck:p]] |
| better than the mean of the other points | [[human.t4.others]] of [[human.people]] | [[human.t4.othersLuck:p]] |
| all days together, handed round | | [[human.together.whole:p]] |
<!-- /measured -->

Table 5. Empty until ten people have played.

T5, whether a friend can say which echo is whose, comes after T3 and only if it passes.

## 8. Related work

**One player out of many.** Omi and others (2025) give each of thousands of players of chess and Rocket League a style vector over a shared network and name them from a hundred games; McIlroy-Young and others (2021, 2022) name chess players from as many; Tang and others (2025) need twenty games of a new player, given a strong shared model. We share the lesson that the shared model is what makes a person cheap to learn, and take it one step further: how people differ is learned as a prior, and a new person is placed by Bayes' rule while they play. Our test is asked of a day in another place, frozen. Theirs is done on thousands of real people, and ours on none.

**People in general, in games.** Maia (McIlroy-Young and others 2020), cloning from play on public servers (Pearce and Zhu 2021), and movement learned from professionals (Durst and others 2024) are strong models of people at large. They are our first rival and not our aim. Commercial racing games have let an owner's likeness drive on since 2005 (Thompson 2021); we know of no published test of whether it can be told whose it is.

**Twins made of words.** Language models given two hours of interview answer surveys nearly as consistently as people repeat themselves (Park and others 2024), while over 164 outcomes one person's answers and their twin's go together at 0.20 (Peng and others 2025). To be right about people is easier than to be right about somebody, which is why people in general are our first comparison everywhere.

**Kernels and priors.** The free part is online learning with kernels (Kivinen and others 2004) with merging on a budget (Wang and others 2012; Orabona and others 2009). The learned part is nearest to ALPaCA (Harrison and others 2018), which meta-learns the prior of a Bayesian regression on a network's features; ours is for choices and events, has two levels, and stands beside a part that can leave what was learned. That Bayes' rule does well on any sequence is Kakade and Ng (2004).

**Better, and still them.** Holding a policy near one learned from people makes it stronger and keeps it human (Jacob and others 2022; Bakhtin and others 2022; Cornelisse and Vinitsky 2024). We hold the leash near one person, so it is counted in how much more that person would surprise the skilled echo than their own point. In our world what it won was paid for in likeness (section 6.7).

## 9. Ethics and privacy

A way of moving names its owner. Among 55,541 people a hundred seconds of head and hands name the right one 94 times in 100 (Nair and others 2023); walking (Gadaleta and Rossi 2016), typing (Acien and others 2021) and the mouse (Antal and Egyed-Zsigmond 2018) do it too. The test we ask for, to know somebody again, is at the same time a way to find somebody who does not want to be found. So:

- what is learned stays on the device of the person it is learned from, and nothing leaves it without their own yes;
- a copy made to play in a room holds no moment, but it is as much theirs as the point is, and we have measured that two copies can be told to be of one person: it is treated as personal data, like the record;
- the person can see what it holds, take it away and erase it;
- nobody is described. There is no trait in the code, on the page or in this paper, and what the point says of somebody it says by doing;
- other people's words and ways are never learned from a person's record;
- the echo says that it is an echo, and the person's hand always takes the body back.

Ten friends of the owner are easily asked and hard to refuse. They are told that they can stop, also afterwards, and that nothing depends on it.

## 10. Limitations

- **Nobody real.** Everything measured here is about walkers we made, who differ in ways we made. A part of those ways was learned from the same kind of walkers. Real people may differ in other ways; then the learned part is sure of the wrong thing, and only the free part can follow, slowly.
- **One world, short days.** Nothing is known about weeks, about other games, or about anything but play. That play says anything about how somebody decides at work is a hypothesis, tested elsewhere and sealed.
- **What it cannot see.** Why something was done; what was said; what lies more than 3.2 seconds back, but for how long they have stood, gone and looked and whom they have met. Two people who do the same things at the same moments are one point, however different they are.
- **No promise for the code as it is.** The bounds are for the plain version.
- **Ten people find a strong likeness only.** If each is known with the chance 0.3, the test fails 85 times in 100.

## References

Only works that were opened; what was read of each is in `RELATED.md`.

Acien, Morales, Monaco, Vera-Rodriguez, Fierrez (2021). TypeNet: Deep Learning Keystroke Biometrics. arXiv:2101.05570.
Antal, Egyed-Zsigmond (2018). Intrusion Detection Using Mouse Dynamics. arXiv:1810.04668.
Bakhtin, Wu, Lerer, Gray, Jacob and others (2022). Mastering the Game of No-Press Diplomacy via Human-Regularized Reinforcement Learning and Planning. arXiv:2210.05492.
Cornelisse, Vinitsky (2024). Human-compatible Driving Partners through Data-regularized Self-play Reinforcement Learning. arXiv:2403.19648.
de Haan, Jayaraman, Levine (2019). Causal Confusion in Imitation Learning. NeurIPS 2019. arXiv:1905.11979.
Dohare, Hernandez-Garcia, Lan, Rahman, Mahmood, Sutton (2024). Loss of Plasticity in Deep Continual Learning. Nature 632, 768.
Durst and others (2024). Learning to Move Like Professional Counter-Strike Players. Computer Graphics Forum 43(8). arXiv:2408.13934.
Elsayed and others (2024). Streaming Deep Reinforcement Learning Finally Works. arXiv:2410.14606.
Gadaleta, Rossi (2016). IDNet: Smartphone-based Gait Recognition with Convolutional Neural Networks. arXiv:1606.03238.
Harrison, Sharma, Pavone (2018). Meta-Learning Priors for Efficient Online Bayesian Regression. arXiv:1807.08912.
Jacob and others (2022). Modeling Strong and Human-Like Gameplay with KL-Regularized Search. arXiv:2112.07544.
Kakade, Ng (2004). Online Bounds for Bayesian Algorithms. NIPS 2004.
Kivinen, Smola, Williamson (2004). Online Learning with Kernels. IEEE Transactions on Signal Processing 52(8), 2165.
Kunstner, Balles, Hennig (2019). Limitations of the Empirical Fisher Approximation for Natural Gradient Descent. arXiv:1905.12558.
Lerch, Thorarinsdottir, Ravazzolo, Gneiting (2017). Forecaster's Dilemma: Extreme Events and Forecast Evaluation. Statistical Science. arXiv:1512.09244.
McIlroy-Young, Sen, Kleinberg, Anderson (2020). Aligning Superhuman AI with Human Behavior: Chess as a Model System. KDD 2020. arXiv:2006.01855.
McIlroy-Young, Wang, Sen, Kleinberg, Anderson (2021). Detecting Individual Decision-Making Style: Exploring Behavioral Stylometry in Chess. NeurIPS 2021. arXiv:2208.01366.
McIlroy-Young, Wang, Sen, Kleinberg, Anderson (2022). Learning Models of Individual Behavior in Chess. KDD 2022. arXiv:2008.10086.
Nair and others (2023). Unique Identification of 50,000+ Virtual Reality Users from Head & Hand Motion Data. arXiv:2302.08927.
Ollivier (2018). Online Natural Gradient as a Kalman Filter. arXiv:1703.00209.
Omi, Caccia, Sarkar, Ash, Sen (2025). Generative Modeling of Individual Behavior at Scale. arXiv:2502.14998.
Orabona, Keshet, Caputo (2009). Bounded Kernel-Based Online Learning. JMLR 10, 2643.
Park and others (2024). AI Simulations Grounded in Rich Self-Reports Increase Accuracy and Reduce Distortion. arXiv:2411.10109.
Pearce, Zhu (2021). Counter-Strike Deathmatch with Large-Scale Behavioural Cloning. arXiv:2104.04258.
Peng and others (2025). Digital Twins are Funhouse Mirrors: Five Systematic Distortions. arXiv:2509.19088.
Tang, Jiao, Xue, McIlroy-Young, Kleinberg, Sen, Anderson (2025). Learning to Imitate with Less: Efficient Individual Behavior Modeling in Chess. arXiv:2507.21488.
Thompson (2021). How Forza's Drivatar Actually Works. Game Developer, 1 June 2021.
Wang, Crammer, Vucetic (2012). Breaking the Curse of Kernelization. JMLR 13, 3103.
Waudby-Smith, Arbour, Sinha, Kennedy, Ramdas (2021). Time-uniform Central Limit Theory and Asymptotic Confidence Sequences. arXiv:2103.06476.
Wen, Lin, Darrell, Jayaraman, Gao (2020). Fighting Copycat Agents in Behavioral Cloning from Observation Histories. NeurIPS 2020. arXiv:2010.14876.
