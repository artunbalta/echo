# One Look Beats the Persona: What Can Be Known About a Person's Next Choice, and How Fast

**Artun Balta** · Imperial College London, London, United Kingdom · artun.balta@outlook.com

*2026-11-10. Every number in this paper is filled in from the analysis code's own output
(`research/paper/build.py`); none is typed by hand.*

## Abstract

Language-model "digital twins" now stand in for people in research and business. We show that they know
the crowd, not the individuals they model, and we show what does. A closed-form theory splits any choice into
what the crowd does, what a persona predicts, the person's own steady way with the situation, and the
moment. It gives every source of knowledge about a person its exact skill.

- **The crowd beats every twin.** On the field's own benchmark (Twin-2K-500; 2,058
  people), a guess that knows nobody is more accurate than all 13 released LLM
  twins.
- **One look beats the persona.** One earlier answer by the same person to the same question tells
  people apart at r = .49, where the twins reach .07. Read
  against the crowd, it beats the person's own retest, the field's presumed ceiling.
- **The laws hold wherever we test them:** with money at stake (Basel–Berlin Risk Study), across
  138 behavioural measures (Self-Regulation Ontology), and in 2,093,956
  participants of the Moral Machine. There, copying a past choice scores exactly 2ρ − 1 and reading it
  against the crowd ρ², to the third decimal, and a single visit knows more than a person's age,
  gender, education, income, politics, religion and country combined.
- **The rate of knowing a person is predictable.** From pairs of observations alone, the theory
  predicts how much better a person is known after each further visit. In everyone seen four times or
  more, all 18 predicted values fall inside their measured 95% intervals.

Knowing a person is not a matter of asking them. It is a matter of watching them again, in the
situation that matters.

## 1. Introduction

**Digital twins and their yardstick.** A fast-growing family of systems tries to predict what a
specific person will do.

- Generative-agent simulations of individuals built agents from two-hour interviews with 1,052 people
  (Park et al., 2024). The agents matched people's answers to the General Social Survey 85% as often as
  the people matched their own answers two weeks later.
- Twin-2K-500 (Toubia et al., 2025) released 2,058 people's answers to some 500 questions, and twins
  built from them. Those twins scored 71.7% accuracy on held-out tasks, "87.7% of the human test–retest
  accuracy".
- Companies now sell such twins to replace or extend survey panels.

The field's yardstick is the ratio of a twin's accuracy to the person's retest accuracy. It treats the
retest as the ceiling.

**What the yardstick hides.** It hides two things:

1. **A twin can be accurate without knowing anyone.** Accuracy rewards predicting the typical answer,
   and most people give it. The right first baseline is therefore not random guessing, the one
   usually reported. It is the crowd: guess, for everyone, what most people answer.
2. **The retest is not a ceiling.** It is one noisy answer guessing another, and its noise counts
   against it. Someone who knew a person exactly, but not the day, would beat it.

**What is already known.** Recent work has begun to show that LLM twins carry little individual
signal:

- Across 164 new outcomes, twins correlated with their humans at r ≈ .20. That is barely above twins
  given only demographics, and no better than gradient boosting trained on a couple of hundred
  respondents (Peng et al., 2026).
- On Twin-2K-500's behavioural contrasts, the residual correlation was near zero (Wang, Hunt, Tang &
  Joseph, 2026).
- In incentivised economic games, interview twins correlated with their humans at r = −.05 to .11 per
  game (Park et al., 2024, supplementary materials).

**What is not.** What has not been asked is *what information* would let a model know the individual.
Nor has it been asked *how much* of what is knowable each source carries:

- what people say about themselves;
- what they chose in other situations;
- what they did in this situation before.

**Psychology's long answer.** Psychology has studied the question with people as the predictors.

- **Weak consistency, strong aggregates.** Single acts are weakly consistent across situations
  (Mischel, 1968). Aggregates are strongly stable (Epstein, 1979; Fleeson, 2001).
- **If-then signatures.** People have stable signatures of their own in particular kinds of situation
  (Mischel & Shoda, 1995).
- **Past behaviour.** Past behaviour in a situation predicts future behaviour there (Ouellette & Wood,
  1998), better than intentions do (Sheeran, 2002).
- **The reliability paradox.** Behavioural tasks correlate weakly with self-reports of the same
  construct (Dang, King & Inzlicht, 2020). They are also less reliable than the self-reports (Hedge,
  Powell & Sumner, 2018; Frey et al., 2017).
- **Machines from traces.** Computers given enough of a person's digital traces judge their
  personality better than their friends do (Youyou, Kosinski & Stillwell, 2015).

**This paper.** We bring these together, and the answer is simple: the information that knows a
person is not in what they say, and it is not in a model's reading of what they say. It is in what
they did, in the same situation, before.

- **§2, a theory.** It decomposes a single choice and gives every witness's skill in closed form. It
  makes three predictions, and it defines a *knowable ceiling* above the retest and a *personal
  knowledge index*: the share of the knowable, beyond the crowd, that a witness knows.
- **§3, Study 1.** A pre-registered test on Twin-2K-500, the field's public benchmark, using the
  authors' own metric and the released twins' own predictions.
- **§4, Studies 2, 2b and 2c.** Three more pre-registered tests:
  - on incentivised behaviour;
  - across 138 behavioural measures spanning the whole range of reliabilities;
  - on two million people seen again and again (the Moral Machine), where the looks curve, how fast a
    person becomes knowable, is measured for the first time.
- **§5, Study 3.** ECHO, a multiplayer world we built to bring people back to the same situations:
  the instrument the first studies call for, and a pre-registered study of friends in it.

## 2. Theory: what can be known about a person's next choice

Take one kind of situation and standardise its answer. Person *i*'s answer on occasion *t* is

  y_it = A_i + U_i + e_it.

The three terms are:

- **A_i**: what a persona predicts. The persona is everything the person says about themselves, who
  they are, and what they chose in other situations. Its share of variance is π.
- **U_i**: the person's own steady way with *this* situation, which no persona carries. Its share is
  ρ − π.
- **e_it**: the day, with share 1 − ρ.

ρ is the retest reliability of a single answer. The witnesses differ in what they know about *i*. Each
is scored by its skill, 1 − MSE / var(y):

| Witness | Knows | Skill |
|---|---|---|
| The crowd | nothing about *i* | 0 |
| A persona twin, however clever ("elsewhere") | A_i | π |
| Copying the person's last answer (the retest) | one earlier y | 2ρ − 1 |
| Two-layer echo after n looks, starting from the persona | A_i and n earlier y's | π + n(ρ − π)² / (n(ρ − π) + 1 − ρ) |
| Knowing the person exactly, not the day (the ceiling) | A_i + U_i | ρ |

Three predictions follow.

1. **The persona bound.** Without looks, no model of the persona can know more than π, whether it is a
   regression or a language model. For single choices, trait–act correlations near .3 put π near .1
   (Mischel, 1968), while single-choice reliabilities ρ of .4–.8 are common. Most of what is knowable
   about a choice is therefore *not in the persona*.
2. **Copying loses to the crowd below half.** The retest's skill, 2ρ − 1, is negative whenever ρ < ½. A
   person's own earlier answer, taken at face value, is then a worse guess than the crowd's.
3. **The retest is not the ceiling.** The echo after one look scores at least ρ², which exceeds 2ρ − 1
   for every ρ < 1. More looks approach ρ.

**The same arithmetic in forecasting.** Two of these forms are old in another field.

- In forecast verification, copying is *persistence*. Its skill against climatology is 2ρ − 1.
- The echo after one look, without a persona, is the best linear blend of persistence and climatology.
  Its skill is ρ² (Murphy, 1992).
- After n looks, without a persona, the skill is ρ times the reliability of the n looks' mean, which is
  the Spearman–Brown prophecy (Spearman, 1910; Brown, 1910): nρ² / (nρ + 1 − ρ).

What is new here is the persona prior and the knowable ceiling for discrete answers. So is the
evidence that the field of digital twins has been scoring itself against persistence while calling it
a ceiling.

**Accuracy and the knowable ceiling.** For answers on a discrete scale and the field's accuracy metric
(1 − |guess − answer| / range), we use an ordered latent model of the same form:

- A column's answer is its share-matched threshold of a latent T + e.
- ρ is fitted so that the model reproduces the column's observed retest accuracy.
- The model then gives three quantities:
  - the crowd's accuracy;
  - the **knowable ceiling**: guessing the median of the person's own answers given T;
  - the Bayes-optimal echo after n looks.

The categorical intuition is simple. A person who says yes with probability *p* agrees with themselves
with probability p² + (1 − p)², but someone who knew *p* would be right with probability
max(p, 1 − p).

The **personal knowledge index** of a witness is

  (accuracy − crowd) / (ceiling − crowd).

It is the share of what is knowable about the person, beyond the crowd, that the witness knows.

**Looks needed.** With no persona, an echo knows a share q of the knowable after

  n = q / (1 − q) · (1 − ρ) / ρ

looks: the odds of q times the day's share over the person's own. At ρ = .6 that is three looks for
80%. These are the pilot's two-layer closed forms (§5), generalised to an echo that starts from a
persona. Tests hold them to a Monte Carlo of their model (`research/deeds/tests/test_theory.py`).

## 3. Study 1: Twin-2K-500 (pre-registered)

### 3.1 Data and design

Twin-2K-500 (Toubia et al., 2025) surveyed 2,058 US adults in four waves.

- **Waves 1–3: the persona.** These waves built the persona:
  - demographics;
  - some 280 self-description items: the Big Five, values, needs, symptoms, spending style;
  - cognitive tests;
  - economic choices: ultimatum, dictator and trust games, and risk and time price lists, all
    hypothetical.
- **Waves 1–3, outside the persona.** The same waves also included 17 tasks outside the
  persona: heuristics-and-biases experiments, 40 purchase decisions, and policy views with estimates
  of others' views.
- **Wave 4.** Two weeks after wave 3, the same 17 tasks were repeated: 122
  scored columns.
- **The twins.** The release includes, per person, the wave-4 answers of the authors' LLM twins. There
  are 13 specifications: GPT-4.1, GPT-4.1-mini, Gemini 2.5 Flash and a fine-tuned
  GPT-4.1-mini, in text, JSON and summary personas, plus one given demographics only. Each was given
  the persona and not the tasks' earlier answers.

**Registration.** We registered the analysis before fitting any model (`research/deeds/PREREG.md`).
The registration discloses what we had seen: the released evaluation sheets, which already showed the
twins' low per-task correlations.

**Primary setting: forward.** Wave 4 is the truth; every witness uses waves 1–3 only. The authors' own
direction, with the truth in waves 1–3, gives the same picture (§3.4).

**Scoring.** We reproduce the authors' metric to the digit: retest 0.8173 (their
0.8172) and their headline twin 0.7171 (0.7172) in their direction. Beside accuracy we report
**individual-level r**: Pearson r across people, per column, averaged within and then over tasks. It
asks whether a witness puts those who answer higher above those who answer lower. A constant witness
scores 0.

**The witnesses.** Each is fitted by 10-fold cross-validation over people. A person's guess never
depends on their own truth; a test plants six such leaks and catches all six.

- **The crowd.** The median of other people's answers.
- **The twins.** As released.
- **Ridge regressions** on each kind of persona information and on all of it ("persona"). One variant
  adds the person's waves 1–3 answers to the *other* sixteen tasks.
- **Again.** The person's own earlier answer to the same column.
- **The two-layer echo.** a + b·m + c·x, fitted on other people. Here x is the earlier answer and m
  the persona regression, nested so that m is out of fold for the people the weights are fitted on.

### 3.2 Results

<!-- figure:ladder -->

**H1. Accuracy does not show personalisation: the crowd beats every twin.** The crowd's median answer
scores 0.761. By the field's yardstick that is 93% of the retest. The
headline twin scores 0.724 (89%).

Scored on the people each twin answered, every one of the 13 specifications is
below the crowd. The gaps run from −0.036 for the most favourable
(JSON Persona (Predicted Output) - GPT4.1; 95% CI −0.039 to −0.032) to
−0.082.

The registered test, which scores a twin's missing answers as the crowd's, gives
−0.023 [−0.026, −0.020].

The persona itself has nothing to add to accuracy. A gradient-boosted model of the persona that aims at
the metric's own optimum, the conditional median, scores 0.7614. That is the
crowd's 0.7614 to the fourth decimal. The twins fall below even that.

<!-- figure:individuals -->

**H2. A regression knows individuals better than the twins, on the twins' own information.** The ridge
on the persona reaches r = .137 (.194 as a continuous score).
Against it:

- the headline twin reaches .074;
- the best of the persona twins reaches .085;
- the twins' average, as a score, reaches .113.

The regression wins on 13–16 of
17 tasks against each twin (registered sign test against the most favourable, Holm-adjusted
p = .006).

**H3. The same situation, once, outweighs everything else.** The person's own earlier answer to the same
question reaches r = .486. Everything in the persona together with their earlier answers
to the other sixteen tasks reaches .151 (.208 as a
score). The single answer is ahead on 17 of 17 tasks.

**H4. The retest is not a ceiling.** The registered two-layer echo scores 0.8218 against
the retest's 0.8173: Δ = +0.0045, 95% CI [+0.0031,
+0.0060], normalised accuracy 1.006.

An exploratory echo needs no persona and no linear stacker. It learns, from other people, what the
crowd answered the second time given what it answered the first. It scores
0.8275. That is the ordered latent model's one-look optimum,
0.8270, predicted before it was computed.

The echo laid on the released twins' average, instead of the regression, scores
0.8225. So the second layer upgrades any twin.

<!-- figure:looks -->

**What is knowable.** The latent model puts the knowable ceiling at 0.869
(95% interval 0.866–0.871), and the Bayes-optimal echo
at 0.847 after three looks and 0.859 after eight. The interval
comes from 200 bootstrap draws of people. Each draw refits every column's answer
shares and ρ, and rescores the witnesses on the same people. In the personal knowledge index:

| Witness | Share of the knowable it knows | 95% interval |
|---|---|---|
| The headline twin | −35% | −38% to −32% |
| The person's own retest | 52% | 50% to 54% |
| The registered echo | 56% | 55% to 58% |
| The transition echo | 62% | 60% to 63% |
| Three looks (model) | 81% | model |
| Eight looks (model) | 91% | model |

The intervals do not overlap: the registered echo knows more than the retest, and the transition echo
more than both.

**Prediction 2, per task.** Copying the earlier answer beats the crowd where the task is more than
half steady (ρ > ½) and not below. This holds on 15 of 17 tasks,
and the two misses sit at ρ ≈ .49 with gaps of a few thousandths. Across tasks, retest-minus-crowd
correlates with ρ at r = .79.

- On the framing problem the crowd (0.806) beats the person's own retest
  (0.803).
- On probability matching it does so by more (0.764 against
  0.744).
- On pricing, the most steady task (ρ = 0.87), the crowd knows little
  (0.564) and the person almost everything (ceiling 0.879).

**H5 (exploratory). Words and deeds elsewhere.**

- Self-descriptions and demographics ("words") reach r = .122.
- Economic choices and cognitive tests ("deeds", other situations) reach .074.
- The difference, deeds minus words, is −0.059 to −0.037.

So deeds *elsewhere* are no better than words here; several targets are attitudes, which words carry.
The contrast that matters is not words against deeds but **elsewhere against again**.

**H6 (descriptive).** The closed form π + (ρ − π)² / (1 − π) predicts the echo's r² per column with
correlation 0.999 and mean absolute error 0.009. Because π is small, this
check is weakly discriminating; Study 2's copy-against-echo contrast is the sharper test.

### 3.3 The exchange rate

<!-- figure:exchange -->

How many questions from each pool does it take to know the person as well as one earlier answer to
the same question? We drew k items at random from each pool, 20 times per k, and fitted the ridge on
them. No pool comes near at any size the persona holds:

- self-descriptions reach r = .157 with 256 items;
- the other tasks' answers reach .108 with 64;
- one earlier answer to the same question reaches .486.

### 3.4 Robustness

- **The authors' direction** (truth in waves 1–3; the retest from wave 4):
  - the crowd scores 0.755 (92% of the retest);
  - the headline twin scores 0.717 (88%);
  - the transition echo scores 0.822, against the retest's
    0.817.
- **Without the anchoring tasks**, whose free numbers the metric bins into deciles:
  - the crowd 0.760;
  - the twin 0.727;
  - the retest 0.816;
  - the echo 0.821.
- **Within-subject tasks only:**
  - the crowd 0.747;
  - the twin 0.735 (r .116);
  - the retest 0.821;
  - the echo 0.825.
- **A boosted median model in place of ridge** (registered): it scores 0.761,
  which is the crowd's accuracy, with r = .095.
- **Deviations from the registration** are in the Supplementary Information (S1).

## 4. Study 2: incentivised behaviour (Basel–Berlin Risk Study, pre-registered)

Twin-2K-500's choices are hypothetical. The Basel–Berlin Risk Study (Frey et al., 2017) measured risk
taking with seven behavioural tasks, six of them incentivised, plus self-reported risk, impulsivity and
sensation-seeking scales. Of its 1,507 participants, 169–171 came back about six
months later.

**The witnesses.** The target is a person's standing on a task at the retest. The witnesses guess it
from session 1:

- **words**: all self-report scales;
- **elsewhere**: the six other tasks;
- **persona**: both of those;
- **copy**: the person's own earlier standing;
- **echo**: the two-layer echo.

The words and elsewhere models are trained on the main-sample people who did not return, so they
never see a retest person. The echo's weights are fitted on the other retest people. The analysis was
registered (`PREREG-BBRS.md`) before any model was fitted.

<!-- figure:incentivised -->

**Results.** The tasks' retest r runs from 0.00 to 0.65.

- **B1: copying loses to the crowd below half.** It does on all 5 tasks below
  ρ = ½, and its skill tracks 2ρ − 1 (r = .99, mean absolute deviation
  0.047). Mean skill of copying is −0.221. On decisions from
  description (ρ = 0.27), copying scores −0.46.
- **B2: the echo beats copying on every task.** It does on 7 of
  7 tasks, and it beats the crowd wherever the task has any reliability
  (6 of 7; S1).
- **B3: words know little.** Mean skill of words is +0.016, of other tasks
  +0.018, and of both +0.028. The echo's is
  +0.166. The words themselves are reliable (retest r 0.67–0.84).
  They are reliable about words, not about deeds.
- **B4: the echo lands near the theory.** It comes within 0.033 of the
  theory's population optimum, with its three weights fitted on about 170 people.

### 4.2 The same laws across 138 measures (Self-Regulation Ontology, pre-registered)

Two studies give a handful of tasks; the laws should hold across the whole range of reliabilities. The
Self-Regulation Ontology (Eisenberg et al., 2019; Enkavi et al., 2019) gave 522 people 37 tasks and 22
self-report surveys. It retested 150 of them about four months later, on everything.

**Words and deeds.** We classed measures by what they record, before computing any relationship
(`PREREG-SRO.md`):

- **138 deeds**: task scores, and the two forms that record choices or performance;
- **66 words**: survey scores.

**Witnesses.** As in §4.

<!-- figure:laws -->

**Results for deeds** (median ρ = 0.38):

- **Copying** loses to the crowd on 102 of the 106 measures
  that are less than half steady. Its skill tracks 2ρ − 1 (r = .88; S1).
- **The echo without a persona** beats copying on 135 of 138,
  by +0.36 on average (95% CI +0.33 to
  +0.39, with the variance held at the full sample's; the registered
  per-resample interval is unstable on heavy-tailed measures). Its skill tracks ρ²
  (r = .99).
- **Mean skills:**

| Witness | Mean skill |
|---|---|
| words | +0.005 |
| other tasks | +0.113 |
| copying | −0.213 |
| echo | +0.180 |

**The mirror image.** With the surveys as targets (median ρ = 0.80):

| Witness | Mean skill |
|---|---|
| other surveys | +0.407 |
| the deeds | −0.006 |
| copying | +0.563 |
| echo | +0.625 |

Words know words and deeds know deeds, but neither knows the other. That is the self-report–behaviour
gap (Dang, King & Inzlicht, 2020), seen as a matrix of witnesses.

### 4.3 How fast a person becomes knowable (Moral Machine, pre-registered)

The studies so far saw each person at most twice, so the looks curve beyond one look was a model. The
Moral Machine (Awad et al., 2018) saw people again and again. It is a website that sets dilemmas for a
self-driving car that must kill one group of characters or another. Each session sets 13 dilemmas. Six
contrasts of character each come up in two of them:

- more lives against fewer;
- men against women;
- fit against large;
- young against old;
- high status against low;
- humans against pets.

Many people played more than one session. The released data hold 31,517,766 such dilemmas,
from 2,093,956 browsers in 3,534,594 sessions. A browser stands for a person here,
which the data allow and which shared computers blur.

**Design.** The analysis was registered before the response files were opened (`PREREG-MM.md`).

- **A look** is one visit's score on one contrast: the share of its two dilemmas in which the person
  spared the first side named above.
- **The crowd** is the mean choice in each dilemma's situation, fitted on other people. The situation
  is who dies if the car stays or swerves, pedestrians or passengers, the crossing signal, and the
  numbers.
- **ρ̂** is fitted on pairs of visits only. From it alone the theory draws the whole curve: skill
  nρ̂² / (nρ̂ + 1 − ρ̂) after n visits.
- **The panel.** The curve is measured on held-out visits of a fixed panel: the people with more than
  K visits on the contrast, where K is the largest number of looks, up to 20, that at least 2,000
  people reach.

**Copying, and one look (M2).** Among the people with two or more visits on a contrast, a visit's
choice is mostly the moment. ρ̂ is 0.08 to 0.16 for the five
contrasts of character, and 0.40 for humans against pets. Copying the person's
other visit therefore loses to the crowd, and by 2ρ̂ − 1:

| Contrast | People | ρ̂ | Copy | 2ρ̂ − 1 | One look | ρ̂² |
|---|---|---|---|---|---|---|
| more lives | 311,536 | 0.113 | −0.773 | −0.774 | 0.0129 | 0.0128 |
| men over women | 295,339 | 0.104 | −0.791 | −0.791 | 0.0109 | 0.0109 |
| fit over large | 224,794 | 0.081 | −0.836 | −0.837 | 0.0067 | 0.0066 |
| young over old | 270,485 | 0.156 | −0.690 | −0.688 | 0.0241 | 0.0243 |
| high status over low | 22,202 | 0.079 | −0.848 | −0.843 | 0.0058 | 0.0062 |
| humans over pets | 297,658 | 0.397 | −0.208 | −0.207 | 0.1569 | 0.1572 |

- **Copying.** The registered test asked for the sign and a gap under .03. It holds in
  6 of 6, and the largest gap is in the third decimal.
- **One look.** The echo after one look scores ρ̂² to within a few ten-thousandths.
- **Copying the raw choice** is worse still, since it carries the other visit's situation along. It
  ranges from −0.23 to −1.09.

**One visit against the whole survey (M3).** 463,675 people also answered the site's
survey: their age, gender, education and income, a political and a religious slider, and their
country. Among those with two visits, a ridge regression on all of it, fitted on other people, knows
less than one visit in 6 of 6 contrasts:

| Contrast | People | Survey | One visit | Both |
|---|---|---|---|---|
| more lives | 87,209 | +0.012 | 0.021 | 0.029 |
| men over women | 80,042 | +0.012 | 0.017 | 0.026 |
| fit over large | 59,105 | +0.007 | 0.012 | 0.018 |
| young over old | 72,687 | +0.009 | 0.040 | 0.046 |
| high status over low | 3,582 | +0.001 | 0.027 | 0.020 |
| humans over pets | 80,533 | +0.086 | 0.232 | 0.257 |

- **The registered gap.** The mean gap is 0.037 (0.035–0.039),
  as registered.
- **Where the survey knows most.** It is humans against pets, at 0.086. One
  visit knows 0.232 there.

**The visit is a unit (M4).** Two dilemmas of a kind in the same visit agree more than two from
different visits:

| Contrast | Within a visit | Across visits | Visits for 80% of the knowable | Country crowd | One visit |
|---|---|---|---|---|---|
| more lives | 0.14 | 0.06 | 31 | +0.0042 | 0.0129 |
| men over women | 0.09 | 0.06 | 34 | +0.0039 | 0.0109 |
| fit over large | 0.10 | 0.04 | 45 | +0.0019 | 0.0067 |
| young over old | 0.19 | 0.09 | 22 | +0.0049 | 0.0241 |
| high status over low | 0.15 | 0.05 | 47 | +0.0033 | 0.0058 |
| humans over pets | 0.44 | 0.28 | 6 | +0.0196 | 0.1569 |

Country, the variable this dataset is famous for, is in the table's last two columns. A crowd that
knows each person's country, shrunk toward the world's, gains +0.002 to
+0.020: between an eighth and about half of what one visit gains.

Part of what the theory calls the day is the visit. Part of the gap, though, is browsers that are
more than one person (below). Among browsers whose stated person never changes, two dilemmas in one
visit still agree 1.2–1.5 times as much as two from different
visits, against 1.6–3.1 times among browsers whose stated person
changes. Looks are worth more spread over visits than packed into one, which is how ECHO's pilot is
built. The knowable is small here, ρ̂ itself, so 80% of
it takes six visits for humans against pets and twenty or more for the rest.

**The looks curve (M1).** The registered test confirmed the curve. Across the 106
(contrast, n) points of the registered panel, measured and predicted skill correlate at
r = 0.992, with a mean gap of 0.0019 (registered: above .95 and below .01).
That panel, browsers with more than twenty visits, turned out to hold few self-consistent people
(Supplementary Information, S2). We therefore also measured the curve where people can be measured, in
an analysis added after the registration:

- **Everyone seen four times or more** (4,826–52,263 browsers per
  contrast). All 18 predicted points lie inside their measured 95% intervals
  (r = 0.99996).
- **Humans against pets.** One, two and three visits know 0.097,
  0.148 and 0.178. The theory, from pairs alone, said
  0.096, 0.147 and 0.178.
- **Where people differ most, the curve lands at every point of every panel,** out to twenty visits
  (20 of 20 in the registered panel).

<!-- figure:looks_mm -->

**Is a browser one person?** This check is exploratory. The site's survey asks for age, gender and
education after each session. Among the 24,478 browsers that answered it at least
twice, 27% report a different person at some point: an age more than a year apart, or
another gender or education.

- **Not the whole story of the fall in ρ̂.** That share rises only from 25% at two
  sessions to about 32% at seven to twenty. So shared machines are common, but they
  do not by themselves explain the steep fall in ρ̂ with visits. People trying the answers out remain
  a candidate.
- **The copy law's sign turns where the theory says it should.** Among the
  17,913 browsers whose stated person never changes, ρ̂ is higher in every contrast.
  For humans against pets it is 0.54, above one half. There, copying the other
  visit beats the crowd (+0.072), as 2ρ̂ − 1 says (+0.074).
  Among browsers whose stated person changes, ρ̂ is 0.40 and copying loses
  (−0.189 against −0.196).

The theory does not need ρ to be the same in every panel or every group. It needs ρ to be measured
where it is applied, and that is what the debrief and the pilot do.

**Again against elsewhere.** This check is exploratory. A visit's choice on one contrast can be read from
three things:

- **again:** the same contrast in another visit;
- **elsewhere:** the five other contrasts in that other visit;
- **same visit:** the five other contrasts in the target's own visit.

| Contrast | Again | Elsewhere | Same visit |
|---|---|---|---|
| more lives | 0.013 | 0.014 | 0.060 |
| men over women | 0.011 | 0.002 | 0.008 |
| fit over large | 0.007 | 0.003 | 0.013 |
| young over old | 0.025 | 0.014 | 0.062 |
| high status over low | 0.013 | 0.010 | 0.047 |
| humans over pets | 0.158 | 0.014 | 0.045 |

- **Where people differ in the situation, the situation is what knows them.** For humans against pets,
  again knows 0.158, elsewhere 0.014, and the same visit's other
  choices 0.045.
- **Where they barely differ, what little there is to know is general and passing.** For the five
  contrasts of character (ρ̂ near .1):
  - Elsewhere knows a good part of what again knows (0.002–0.014
    against 0.007–0.025), and as much for more lives.
  - The same visit's other choices know most in four of the five. They share the visit's state, as M4
    found.

The thesis holds where it has something to hold: watching again in the situation of interest matters
in proportion to how much people differ in it.

## 5. Study 3: a world that watches (pre-registered)

The studies above say that knowing a person takes watching them again, in the situation of interest. We
built the instrument that does it. ECHO is a procedural multiplayer world, live at
echovirtualworld.com. It brings people back to the same kinds of situation, and each player's actions
train an *echo* of them, learned by a Bayesian engine. Study 3 sets six classic paradigms in its world
as ordinary encounters with the world's own stakes:

| Paradigm | In the village | Choice, coded 0..1 |
|---|---|---|
| Dictator game (Forsythe et al., 1994) | A thin stranger by the path looks at your bread; you carry three loaves | loaves given: 0, ⅓, ⅔, 1 |
| Trust game, first move (Berg, Dickhaut & McCabe, 1995) | Someone at the water asks to borrow your raft; one time in four it does not come back | lent 1, kept 0 |
| Risk, mean held fixed (cf. Holt & Laury, 2002) | A fisher offers two fish now, or a bet on the tide: three or one, or four or none | safe 0, even 0.5, long 1 |
| Delay (Frederick, Loewenstein & O'Donoghue, 2002) | A farmer's child offers a handful of grain now, or a seed that is three handfuls tomorrow | planted 1, ate 0 |
| Exploration (cf. Wilson et al., 2014) | An overgrown path leaves the marked way | followed 1, passed 0 |
| Approach | A traveller sits alone by a small fire | went up 1, walked on 0 |

**Procedure.** Friends join with a nickname and consent.

1. **Before the first visit.** They place themselves on the echo's eight axes and say what they would
   do in each of the six.
2. **The visits.** They come two or three times, a day apart, for 25 minutes. The six are set out one
   at a time, in an order counterbalanced across people.
3. **After each visit.** Each rates the friends they know and guesses what those friends would do.

The witnesses are three: the person's words, the friends' median guess, and the two-layer echo. The
echo is fitted by variance components on everyone but the person predicted, with each choice's
stability partially pooled. It is predicted for the next visit from the visits before.

**The village around the six.** The six are not all a visit holds. Something is going on near the
person nearly all the time:

- something happens a few strides ahead, every few seconds;
- someone comes along the way and stops to meet them;
- something lies by the way.

In a played 25-minute visit, something was within reach or under way within 15 m for 92% of the time.
Thirty of these moments are published paradigms, each set as village life, with its manipulation kept
as randomised arms:

- an old man who has fallen, with two onlookers or none (Darley & Latané, 1968);
- fishers sure the shorter boat is the longer, unanimous or not (Asch, 1956);
- a purse with two coins or nine (Cohn et al., 2019);
- an honesty stall under a nazar charm or not (Bateson, Nettle & Roberts, 2006);
- a knucklebone throw seen or hidden (Fischbacher & Föllmi-Heusi, 2013);
- a loaf promised to someone's mother (Charness & Dufwenberg, 2006).

The full list, its evidence and its arms are in Supplementary Information S5. Every moment's act trains
the echo under a label the engine already reads, and none is a label of the six. Every moment a person
saw is recorded, acted on or not, with its arm.

The moments make three secondary, exploratory analyses possible:

- whether the arms move behaviour the literature's way inside one world, with the same people;
- how consistent a person is across visits, and across moments that read one thing;
- how much of the echo's skill in a never-seen situation comes from the moments.

Together they ask whether many looks at other situations can stand in for one look at the situation
itself.

**The debrief.** After a person's last visit they see who knew them best. For each of the six, it shows:

- their words;
- their friends' median guess, when at least two friends guessed;
- their echo's guess;
- what they did;
- what share of the knowable the echo now holds.

That debrief is also the product's loop (web decision C80).

**Registration and power.** The study's analysis is registered (`research/paper/preregistration.md`)
and fixed in code, run on the world's own export. Its central test, two layers against one, has
power 82% at 20 friends with three visits, in simulations grounded
in published ranges (Supplementary Information, S4). The analyses of the moments are registered with it
as estimates (RQ6–RQ8). At pilot size they describe; a between-arm test needs the open world's numbers.

## 6. Discussion

Four pre-registered studies, two million people and one closed-form theory give a single answer to the
question of who knows a person's next choice. The crowd knows the typical answer. A persona, however
rich and however cleverly read, adds a few percent. The person's own earlier choice in the same
situation carries the rest, and the theory says exactly how much each further look adds.

**Evaluating twins.** The field's yardstick hides that a twin can be accurate without knowing anyone.

- On the field's own benchmark, a guess that knows nobody scores 93% of the retest,
  above every released twin.
- "Normalised accuracy" against the retest compares a twin with a noisy witness, not with what is
  knowable. The knowable ceiling, estimated from the same data, is 0.869
  (0.866–0.871), against the retest's
  0.817.
- Twins should be reported against the crowd, with individual-level r beside accuracy, and as a share
  of the knowable.

**Building twins.** The bottleneck is information, not the model.

- A 500-question persona carries a few percent of what is knowable about a person's next choice in a
  situation. The persona bound caps every model that reads only it, language model or regression.
- One earlier observation of the person in the same situation carries a share ρ of the knowable
  (ρ² of ρ). That is about half on Twin-2K-500's tasks, where three observations carry about four
  fifths.
- How much each further observation adds is predictable from pairs alone (§4.3).
- How knowable a person is depends on the situation: ρ is .08–.16 for moral contrasts of character and
  .40 for humans against pets. A twin promising to know someone must be built on situations where
  people differ, and must measure ρ where it is applied.
- The echo composes with any twin: laid on the released LLM twins it lifts them from
  0.724 to 0.823.

**Psychology.** The decomposition is old: aggregation, if-then signatures, latent state–trait models,
Kelley's (1927) true-score estimate and Spearman–Brown. What is new is measuring it at scale, against
the systems now built to replace people in research, with every witness scored on the same answers. The
retest turns out not to be a ceiling, and the rate of knowing a person turns out to be predictable. The
persona's poor showing is the personality coefficient (Mischel, 1968) seen from the machine's side.

**A world that watches.** If knowing someone takes watching them again in the situations that matter,
the instrument is a place people come back to. Looks are worth more spread over visits than packed into
one, since choices in one visit share its state (§4.3). ECHO sets out comparable situations again and
again, at no cost per observation, with consent, as play. Its debrief, "who knew you best?", turns the
measurement into the reason to return and the reason to invite friends, who are the human baseline.

**Scope.** Twin-2K-500's choices are hypothetical, and the Moral Machine's participants are browsers,
some of them shared. The knowable ceiling for discrete answers rests on an ordered latent model, which
reproduced the observed one-look echo to the third decimal. Better prompting may raise the LLM twins,
but not past the persona bound if the persona is all they read.

## Methods

**Data.**

- **Twin-2K-500** (Toubia et al., 2025; HuggingFace, CC BY 4.0): 2,058 US adults, about 500
  questions, 17 tasks retested after two weeks, and the authors' released twins.
- **The Basel–Berlin Risk Study** (Frey et al., 2017; OSF rce7g): incentivised risk tasks, retested after
  about six months.
- **The Self-Regulation Ontology** (Eisenberg et al., 2019; GitHub, CC BY 4.0): 522 adults, 37 tasks and
  22 surveys, 150 retested after about four months.
- **The Moral Machine** (Awad et al., 2018; OSF 3hvt2, CC BY 4.0): 31,517,766 dilemmas from
  2,093,956 browsers.

**Registration.** Each analysis was registered in the public repository before it was run, and the
Moral Machine's before its response files were opened. The commits are the timestamps (Statements).

**Skill and inference.**

- **Skill** is 1 − MSE / MSE(crowd). Twin-2K-500 uses its authors' own accuracy metric.
- **Fitting.** Every witness is fitted on people other than the one it predicts, by cross-fitting over
  people.
- **Intervals** are bootstrap percentiles over people.
- **Tests** are sign-flip tests over people, one-sided where a direction was registered.

**Guarantees.**

- **Leaks.** Changing one person's truth moves none of their own predictions, for every witness, and six
  planted leaks are each caught by the tests.
- **Theory.** The closed forms match a Monte Carlo of their model.
- **Pipeline.** The Moral Machine pipeline was first run on synthetic people whose answer is known. That
  run caught a bug before the real one.

## Statements

**Data availability.** The four public datasets are openly available at the sources above.

**Code availability.** All analysis code, the registrations and the result files this paper is built
from are at https://github.com/artunbalta/echo (`research/`).

**Pre-registration.** Each registration is in the repository, committed before its analysis was run:

- Study 1: `research/deeds/PREREG.md` (commit 63757d0);
- Study 2: `PREREG-BBRS.md` (dfc8349);
- Study 2b: `PREREG-SRO.md` (2c23f3b);
- Study 2c: `PREREG-MM.md` (3748247), before the response files were opened;
- Study 3: `research/paper/preregistration.md`.

**Ethics.** Studies 1–2c are secondary analyses of public, de-identified data.

**Competing interests.** The author founded ECHO, the software used in Study 3, and may benefit from its
commercial use.

**Author contributions.** A.B. conceived the study, developed the theory, wrote the software, analysed
the data and wrote the paper.

## Supplementary Information

### S1. Deviations from the registrations, and results that did not come out as registered

All are reported here, beside the registered analyses.

- **Study 1, number of twins.** The release has 13 distinct twin specifications, not the 11 the
  registration counted. All are used.
- **Study 1, partial coverage.** Some specifications answered only some people. The registered rule
  scores a silent twin as the crowd; each twin is also scored on the people it answered (§3.4). The
  conclusions are the same either way.
- **Study 1, the authors' direction.** Trained on wave 4 to predict waves 1–3, the registered persona
  echo does not beat the retest (Δ = +0.0005). The crowd-transition echo does.
- **Study 1, added analyses.** The crowd-transition echo and the per-task test of "copying beats the
  crowd iff ρ > ½" were added after the registration.
- **Study 2.** The echo is above zero on 6 of 7 tasks. The exception is decisions
  from experience, a task with no retest reliability.
- **Study 2b.** Copying's skill correlates with 2ρ − 1 at r = .88 across
  measures, short of the registered .9, mostly through heavy-tailed measures.
- **Study 2c, coding.** The survey's age and religiosity hold impossible values; values outside the
  data's own stated ranges are treated as missing. A person is the user part of `ExtendedSessionID`,
  since the `UserID` column was stored rounded.
- **Study 2c, added analyses.** These were added after the registration:
  - the looks-curve panels below the registered one;
  - whether a browser is one person;
  - again against elsewhere.

### S2. Study 2c: the looks curve in every panel

**The registered panel.** The registered panel is the browsers with more than K visits,
K = 20 for five contrasts and 6 for status:
2,331–4,928 browsers per contrast. By the registered criterion the
curve holds. Across the 106 (contrast, n) points, measured and predicted skill
correlate at r = 0.992, with a mean gap of 0.0019 (registered:
above .95 and below .01).

Why the registered panel is a weak test:

- **Barely self-consistent.** Browsers that played 21 times or more agree with themselves little
  (ρ̂ 0.008–0.068, against 0.08–0.40
  among everyone with two visits). Shared machines would do that.
- **Noisy where it is near zero.** ρ̂ there is about as noisy as it is large, so for five contrasts the
  curve hugs zero and the criterion is easy to meet.
- **Humans against pets carries signal.** The measured curve rises from
  0.0045 at one visit to 0.0388 at twenty
  (0.0297–0.0478). The theory, from pairs alone, said
  0.0049 and 0.0408.
- **Where ρ̂ is near zero,** the measured curve sits below the theory's. A κ set from a noisy ρ̂ does
  worse than the theory, which assumes ρ known, and averaging the theory over noisy ρ̂ (Jensen's
  inequality) inflates it.

**Every panel.** The curve was also measured on everyone with more than K visits for smaller K, an
analysis added after the registration. Each cell counts the predicted points that lie inside their
measured 95% interval:

| Contrast | More than 3 visits | More than 6 | More than 10 | More than 20 (registered) |
|---|---|---|---|---|
| more lives | 3/3 | 6/6 | 0/10 | 0/20 |
| men over women | 3/3 | 6/6 | 1/10 | 0/20 |
| fit over large | 3/3 | 1/6 | 0/10 | 1/20 |
| young over old | 3/3 | 4/6 | 4/10 | 0/20 |
| high status over low | 3/3 | 6/6 | 0/10 | 6/6 |
| humans over pets | 3/3 | 6/6 | 10/10 | 20/20 |
| browsers per contrast | 4,826–52,263 | 2,331–19,119 | 1,344–10,289 | 2,331–4,928 |
| all points (r, mean gap) | 18/18 (0.99996, 0.0004) | 29/36 (0.99985, 0.0008) | 15/60 (0.989, 0.0028) | 27/106 (0.992, 0.0019) |

- **Where ρ̂ is measured on many people, the curve lands.** At four visits or more, all
  18 points do. For humans against pets the measured skill is
  0.097, 0.148 and 0.178 after one, two and
  three visits. The theory, from pairs alone, said 0.096,
  0.147 and 0.178.
- **Humans against pets lands in every panel.** It is the contrast where people differ most, and every
  point of every panel lies inside its interval, out to twenty visits in the registered one.
- **Where ρ̂ is near zero, the curve misses.** In the heaviest panels the other contrasts have ρ̂ of .01
  to .04, about as noisy as it is large, and most of their points miss.
- **The more a browser played, the less it is one person.** For humans against pets, ρ̂ falls with
  the number of visits the panel asks for:

  | Panel | ρ̂ |
  |---|---|
  | two visits or more | 0.40 |
  | 4 or more | 0.31 |
  | 7 or more | 0.20 |
  | 11 or more | 0.13 |
  | 21 or more | 0.07 |

  Shared machines would do that, and so would people trying the answers out.

### S3. Study 1, task by task

The 17 tasks of Twin-2K-500, ordered by retest reliability ρ:

- **ρ and the ceiling** come from the ordered latent model.
- **The accuracies** are observed, forward direction.
- **r** is the individual-level correlation of the twin and of the retest.
- **"Echo, one look"** is the crowd-transition echo.

Two patterns stand out:

- On several tasks the headline twin gives the crowd's answer to almost everyone. It scores exactly
  the crowd's accuracy with r ≈ 0.
- On the framing problem, the sunk-cost task and the Allais problem it falls far below the crowd.

| Task | ρ | Crowd | Headline twin (r) | Retest (r) | Echo, one look | Ceiling |
|---|---|---|---|---|---|---|
| prob matching vs. max | 0.42 | 0.766 | 0.766 (0.00) | 0.744 (0.24) | 0.776 | 0.816 |
| framing problem | 0.48 | 0.814 | 0.717 (−0.03) | 0.803 (0.33) | 0.829 | 0.859 |
| base rate | 0.48 | 0.834 | 0.804 (0.02) | 0.835 (0.31) | 0.862 | 0.883 |
| conjunction problem (Linda) | 0.49 | 0.827 | 0.780 (0.02) | 0.824 (0.38) | 0.850 | 0.875 |
| sunk cost fallacy | 0.54 | 0.782 | 0.688 (−0.01) | 0.788 (0.38) | 0.807 | 0.848 |
| outcome bias | 0.58 | 0.860 | 0.860 (0.02) | 0.863 (0.43) | 0.878 | 0.904 |
| denominator neglect | 0.60 | 0.621 | 0.568 (−0.04) | 0.722 (0.40) | 0.722 | 0.796 |
| Allais | 0.64 | 0.629 | 0.509 (0.00) | 0.741 (0.45) | 0.741 | 0.809 |
| non-separability of risks and benefits | 0.67 | 0.823 | 0.805 (0.08) | 0.863 (0.55) | 0.870 | 0.903 |
| myside | 0.69 | 0.802 | 0.776 (0.17) | 0.846 (0.59) | 0.849 | 0.891 |
| less is more | 0.70 | 0.764 | 0.757 (0.17) | 0.831 (0.59) | 0.833 | 0.879 |
| omission | 0.70 | 0.732 | 0.731 (0.13) | 0.806 (0.58) | 0.809 | 0.860 |
| anchoring and adjustment | 0.71 | 0.786 | 0.673 (0.02) | 0.842 (0.57) | 0.853 | 0.887 |
| absolute vs. relative savings | 0.72 | 0.718 | 0.664 (0.01) | 0.792 (0.50) | 0.792 | 0.850 |
| false consensus | 0.72 | 0.793 | 0.746 (0.28) | 0.861 (0.63) | 0.867 | 0.902 |
| WTA/WTP-Thaler | 0.79 | 0.835 | 0.793 (0.08) | 0.892 (0.64) | 0.891 | 0.923 |
| pricing | 0.87 | 0.559 | 0.669 (0.32) | 0.839 (0.67) | 0.839 | 0.879 |

### S4. Study 3's registered analysis on simulated groups

These are simulations, not data: (120 simulated groups of 16, grounded in published ranges). When the
situation comes again:

- the two-layer echo reaches a skill of +0.34 over the base rate;
- friends reach +0.26;
- the person's own words reach +0.26;
- a one-layer, trait-only echo reaches +0.03;
- copying the first visit reaches +0.34.

The echo matches the friends after a median of 7 minutes of play. In a situation never
seen, words and friends (+0.26, +0.23) beat the echo
(+0.00), as Study 1's elsewhere results lead one to expect.

The central test (two layers against one) has power 65% at 16
friends with two visits. It has 82% at 20 friends with three.

<!-- figure:curve -->

<!-- figure:curve -->

### S5. The village's moments

Each moment is a published paradigm set as village life, with its manipulation as randomised arms where
it has one. Each person meets one arm first, counterbalanced, then the others in turn. Grades follow
our review of 71 paradigms (420 DOIs checked against Crossref). The registry is
`packages/planet/lib/moments.ts`; the detail is in `docs/world-design/village-experiments.md`.

| Moment | Paradigm | Arm | Read as | Evidence |
|---|---|---|---|---|
| An old man who has fallen | Bystander effect (Darley & Latané, 1968) | alone; two onlookers | helps (H9) | robust (Fischer et al., 2011) |
| Fishers sure the shorter boat is longer | Conformity (Asch, 1956) | unanimous; one dissenter | agrees or differs (H3) | robust (Bond & Smith, 1996; Allen & Levine, 1971) |
| People stopped, looking up | Crowd drawing power (Milgram, Bickman & Berkowitz, 1969) | one; five | looks up (H3) | replicated (Gallup et al., 2012) |
| Boys teasing a smaller one | Participant roles (Salmivalli et al., 1996) | — | joins, stops it, stands by him (D9, D3, G1) | roles robust |
| A field wall; a net to haul | Social loafing (Latané, Williams & Harkins, 1979; Ingham et al., 1974) | alone; a crew | joins; effort held (C11) | robust (Karau & Williams, 1993) |
| A fishwife's basket meant for someone else | Excess change (Azar, Yosef & Bar-Eli, 2013) | — | returns or keeps (H2) | registered replication |
| An old man playing the kaval | Aesthetic dwell; music reward (Mas-Herrero et al., 2013) | — | dwell (J2) | — |
| Tea on an old woman's step | Answering a bid (Albert & Kessler, 1978) | — | joins, closes, ignores (G1, E4, E6) | weak as an experiment |
| A hopelessly tangled net | Task persistence (Feather, 1961) | — | time held (G8) | reliable |
| A loaf for someone's mother | Promises (Charness & Dufwenberg, 2006; Vanberg, 2008) | a hurry; none (Darley & Batson, 1973) | made, kept, broken (G7) | robust; hurry weak |
| A man lying on the path at night | Piliavin, Rodin & Piliavin (1969) | a cane; a bottle | helps (H9) | mixed |
| A fire with stories round it | Group affiliation | — | joins, watches, avoids (G1, A4) | — |
| A young woman crying | Ease of escape (Batson et al., 1981) | on the way; to one side | sits with her (H9) | robust |
| Dolphins in the bay | Awe (Keltner & Haidt, 2003; Piff et al., 2015) | — | dwell (J2) | unreplicated |
| Someone at one end of a bench | Personal space (Sommer, 1959; Felipe & Sommer, 1966) | an elder; a peer | sits close or far (A1, A3) | robust; stable (Hayduk, 1983) |
| An old man's tale stopped before its end | Curiosity paid in time (Loewenstein, 1994; Kang et al., 2009) | a 20 s pause; 45 s | asks or waits (D2) | effect robust |
| A knucklebone throw | Lying for gain (Fischbacher & Föllmi-Heusi, 2013) | seen; unseen (Gneezy, Kajackaite & Sobel, 2018) | truth or tava (H2) | robust (Abeler, Nosenzo & Raymond, 2019) |
| A stray ball that hits you | Apology (Ohbuchi, Kameda & Agarie, 1989) | an apology; none | forgives, retaliates (G10) | robust (Fehr, Gelfand & Nag, 2010) |
| A greeting in passing | Courtesy across status | the headman; a water-carrier; anybody | warm, neutral, silent (G2, G3, G5) | stability untested |
| A man who knocks into you and swears | Insult (Cohen et al., 1996) | — | smooths, persists, withdraws (G8, D8, G9) | no preregistered replication |
| Someone on a narrow path | Giving way (Dabbs & Stokes, 1975) | an elder; a girl with jugs | steps aside or not (H2, D3) | mixed |
| A pedlar asking the way; heavy jugs; a lantern gone out | Helping strangers (Levine et al., 1994, 2001) | — | helps (H9) | robust |
| A purse in the grass | Civic honesty (Cohn et al., 2019) | two coins; nine | returns or takes (H2) | robust |
| A field gate left open | Unenforced rules (Keizer, Lindenberg & Steg, 2008) | — | shuts it (H3) | mixed |
| Rubbish by the way | Littering norms (Cialdini, Reno & Kallgren, 1990) | one piece; seven | picks it up (J5) | mixed |
| A lamb caught in a fence | Costly help to a creature | — | frees it (H9) | — |
| A fallen woodpile | Order as conscientiousness (Gosling et al., 2002) | — | stacks it (J5) | robust as a cue |
| An honesty stall | Honesty boxes (Levitt, 2006); watching eyes (Bateson, Nettle & Roberts, 2006) | a nazar charm; none | one jar or three (H3, H2) | mixed (Dear, Dutton & Fox, 2019) |

**Kept apart from the six.**

- No moment uses a label of the six, and none begins within 60 m of a staging.
- Awe waits eight minutes into a visit, because awe raises giving.
- The review found that dividing a catch as the proposer was too close to the dictator item; that moment
  was removed before any participant played.

## References

- Abeler, J., Nosenzo, D., & Raymond, C. (2019). Preferences for truth-telling. *Econometrica, 87*(4), 1115–1153. https://doi.org/10.3982/ECTA14673
- Albert, S., & Kessler, S. (1978). Ending social encounters. *Journal of Experimental Social Psychology, 14*(6), 541–553. https://doi.org/10.1016/0022-1031(78)90048-3
- Allen, V. L., & Levine, J. M. (1971). Social support and conformity: The role of independent assessment of reality. *Journal of Experimental Social Psychology, 7*(1), 48–58. https://doi.org/10.1016/0022-1031(71)90054-0
- Argyle, L. P., Busby, E. C., Fulda, N., Gubler, J. R., Rytting, C., & Wingate, D. (2023). Out of one, many: Using language models to simulate human samples. *Political Analysis, 31*(3), 337–351. https://doi.org/10.1017/pan.2023.2
- Asch, S. E. (1956). Studies of independence and conformity: I. A minority of one against a unanimous majority. *Psychological Monographs, 70*(9), 1–70. https://doi.org/10.1037/h0093718
- Awad, E., Dsouza, S., Kim, R., Schulz, J., Henrich, J., Shariff, A., Bonnefon, J.-F., & Rahwan, I. (2018). The Moral Machine experiment. *Nature, 563*(7729), 59–64. https://doi.org/10.1038/s41586-018-0637-6
- Azar, O. H., Yosef, S., & Bar-Eli, M. (2013). Do customers return excessive change in a restaurant? A field experiment on dishonesty. *Journal of Economic Behavior & Organization, 93*, 219–226. https://doi.org/10.1016/j.jebo.2013.03.031
- Bateson, M., Nettle, D., & Roberts, G. (2006). Cues of being watched enhance cooperation in a real-world setting. *Biology Letters, 2*(3), 412–414. https://doi.org/10.1098/rsbl.2006.0509
- Batson, C. D., Duncan, B. D., Ackerman, P., Buckley, T., & Birch, K. (1981). Is empathic emotion a source of altruistic motivation? *Journal of Personality and Social Psychology, 40*(2), 290–302. https://doi.org/10.1037/0022-3514.40.2.290
- Berg, J., Dickhaut, J., & McCabe, K. (1995). Trust, reciprocity, and social history. *Games and Economic Behavior, 10*(1), 122–142.
- Bond, R., & Smith, P. B. (1996). Culture and conformity: A meta-analysis of studies using Asch's (1952b, 1956) line judgment task. *Psychological Bulletin, 119*(1), 111–137. https://doi.org/10.1037/0033-2909.119.1.111
- Brown, W. (1910). Some experimental results in the correlation of mental abilities. *British Journal of Psychology, 3*(3), 296–322. https://doi.org/10.1111/j.2044-8295.1910.tb00207.x
- Charness, G., & Dufwenberg, M. (2006). Promises and partnership. *Econometrica, 74*(6), 1579–1601. https://doi.org/10.1111/j.1468-0262.2006.00719.x
- Cialdini, R. B., Reno, R. R., & Kallgren, C. A. (1990). A focus theory of normative conduct: Recycling the concept of norms to reduce littering in public places. *Journal of Personality and Social Psychology, 58*(6), 1015–1026. https://doi.org/10.1037/0022-3514.58.6.1015
- Cohen, D., Nisbett, R. E., Bowdle, B. F., & Schwarz, N. (1996). Insult, aggression, and the southern culture of honor: An "experimental ethnography." *Journal of Personality and Social Psychology, 70*(5), 945–960. https://doi.org/10.1037/0022-3514.70.5.945
- Cohn, A., Maréchal, M. A., Tannenbaum, D., & Zünd, C. L. (2019). Civic honesty around the globe. *Science, 365*(6448), 70–73. https://doi.org/10.1126/science.aau8712
- Dabbs, J. M., & Stokes, N. A. (1975). Beauty is power: The use of space on the sidewalk. *Sociometry, 38*(4), 551. https://doi.org/10.2307/2786367
- Dang, J., King, K. M., & Inzlicht, M. (2020). Why are self-report and behavioral measures weakly correlated? *Trends in Cognitive Sciences, 24*(4), 267–269. https://doi.org/10.1016/j.tics.2020.01.007
- Darley, J. M., & Batson, C. D. (1973). "From Jerusalem to Jericho": A study of situational and dispositional variables in helping behavior. *Journal of Personality and Social Psychology, 27*(1), 100–108. https://doi.org/10.1037/h0034449
- Darley, J. M., & Latané, B. (1968). Bystander intervention in emergencies: Diffusion of responsibility. *Journal of Personality and Social Psychology, 8*(4), 377–383. https://doi.org/10.1037/h0025589
- Dear, K., Dutton, K., & Fox, E. (2019). Do "watching eyes" influence antisocial behavior? A systematic review & meta-analysis. *Evolution and Human Behavior, 40*(3), 269–280. https://doi.org/10.1016/j.evolhumbehav.2019.01.006
- Eisenberg, I. W., Bissett, P. G., Enkavi, A. Z., Li, J., MacKinnon, D. P., Marsch, L. A., & Poldrack, R. A. (2019). Uncovering the structure of self-regulation through data-driven ontology discovery. *Nature Communications, 10*, 2319. https://doi.org/10.1038/s41467-019-10301-1
- Enkavi, A. Z., Eisenberg, I. W., Bissett, P. G., Mazza, G. L., MacKinnon, D. P., Marsch, L. A., & Poldrack, R. A. (2019). Large-scale analysis of test–retest reliabilities of self-regulation measures. *PNAS, 116*(12), 5472–5477. https://doi.org/10.1073/pnas.1818430116
- Epstein, S. (1979). The stability of behavior: I. On predicting most of the people much of the time. *Journal of Personality and Social Psychology, 37*(7), 1097–1126.
- Feather, N. T. (1961). The relationship of persistence at a task to expectation of success and achievement related motives. *Journal of Abnormal and Social Psychology, 63*(3), 552–561. https://doi.org/10.1037/h0045671
- Fehr, R., Gelfand, M. J., & Nag, M. (2010). The road to forgiveness: A meta-analytic synthesis of its situational and dispositional correlates. *Psychological Bulletin, 136*(5), 894–914. https://doi.org/10.1037/a0019993
- Felipe, N. J., & Sommer, R. (1966). Invasions of personal space. *Social Problems, 14*(2), 206–214. https://doi.org/10.1525/sp.1966.14.2.03a00080
- Fischbacher, U., & Föllmi-Heusi, F. (2013). Lies in disguise: An experimental study on cheating. *Journal of the European Economic Association, 11*(3), 525–547. https://doi.org/10.1111/jeea.12014
- Fischer, P., Krueger, J. I., Greitemeyer, T., Vogrincic, C., Kastenmüller, A., Frey, D., Heene, M., Wicher, M., & Kainbacher, M. (2011). The bystander-effect: A meta-analytic review on bystander intervention in dangerous and non-dangerous emergencies. *Psychological Bulletin, 137*(4), 517–537. https://doi.org/10.1037/a0023304
- Fleeson, W. (2001). Toward a structure- and process-integrated view of personality: Traits as density distributions of states. *Journal of Personality and Social Psychology, 80*(6), 1011–1027.
- Forsythe, R., Horowitz, J. L., Savin, N. E., & Sefton, M. (1994). Fairness in simple bargaining experiments. *Games and Economic Behavior, 6*(3), 347–369.
- Frederick, S., Loewenstein, G., & O'Donoghue, T. (2002). Time discounting and time preference: A critical review. *Journal of Economic Literature, 40*(2), 351–401.
- Frey, R., Pedroni, A., Mata, R., Rieskamp, J., & Hertwig, R. (2017). Risk preference shares the psychometric structure of major psychological traits. *Science Advances, 3*(10), e1701381. https://doi.org/10.1126/sciadv.1701381
- Gallup, A. C., Hale, J. J., Sumpter, D. J. T., Garnier, S., Kacelnik, A., Krebs, J. R., & Couzin, I. D. (2012). Visual attention and the acquisition of information in human crowds. *Proceedings of the National Academy of Sciences, 109*(19), 7245–7250. https://doi.org/10.1073/pnas.1116141109
- Gneezy, U., Kajackaite, A., & Sobel, J. (2018). Lying aversion and the size of the lie. *American Economic Review, 108*(2), 419–453. https://doi.org/10.1257/aer.20161553
- Gosling, S. D., Ko, S. J., Mannarelli, T., & Morris, M. E. (2002). A room with a cue: Personality judgments based on offices and bedrooms. *Journal of Personality and Social Psychology, 82*(3), 379–398. https://doi.org/10.1037/0022-3514.82.3.379
- Hayduk, L. A. (1983). Personal space: Where we now stand. *Psychological Bulletin, 94*(2), 293–335. https://doi.org/10.1037/0033-2909.94.2.293
- Hedge, C., Powell, G., & Sumner, P. (2018). The reliability paradox: Why robust cognitive tasks do not produce reliable individual differences. *Behavior Research Methods, 50*(3), 1166–1186. https://doi.org/10.3758/s13428-017-0935-1
- Holt, C. A., & Laury, S. K. (2002). Risk aversion and incentive effects. *American Economic Review, 92*(5), 1644–1655.
- Ingham, A. G., Levinger, G., Graves, J., & Peckham, V. (1974). The Ringelmann effect: Studies of group size and group performance. *Journal of Experimental Social Psychology, 10*(4), 371–384. https://doi.org/10.1016/0022-1031(74)90033-X
- Kang, M. J., Hsu, M., Krajbich, I. M., Loewenstein, G., McClure, S. M., Wang, J. T., & Camerer, C. F. (2009). The wick in the candle of learning: Epistemic curiosity activates reward circuitry and enhances memory. *Psychological Science, 20*(8), 963–973. https://doi.org/10.1111/j.1467-9280.2009.02402.x
- Karau, S. J., & Williams, K. D. (1993). Social loafing: A meta-analytic review and theoretical integration. *Journal of Personality and Social Psychology, 65*(4), 681–706. https://doi.org/10.1037/0022-3514.65.4.681
- Keizer, K., Lindenberg, S., & Steg, L. (2008). The spreading of disorder. *Science, 322*(5908), 1681–1685. https://doi.org/10.1126/science.1161405
- Kelley, T. L. (1927). *Interpretation of Educational Measurements.* World Book.
- Keltner, D., & Haidt, J. (2003). Approaching awe, a moral, spiritual, and aesthetic emotion. *Cognition and Emotion, 17*(2), 297–314. https://doi.org/10.1080/02699930302297
- Latané, B., Williams, K., & Harkins, S. (1979). Many hands make light the work: The causes and consequences of social loafing. *Journal of Personality and Social Psychology, 37*(6), 822–832. https://doi.org/10.1037/0022-3514.37.6.822
- Levine, R. V., Martinez, T. S., Brase, G., & Sorenson, K. (1994). Helping in 36 U.S. cities. *Journal of Personality and Social Psychology, 67*(1), 69–82. https://doi.org/10.1037/0022-3514.67.1.69
- Levine, R. V., Norenzayan, A., & Philbrick, K. (2001). Cross-cultural differences in helping strangers. *Journal of Cross-Cultural Psychology, 32*(5), 543–560. https://doi.org/10.1177/0022022101032005002
- Levitt, S. D. (2006). White-collar crime writ small: A case study of bagels, donuts, and the honor system. *American Economic Review, 96*(2), 290–294. https://doi.org/10.1257/000282806777212161
- Loewenstein, G. (1994). The psychology of curiosity: A review and reinterpretation. *Psychological Bulletin, 116*(1), 75–98. https://doi.org/10.1037/0033-2909.116.1.75
- Mas-Herrero, E., Marco-Pallarés, J., Lorenzo-Seva, U., Zatorre, R. J., & Rodriguez-Fornells, A. (2013). Individual differences in music reward experiences. *Music Perception, 31*(2), 118–138. https://doi.org/10.1525/mp.2013.31.2.118
- Milgram, S., Bickman, L., & Berkowitz, L. (1969). Note on the drawing power of crowds of different size. *Journal of Personality and Social Psychology, 13*(2), 79–82. https://doi.org/10.1037/h0028070
- Mischel, W. (1968). *Personality and Assessment.* Wiley.
- Mischel, W., & Shoda, Y. (1995). A cognitive-affective system theory of personality. *Psychological Review, 102*(2), 246–268.
- Murphy, A. H. (1992). Climatology, persistence, and their linear combination as standards of reference in skill scores. *Weather and Forecasting, 7*(4), 692–698. https://doi.org/10.1175/1520-0434(1992)007<0692:CPATLC>2.0.CO;2
- Ohbuchi, K., Kameda, M., & Agarie, N. (1989). Apology as aggression control: Its role in mediating appraisal of and response to harm. *Journal of Personality and Social Psychology, 56*(2), 219–227. https://doi.org/10.1037/0022-3514.56.2.219
- Ouellette, J. A., & Wood, W. (1998). Habit and intention in everyday life: The multiple processes by which past behavior predicts future behavior. *Psychological Bulletin, 124*(1), 54–74. https://doi.org/10.1037/0033-2909.124.1.54
- Park, J. S., Zou, C. Q., Shaw, A., Hill, B. M., Cai, C., Morris, M. R., Willer, R., Liang, P., & Bernstein, M. S. (2024). Generative agent simulations of 1,000 people. arXiv:2411.10109.
- Peng, T., Gui, G., Brucks, M., Merlau, D. J., Fan, G. J., Ben Sliman, M., Johnson, E. J., et al. (2026). Digital twins as funhouse mirrors: Five key distortions. arXiv:2509.19088.
- Piff, P. K., Dietze, P., Feinberg, M., Stancato, D. M., & Keltner, D. (2015). Awe, the small self, and prosocial behavior. *Journal of Personality and Social Psychology, 108*(6), 883–899. https://doi.org/10.1037/pspi0000018
- Piliavin, I. M., Rodin, J., & Piliavin, J. A. (1969). Good Samaritanism: An underground phenomenon? *Journal of Personality and Social Psychology, 13*(4), 289–299. https://doi.org/10.1037/h0028433
- Salmivalli, C., Lagerspetz, K., Björkqvist, K., Österman, K., & Kaukiainen, A. (1996). Bullying as a group process: Participant roles and their relations to social status within the group. *Aggressive Behavior, 22*(1), 1–15. https://doi.org/10.1002/(SICI)1098-2337(1996)22:1<1::AID-AB1>3.0.CO;2-T
- Sheeran, P. (2002). Intention–behavior relations: A conceptual and empirical review. *European Review of Social Psychology, 12*(1), 1–36. https://doi.org/10.1080/14792772143000003
- Sommer, R. (1959). Studies in personal space. *Sociometry, 22*(3), 247–260. https://doi.org/10.2307/2785668
- Spearman, C. (1910). Correlation calculated from faulty data. *British Journal of Psychology, 3*(3), 271–295. https://doi.org/10.1111/j.2044-8295.1910.tb00206.x
- Toubia, O., Gui, G. Z., Peng, T., Merlau, D. J., Li, A., & Chen, H. (2025). Twin-2K-500: A data set for building digital twins of over 2,000 people based on their answers to over 500 questions. *Marketing Science, 44*(6), 1446–1455. https://doi.org/10.1287/mksc.2025.0262
- Vanberg, C. (2008). Why do people keep their promises? An experimental test of two explanations. *Econometrica, 76*(6), 1467–1480. https://doi.org/10.3982/ECTA7673
- Wang, Hunt, Tang, & Joseph (2026). When can LLM digital twins reduce human measurement? From behavioral fidelity to statistical substitutability. arXiv:2609.07987.
- Wilson, R. C., Geana, A., White, J. M., Ludvig, E. A., & Cohen, J. D. (2014). Humans use directed and random exploration to solve the explore–exploit dilemma. *Journal of Experimental Psychology: General, 143*(6), 2074–2081.
- Youyou, W., Kosinski, M., & Stillwell, D. (2015). Computer-based personality judgments are more accurate than those made by humans. *PNAS, 112*(4), 1036–1040. https://doi.org/10.1073/pnas.1418680112
