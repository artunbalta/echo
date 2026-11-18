---
title: "One look beats the persona: what can be known about a person's next choice, and how fast"
---

**Artun Balta**

Imperial College London, London, UK

Correspondence: artun.balta@outlook.com

# Abstract

AI agents that act for people, and language-model 'digital twins' that stand in for them, must predict what a
particular person will do. Twins are judged against people's agreement with themselves.
Splitting a single choice into what the crowd does, what a description of the person predicts, the person's own
stable tendency and chance, we derive how well any source of information can predict a person's next choice,
and test this in four public datasets. On the field's benchmark ({{f:t1.people:,d}} people), predicting the
population median beats all {{f:t1.llm.specs:d}} released twins. One earlier answer to the same question tells
people apart much better than a 500-question persona (r = {{f:t1.again.r:.2f}} versus {{f:t1.persona.r:.2f}})
and, read against the crowd, beats people's agreement with themselves. Across {{f:t3.deeds.n:d}} behavioural
measures, questionnaires know almost nothing about behaviour. In the Moral Machine ({{f:t4.people:mln}} browsers),
how fast a person becomes predictable is largely forecast from pairs of visits.

<!-- pagebreak -->
<!-- main -->

AI agents are starting to act on people's behalf: to reply to messages, choose products, book time and
negotiate. To act for a person, an agent has to predict what that person would do, and the obvious place to
learn this is the person's own behaviour. A related family of systems already tries to predict particular
people. Language models are used to simulate survey respondents (Argyle et al., 2023) and, increasingly,
specific individuals: a model is given a description of a person, such as their demographics and their answers
to hundreds of questions about themselves, and is asked to answer new questions as that person would. Such
'digital twins', built from two-hour interviews with 1,052 people, reproduced those people's survey answers 85%
as well as the people reproduced their own answers two weeks later (Park et al., 2024). The largest public
benchmark, Twin-2K-500, released {{f:t1.people:,d}} people's answers to some 500 questions together with twins
built from them; the twins matched held-out answers 71.7% of the time, '87.7% of the human test–retest
accuracy' (Toubia et al., 2025). Twins are now offered commercially as substitutes for survey panels.

These results rest on one yardstick: a twin's accuracy divided by test–retest accuracy, the rate at which
people give the same answer when they are asked again. The yardstick treats people's agreement with
themselves as the ceiling of prediction, and it hides two things. First, a prediction can be accurate
without knowing anyone. Most people answer most questions in similar ways, so predicting the population's
median answer for everyone, which we call the crowd's answer, is already accurate while knowing nothing about
any individual. The baseline that matters is therefore the crowd, not random guessing. Second, people's
agreement with themselves is not a ceiling. A person's answer on a given day reflects both who they are and
chance: their mood, their attention, how the question struck them. Using one such answer to predict another
counts the chance twice, and an observer who knew the person perfectly, but not their mood on the day, would
do better.

Recent studies show that twins carry little information about individuals. Across 19 studies and 164 new
outcomes, twins built from the Twin-2K-500 panel were only modestly more accurate than a language model given
no information about the person, and correlated with their humans at an average r = 0.20 (Peng et al., 2026).
Twins reproduce average effects while saying little about which individuals differ from the average (Wang et
al., 2026). These studies measure how far twins fall short. They do not say what a fair baseline is, how much
could be known about a person at all, or which information would carry it. That is the question an agent
built to act for a person depends on: what it needs to see, and how much of the person it knows once it has
seen it. There are three obvious sources: what people say about themselves, what they do in other
situations, and what they did before in the same situation.

Psychology has studied this question for decades, with people rather than machines as the predictors. Single
acts are only weakly consistent across situations (Mischel, 1968), but averages of many acts are highly
stable (Epstein, 1979; Fleeson, 2001), and people show stable 'if–then' patterns in particular kinds of
situation (Mischel & Shoda, 1995). Past behaviour in a situation predicts future behaviour there (Ouellette
& Wood, 1998), and predicts it better than stated intentions do (Sheeran, 2002). Behavioural tasks agree only
weakly with self-reports of the same trait (Dang et al., 2020) and are often less reliable than those
self-reports (Hedge et al., 2018; Frey et al., 2017). And given enough of a person's digital traces,
computers judge their personality better than their friends do (Youyou et al., 2015).

Here we bring these lines of work together. We split a single choice into four parts: what people in general
do; what can be predicted from a description of the person, their 'persona'; the person's own stable way of
responding to this particular kind of situation, which the persona does not capture; and chance (Fig. 1).
From this split follow simple predictions for how well each source of information can do, a ceiling on what
anyone can know, and a rule for how quickly knowledge of a person grows with each new observation. We test
them in four public datasets that span hypothetical and incentivized choices, {{f:t3.deeds.n:d}} behavioural
measures and two million browsers. Three findings stand out. Every released twin on the field's benchmark is
less accurate than the crowd's answer. A single earlier answer to the same question tells people apart about
three times better than everything in a 500-question persona, and when it is read against the crowd it beats
people's agreement with themselves. And in the Moral Machine, how quickly a person becomes predictable with
each new visit is forecast from pairs of visits by other people: among everyone seen at least four times,
every forecast point falls inside its measured interval, although the forecast fits less well among the few
browsers seen more than twenty times. For an agent meant to act for a person, the lesson is direct: it
should learn from the person's own behaviour in the situation at hand, and how many observations it needs can
be computed in advance.

# Results

## What can be known about a single choice

Consider a person deciding whether to accept a risky bet. Part of what they do is what people in general do:
most people decline. Part reflects the kind of person they are, in ways that also show up in how they describe
themselves and in what they choose elsewhere. Part reflects their own way with bets of this kind, which no
description captures: some people who call themselves cautious accept bets readily, and the reverse. And part
is chance (Fig. 1a). Only the first three can be known in advance.

Two numbers describe how a choice divides. Its stability, written $\rho$, is the share of the differences
between people that persists from one occasion to the next; it is simply the choice's test–retest
correlation. The persona's share is the part of those differences that a description of the person captures.
The rest, a share $1 - \rho$, belongs to the moment, and nobody can know it in advance.

We score any predictor by its skill: the fraction of the crowd's prediction error that it removes. The crowd's
answer has skill 0, a perfect prediction has skill 1, and a predictor that does worse than the crowd has
negative skill. Three predictions follow (Table 1 and Fig. 1b; the derivations are in Methods).

First, the persona has a limit. No model that sees only the persona, however sophisticated, can exceed the
persona's share. The empirical question is how large that share is, and there is reason to expect it to be
small for single choices: personality traits typically correlate with single acts at around 0.3 (Mischel,
1968), which would put the persona's share near 0.1, whereas the stability of single choices is commonly
0.4–0.8. If so, most of what can be known about a choice is not in the persona at all.

Second, copying a person's earlier answer can be worse than knowing nothing about them. Taken at face value,
an earlier answer has skill $2\rho - 1$, which is negative whenever the choice is less than half stable.
Below that point, predicting the crowd's answer beats predicting the person's own.

Third, people's agreement with themselves is not the ceiling. A better use of the earlier answer is to start
from the crowd's answer and move towards the person's, by as much as the choice's stability warrants. We call
this estimate an echo of the person. After one observation the echo's skill is at least $\rho^2$, which is
never below that of copying, and with each further observation it approaches $\rho$, the skill of an observer
who knows the person perfectly but not the moment. For a choice of stability 0.6, one observation captures
60% of what can be known, three capture 82% and about six capture 90%; for a choice of stability 0.2, reaching
90% takes about 36.

None of this arithmetic is new on its own. In classical test theory, $\rho$ is the square of the index of
reliability, which bounds how well a measure can correlate with anything (Lord & Novick, 1968), and Spearman
(1904) first corrected correlations for this kind of noise. In weather forecasting, predicting that tomorrow
will be like today is called persistence; its skill is $2\rho - 1$, and the best blend with the long-term
average scores $\rho^2$ (Murphy, 1992). Sensory neuroscience meets the same problem when it scores models of
neural responses: the agreement between two recordings of the same neuron understates what a model could
explain, so models are judged against a corrected 'noise ceiling' (Hsu et al., 2004; Schoppe et al., 2016).
The growth with observations is Kelley's (1927) estimate of a true score combined with the Spearman–Brown
formula (Spearman, 1910; Brown, 1910). What is new is applying this arithmetic to knowing an individual:
adding the persona, extending it to answers on a discrete scale, and testing it against the systems now built
to stand in for people. The field of digital twins, it turns out, has been comparing itself with persistence
while calling it a ceiling.

For answers on a discrete scale the same logic holds, with a twist that makes the ceiling intuitive. A person
who says 'yes' 70% of the time agrees with their own earlier answer only 58% of the time (0.7² + 0.3²), but
an observer who knew their 70% tendency would always guess 'yes' and be right 70% of the time. We fit a simple
model to each question's answer shares and its observed test–retest accuracy (Methods) and use it to compute,
on the field's own accuracy scale, the crowd's accuracy, the knowable ceiling and the best possible echo after
any number of observations. How far a predictor gets from the crowd towards the ceiling is the share of what
can be known about a person that it knows.

## Every digital twin is less accurate than the crowd

Twin-2K-500 surveyed {{f:t1.people:,d}} US adults four times (Toubia et al., 2025). The first three waves
built each person's persona: demographics, about 280 self-description items on personality, values, needs and
spending style, cognitive tests, and hypothetical economic games and price lists. The same waves also
contained {{f:t1.tasks:d}} classic decision tasks outside the persona, such as framing problems, probability
judgements, purchase decisions and policy views, and the fourth wave repeated these two weeks later
({{f:t1.columns:d}} scored answers per person). The release includes the fourth-wave answers of
{{f:t1.llm.specs:d}} twin specifications: GPT-4.1, GPT-4.1-mini, Gemini 2.5 Flash and a fine-tuned
GPT-4.1-mini, given the persona as text, as structured data or as a summary, plus one given only
demographics. None saw the tasks' earlier answers. We predict the fourth wave from the first three, fit every
statistical predictor on other people (tenfold cross-validation), and reproduce the authors' accuracy measure
to the digit (Methods).

Predicting the population median for everyone, the crowd's answer, scores {{f:t1.base.acc:.3f}}: by the
field's yardstick, {{f:t1.base.norm:%}} of people's agreement with themselves. The authors' headline twin
scores {{f:t1.llm_headline.acc:.3f}} on the same fourth-wave answers ({{f:t1.llm_headline.norm:%}}; Fig. 2);
the 71.7% the authors report, which we reproduce as {{f:t1.pub.llm_headline.acc:.4f}}, scores the twin in the
other direction, against the earlier waves (Methods). All {{f:t1.llm.specs:d}} twins are less accurate than
the crowd, by {{f:t1.llm.delta_best:+.3f}} for the best ({{f:t1.llm.best.name:s}}; 95% confidence interval
(CI) {{f:t1.llm.best.lo:+.3f}} to {{f:t1.llm.best.hi:+.3f}}) to {{f:t1.llm.delta_worst:+.3f}} for the worst.
The planned test, which scores a twin's missing answers as the crowd's, gives {{f:t1.H1.delta:+.3f}} (95% CI
{{f:t1.H1.lo:+.3f}} to {{f:t1.H1.hi:+.3f}}). A statistical model of the persona adds nothing to accuracy
either: a gradient-boosted model aimed at the accuracy measure's own optimum scores
{{f:t1.persona_hgb.acc:.4f}}, the same as the crowd's {{f:t1.base.acc:.4f}} to the fourth decimal. The twins
fall below even that.

This is not an artefact of the accuracy measure. The measure scores the absolute distance between guess and
answer, under which the best constant guess is the median, so a predictor that departs from the median for a
person has to earn the departure. The twins' departures are not earned, as their low individual-level
correlations show.

## One earlier answer tells people apart better than a 500-question persona

Accuracy cannot reveal whether a predictor tells individuals apart: a predictor that gives everyone the
typical answer can be accurate while treating everyone the same. To measure individual knowledge, we use the
correlation across people between a prediction and the answer, r, which is zero for any predictor that gives
everyone the same answer (Methods). A ridge regression on the persona reaches r = {{f:t1.persona.r:.3f}}
({{f:t1.persona.rs:.3f}} for its continuous score). The headline twin reaches {{f:t1.llm_headline.r:.3f}},
the best twin {{f:t1.llm.r_best:.3f}} and the twins' average {{f:t1.llm_mean.rs:.3f}} (Fig. 3). The
regression beats each twin on {{f:t1.llm.persona_wins_min:d}}–{{f:t1.llm.persona_wins_max:d}} of
{{f:t1.tasks:d}} tasks (sign test against the best twin, Holm-adjusted P = {{f:t1.H2.p:.3f}}).

The person's own earlier answer to the same question reaches r = {{f:t1.again.r:.3f}}, more than three times
as high. Everything in the persona together with the person's earlier answers to the sixteen other tasks
reaches only {{f:t1.persona_others.r:.3f}} ({{f:t1.persona_others.rs:.3f}} as a score), and the single
earlier answer is ahead on {{f:t1.H3.wins:d}} of {{f:t1.H3.of:d}} tasks. Adding more persona information did
not close this gap in the models and persona subsets we evaluated: {{f:t1.ex.self.max_k:d}} self-description
items drawn at random reach r = {{f:t1.ex.self.max_r:.3f}}, and {{f:t1.ex.others.max_k:d}} answers to other
tasks reach {{f:t1.ex.others.max_r:.3f}} (Supplementary Fig. 1). Behaviour elsewhere is no better than words:
self-descriptions and demographics reach r = {{f:t1.words.r:.3f}}, and economic choices and cognitive tests
{{f:t1.deeds.r:.3f}} (exploratory). What matters is not whether information comes from words or from deeds,
but whether it comes from the same situation.

## People's agreement with themselves is not the ceiling

Copying the earlier answer reproduces people's test–retest accuracy, {{f:t1.again.acc:.4f}}. The planned
echo, which reads the earlier answer against the persona regression, scores {{f:t1.echo.acc:.4f}}
(difference {{f:t1.H4.delta:+.4f}}, 95% CI {{f:t1.H4.lo:+.4f}} to {{f:t1.H4.hi:+.4f}}): it predicts people
better than their own earlier answer does. A simpler, exploratory echo needs no persona; it learns from other
people how first answers translate into second answers, and scores {{f:t1.echo_transition.acc:.4f}}. That
matches the model's best possible one-observation echo, {{f:t1.model.looks1:.4f}} (95% interval
{{f:t1.model.looks1.lo:.3f}}–{{f:t1.model.looks1.hi:.3f}}), well within its uncertainty. Laid on the average
of the released twins (accuracy {{f:t1.llm_mean.acc:.3f}}) instead of the persona regression, the echo
scores {{f:t1.echo_llm.acc:.4f}}, so the approach upgrades any twin.

How large is the gap between people's agreement with themselves and what can be known? The model puts the
knowable ceiling at {{f:t1.model.ceiling:.3f}} (95% interval
{{f:t1.model.ceiling.lo:.3f}}–{{f:t1.model.ceiling.hi:.3f}}, from {{f:t1.boot.draws:d}} bootstrap samples of
people), well above test–retest accuracy, and the best echo at {{f:t1.model.looks3:.3f}} after three
observations and {{f:t1.model.looks8:.3f}} after eight. Measured as a share of what can be known (Fig. 4),
the person's own earlier answer knows {{f:t1.know.again:%}}, the planned echo {{f:t1.know.echo:%}} and the
exploratory echo {{f:t1.know.echo_transition:%}} (intervals in Fig. 4); three observations would know
{{f:t1.know.looks3:%}} and eight {{f:t1.know.looks8:%}}. The headline twin scores
{{f:t1.know.llm_headline:%}}: it knows less than the crowd.

The second prediction holds task by task. Copying beats the crowd on the tasks that are more than half stable
and not on the others, in {{f:t1.half.agree:d}} of {{f:t1.half.of:d}} tasks; the two exceptions sit at a
stability of about 0.49, within a few thousandths of the threshold (exploratory). On the classic framing
problem, the crowd ({{f:t1.framing.base:.3f}}) is more accurate than people's own earlier answers
({{f:t1.framing.retest:.3f}}). On pricing, the most stable task (stability {{f:t1.pricing.rho:.2f}}), the
crowd knows little ({{f:t1.pricing.base:.3f}}) and the person nearly everything (ceiling
{{f:t1.pricing.ceiling:.3f}}; Supplementary Table 1). These results hold without the anchoring tasks, on
within-subject tasks only and with a boosted model in place of ridge. In the authors' own direction,
predicting the first waves from the fourth, the crowd still beats every twin and the exploratory echo still
beats test–retest accuracy, but the planned persona echo does not (difference {{f:t1.pub.H4.delta:+.4f}};
Supplementary Notes 1 and 2).

## Questionnaires know almost nothing about behaviour

Twin-2K-500's choices were hypothetical, and most of its persona was words. Two further datasets ask what
self-reports and other behaviour know about real behaviour. In the Basel–Berlin Risk Study, 1,507 people
performed seven behavioural risk tasks, six of them with real money at stake, and completed questionnaires on
risk taking, impulsivity and sensation seeking (Frey et al., 2017); {{f:t2.n_min:d}}–{{f:t2.n_max:d}} of them
returned about six months later. The Self-Regulation Ontology gave 522 people 37 behavioural tasks and 22
questionnaires, and retested 150 of them on everything about four months later (Eisenberg et al., 2019;
Enkavi et al., 2019). Before computing any relationship between measures, we classed {{f:t3.deeds.n:d}} of its
measures as records of behaviour and {{f:t3.words.n:d}} as self-reports. In both studies we predict each
person's result at the retest from the first session, using their questionnaires, their other tasks, their own
earlier result (copying) or the echo. The questionnaire and other-task models are trained on people who were
not retested, so they never see the people they predict (Methods).

The questionnaires know almost nothing about behaviour. Their mean skill is {{f:t2.mean.words:+.3f}} on the
risk tasks and {{f:t3.deeds.mean.words:+.3f}} across the {{f:t3.deeds.n:d}} behavioural measures, against
{{f:t2.mean.echo:+.3f}} and {{f:t3.deeds.mean.echo:+.3f}} for the echo, although the questionnaires are
themselves highly stable (test–retest r = {{f:t2.words_retest.min:.2f}}–{{f:t2.words_retest.max:.2f}} in the
risk study). They reliably measure what people say, not what they do. Other tasks know a little more
({{f:t2.mean.elsewhere:+.3f}} and {{f:t3.deeds.mean.elsewhere:+.3f}}). The picture reverses when the
self-reports are the target: other questionnaires score {{f:t3.words.mean.words:+.3f}} and behaviour
{{f:t3.words.mean.elsewhere:+.3f}}, against {{f:t3.words.mean.copy:+.3f}} for copying and
{{f:t3.words.mean.echo:+.3f}} for the echo. Words know words and deeds know deeds, but neither knows the other:
the familiar gap between self-reports and behaviour (Dang et al., 2020), seen here as a matrix of predictors.

Most behaviour is also less than half stable: {{f:t2.low.n:d}} of the {{f:t2.tasks:d}} risk tasks and
{{f:t3.deeds.low:d}} of the {{f:t3.deeds.n:d}} behavioural measures (median stability
{{f:t3.deeds.median_rho:.2f}}). At such stabilities the theory says that copying a person's earlier result is
worse than knowing nothing about them, and it is: on all {{f:t2.low.n:d}} of those risk tasks (on decisions
between described lotteries, stability {{f:t2.description.rho:.2f}}, copying scores
{{f:t2.description.copy:+.2f}}) and on {{f:t3.deeds.low_negative:d}} of the {{f:t3.deeds.low:d}} measures.
Read against the crowd, the same observation turns this loss into a gain: the echo beats copying on all
{{f:t2.echo_beats_copy:d}} risk tasks and on {{f:t3.deeds.echo_beats:d}} of the {{f:t3.deeds.n:d}} measures,
by {{f:t3.deeds.diff:+.2f}} on average (95% CI {{f:t3.deeds.diff_lo:+.2f}} to {{f:t3.deeds.diff_hi:+.2f}};
Fig. 5). Because stability here is measured on the very people being predicted, copying follows its
theoretical line almost by construction (Methods). These two studies therefore show how large the effects are
at the stabilities behaviour really has; the out-of-sample test of the theory comes next, in the Moral
Machine, where stability is estimated on other people.

## How fast a person becomes knowable

The studies so far observed each person at most twice, so the theory's rule for how knowledge grows with
further observations remained untested. The Moral Machine observed millions of people repeatedly (Awad et
al., 2018). Visitors to its website decide, in a series of dilemmas, whom a self-driving car with failed
brakes should spare. Each session presents 13 dilemmas, in which six contrasts (more lives against fewer, men
against women, fit against large, young against old, high status against low, and humans against pets) each
appear twice. The released data hold {{f:t4.dilemmas:,d}} decisions from {{f:t4.people:,d}} browsers in
{{f:t4.sessions:,d}} sessions. We treat a browser as a person, which shared computers blur (see below). One
visit's choices on a contrast form one observation; the crowd's answer is the average choice in each dilemma's
exact situation; and the stability is estimated from pairs of visits by other people. From that stability
alone the theory forecasts the whole learning curve: how much one, two, three or more visits will know about a
new visit (Methods).

Single visits turn out to be mostly chance. Among people with two or more visits, the stability is
{{f:t4.m2.fitness.rho:.2f}} to {{f:t4.m2.age.rho:.2f}} for the five contrasts about the characters' traits and
{{f:t4.m2.species.rho:.2f}} for humans against pets (Table 2). Copying a person's other visit is therefore far
worse than the crowd, and by the predicted amount: $2\rho - 1$ matches the measured skill closely in all six
contrasts, and the echo after one visit matches $\rho^2$ to within a few ten-thousandths (Table 2). Unlike in
the two retest studies, these are genuine forecasts, because the stability comes from other people.

A single visit also knows more than everything the site's survey asked. {{f:t4.survey:,d}} visitors reported
their age, gender, education, income, political and religious views, and country. Among those with two
visits, a regression on all of these knows less than one visit in {{f:t4.m3.beats:d}} of 6 contrasts (mean gap
{{f:t4.m3.gap:.3f}}, 95% CI {{f:t4.m3.gap.lo:.3f}} to {{f:t4.m3.gap.hi:.3f}}). Even where the survey knows
most, humans against pets, it reaches {{f:t4.m3.species.persona:.3f}} against one visit's
{{f:t4.m3.species.echo1:.3f}}. Knowing a person's country, the variable this dataset is best known for, adds
between an eighth and three-fifths of what one visit adds (Supplementary Table 2).

Does the forecast hold? In the planned test, across the {{f:t4.m1.points:d}} combinations of contrast and
number of visits, forecast and measured skill correlate at r = {{f:t4.m1.corr:.3f}}, with a mean gap of
{{f:t4.m1.mad:.4f}}, which meets both planned criteria (above 0.95 and below 0.01). Point by point, however,
only {{f:t4.m1.inside:d}} of the {{f:t4.m1.points:d}} forecasts fall inside their measured 95% intervals. The
planned panel, browsers with more than twenty visits, turned out to contain few self-consistent people: for
five contrasts their stability is close to zero ({{f:t4.m1.gender.rho:.3f}}–{{f:t4.m1.util.rho:.3f}}), so
their curves stay near zero, the correlation criterion is easy to meet and small biases are enough to miss the
narrow intervals (Supplementary Note 3). For humans against pets, where people differ most,
{{f:t4.m1.species.inside:d}} of {{f:t4.m1.species.k:d}} forecasts in this panel fall inside their intervals. We
therefore also measured the curve where people can be measured well, in analyses added after the plan. Among
everyone with four or more visits ({{f:t4.x3.people_min:,d}}–{{f:t4.x3.people_max:,d}} browsers per
contrast), all {{f:t4.x3.points:d}} forecast points fall inside their measured intervals
(r = {{f:t4.x3.corr:.5f}}); among everyone with seven or more, {{f:t4.x6.inside:d}} of {{f:t4.x6.points:d}} do
(Fig. 6), and among everyone with eleven or more, {{f:t4.x10.inside:d}} of {{f:t4.x10.points:d}}
(Supplementary Table 4). For humans against pets, one, two and three visits know
{{f:t4.x3.species.obs1:.3f}}, {{f:t4.x3.species.obs2:.3f}} and {{f:t4.x3.species.obs3:.3f}}; the forecast
from pairs of visits said {{f:t4.x3.species.pred1:.3f}}, {{f:t4.x3.species.pred2:.3f}} and
{{f:t4.x3.species.pred3:.3f}}. The forecast is accurate wherever stability is estimated on many people, and
it degrades in panels of heavy users.

Three patterns show where the simple picture needs care. First, two dilemmas within the same visit agree more
than two dilemmas from different visits (Supplementary Table 2). Part of what the theory treats as chance is
the visit itself, so observations spread across visits are worth more than the same number packed into one.
Second, not every browser is one person. The site asked for age, gender and education after each session,
and among the {{f:t4.p.two_surveyed:,d}} browsers that answered at least twice, {{f:t4.p.changed:%}} reported a
different person at some point (exploratory). Among the {{f:t4.p.same.browsers:,d}} browsers whose reported
person never changed, stability is higher in every contrast. For humans against pets it reaches
{{f:t4.p.same.species.rho:.2f}}, above one half, and copying the other visit now beats the crowd
({{f:t4.p.same.species.copy:+.3f}}), as $2\rho - 1$ says it should ({{f:t4.p.same.species.theory:+.3f}}): the
sign of copying's skill flips exactly where the theory says it will. Third, shared machines are not the only
possible reason why heavy users fit less well. People who play many times may click with little attention,
which would also push their stability towards zero, or change their strategy as they play, which would break
the theory's assumption that one visit is like another. The data cannot separate these explanations: of the
browsers that answered the survey at least twice, only a few dozen played more than twenty times
(Supplementary Note 3).

Finally, the same contrast in another visit knows more than ten times what the five other contrasts in that
visit know for humans against pets ({{f:t4.e.species.again:.3f}} against {{f:t4.e.species.elsewhere:.3f}}),
but not for the contrasts in which people barely differ (exploratory; Supplementary Table 3). Watching a person
again in the situation of interest matters in proportion to how much people differ in it.

# Discussion

Four studies, millions of observations and one simple decomposition give a consistent answer to the question of
what can be known about a person's next choice. The crowd's answer captures what people have in common. In
every model and twin we evaluated, the persona added only a few per cent. The person's own earlier behaviour
in the same situation carries most of the rest, and the theory specifies how much each additional observation
adds.

For evaluating digital twins, the implications are immediate. On the field's own benchmark, a prediction that
knows nobody scores {{f:t1.base.norm:%}} of people's agreement with themselves and beats every released twin.
Normalizing by test–retest accuracy compares a twin with a noisy copy of the person rather than with what can
be known: the knowable ceiling, estimated from the same data, is {{f:t1.model.ceiling:.3f}}
({{f:t1.model.ceiling.lo:.3f}}–{{f:t1.model.ceiling.hi:.3f}}), against test–retest accuracy of
{{f:t1.again.acc:.3f}}. We recommend that twins be reported against the crowd, with the individual-level
correlation beside accuracy, and as a share of what can be known.

For building twins, the bottleneck is information, not modelling. In every model we fitted, and in all
thirteen released twins, a 500-question persona carried only a few per cent of what is knowable about a
person's next choice in a given situation. These are lower bounds on what the persona contains, but the gap
to a single earlier observation is wide: closing it would require extracting far more from the persona than
any model, linguistic or statistical, has so far. One earlier observation of the person in the same situation
carries a share $\rho$ of what is knowable: about half on Twin-2K-500's tasks, where three observations would
carry about four-fifths. How knowable a person is also depends on the situation: stability is
{{f:t4.m2.fitness.rho:.2f}}–{{f:t4.m2.age.rho:.2f}} for moral judgements about characters' traits but
{{f:t4.m2.species.rho:.2f}} for humans against pets. A system that promises to know someone must therefore be
built on situations in which people genuinely differ, and must measure stability where it is applied. The
echo also combines with any twin: laid on the average of the released language-model twins, it lifts their
accuracy from {{f:t1.llm_mean.acc:.3f}} to {{f:t1.echo_llm.acc:.3f}}.

For psychology, the ingredients are familiar: aggregation over occasions, if–then signatures and latent
state–trait theory (Steyer et al., 1999). Measured at scale, with every predictor scored on the same answers,
they give two conclusions that the field's yardstick obscured: people's agreement with themselves is not the
limit of what can be known about them, and the rate at which a person becomes knowable is predictable. The
persona's poor showing is the 'personality coefficient' (Mischel, 1968), seen from the machine's side.

The application that motivated this work is a personalized agent: an AI that learns a person from their own
behaviour, predicts their choices and, in time, makes some of them on their behalf. The results suggest design
rules for such an agent. It should learn from what the person does in the situation at hand rather than from a
description of them. It should start from the crowd and move towards the person by as much as the situation's
stability warrants, never by simply copying. And it should act for the person only where it has earned the
right: in situations stable enough to be known, after the number of observations the theory specifies, and
with its predictions checked against what the person then does. Whether an agent can be trusted this way, one
situation at a time, is the next empirical question. Answering it needs settings in which the same people meet
the same kinds of situation again and again, so that learning curves can be tested prospectively and compared
with the predictions of people who know the participants. Because choices within one visit share its state,
such designs should spread observations across visits rather than pack them into one. One such environment, a
multiplayer world in which participants meet classic decision paradigms as everyday encounters and predict one
another's choices, is being developed by the author (see Competing interests).

The evidence has limits. All four datasets are secondary, and none was collected for this question.
Twin-2K-500's choices are hypothetical, the Basel–Berlin retest sample is small, and the Moral Machine's
participants are browsers, some of them shared. In the two retest studies, stability is measured on the people
being predicted, so those studies illustrate the theory rather than test it. The knowable ceiling for discrete
answers rests on a model, although that model matched the observed one-observation echo well within its
uncertainty. Better models or prompting may extract more from the persona than ours did, since our estimates
of its share are lower bounds; the limit applies to the persona information itself, not to any particular
model of it. In the Moral Machine, the forecast learning curve misses most points among the heaviest users
({{f:t4.m1.inside:d}} of {{f:t4.m1.points:d}} inside), where browsers may mix people, attention may lapse or
strategies may change. Finally, our analysis plans were written before each analysis but not deposited in an
independent registry, and several analyses were added after them; all of these are labelled, and every
deviation is reported (Methods and Supplementary Note 1).

# Methods

## Data

All four datasets are public and were used under their licences. Twin-2K-500 (Toubia et al., 2025;
HuggingFace `LLM-Digital-Twin/Twin-2K-500`, revision of 28 March 2026; CC BY 4.0) holds
{{f:t1.people:,d}} US adults surveyed in four waves: in waves 1–3 the persona (demographics, 14 columns;
self-descriptions, 338; cognitive tests, 68; economic choices, 194; and free text) and the {{f:t1.tasks:d}}
heuristics-and-biases, pricing and false-consensus tasks, which wave 4 repeated two weeks later
({{f:t1.columns:d}} scored columns), together with the authors' language-model twins' predictions of wave 4.
The Basel–Berlin Risk Study (Frey et al., 2017; OSF `rce7g`; CC BY 4.0) holds 1,507 participants, seven
behavioural risk tasks (six incentivized) and self-report scales; about six months later, participants were
retested in Berlin and Basel ({{f:t2.n_min:d}}–{{f:t2.n_max:d}} per task), matched across sessions by
`partid // 100`. The Self-Regulation Ontology (Eisenberg et al., 2019; Enkavi et al., 2019; GitHub
`IanEisenberg/Self_Regulation_Ontology`, release of 16 February 2019; CC BY 4.0) holds 522 online adults and
204 'meaningful variables' from 37 tasks and 22 surveys, with 150 participants retested about 111 days later.
The Moral Machine (Awad et al., 2018; OSF `3hvt2`; CC BY 4.0) holds every shared response
(`SharedResponses.csv`) and the responses joined to the optional survey (`SharedResponsesSurvey.csv`).

## Ethics

This study analysed only publicly available, de-identified data released by their original authors under
open licences. No new data were collected and no participant was contacted. Ethics approval and consent for
the original data collection are described in the original publications.

## Analysis plans

For each study we wrote an analysis plan before running its analysis: the hypotheses, predictors, tests and
decision criteria, and a list of what had been seen beforehand. The plans were committed to the project's
version-control repository (https://github.com/artunbalta/echo) before the corresponding analyses:
Twin-2K-500 at 23:43 UTC on 5 November 2026 (commit `63757d0`, `research/deeds/PREREG.md`), the Basel–Berlin
Risk Study at 00:10 UTC on 6 November (`dfc8349`, `PREREG-BBRS.md`), the Self-Regulation Ontology at 00:39
UTC (`2c23f3b`, `PREREG-SRO.md`) and the Moral Machine at 01:27 UTC (`3748247`, `PREREG-MM.md`), before its
response files were extracted. The plans were not deposited in an independent registry, and they were first
pushed to the public repository on 8 November 2026, after the analyses, so their timing rests on the version
history alone; we therefore describe the studies as following analysis plans rather than as preregistered
(the files keep the name PREREG only for historical reasons).
Each plan discloses what had been seen before it was written: for Twin-2K-500, the authors' evaluation
sheets, which already showed the twins' low per-task correlations; for the Basel–Berlin Risk Study and the
Self-Regulation Ontology, retest correlations of some tasks computed during a preliminary review of the data.
Every deviation from the plans, and every analysis added after them, is reported in Supplementary Note 1 and
labelled exploratory where it appears.

## Theory

The decomposition assumes that $A_i$, $U_i$ and $e_{it}$ are uncorrelated, that $A_i$ and $U_i$ are stable
across the occasions compared, that occasions are exchangeable, and that skill is measured by squared error.
$A_i = E[y_{it} \mid \text{persona}]$ is the best possible prediction from the persona, so
$\pi = \mathrm{var}(A_i)/\mathrm{var}(y)$ bounds the skill of every persona-only model by construction; the
regressions and twins estimate $\pi$ from below. With these definitions, a model that knows $A_i$ has skill
$\pi$.
Copying an earlier answer has mean squared error $\mathrm{var}(y_{it} - y_{is}) = 2(1 - \rho)$, hence skill
$2\rho - 1$. Given the persona and $n$ earlier answers, the best linear predictor adds to $A_i$ a share
$\kappa_n = n(\rho - \pi)/\{n(\rho - \pi) + 1 - \rho\}$ of the mean residual of the $n$ observations, with
skill $\pi + n(\rho - \pi)^2/\{n(\rho - \pi) + 1 - \rho\}$; with $\pi = 0$ this is
$n\rho^2/(n\rho + 1 - \rho)$, and as $n$ grows the skill approaches $\rho$, the skill of knowing
$A_i + U_i$. After one observation with a persona, the echo's squared correlation with the answer is
$\pi + (\rho - \pi)^2/(1 - \pi)$. Solving $q = n\rho/(n\rho + 1 - \rho)$ for $n$ gives the number of
observations needed for a share $q$ of what can be known, $n = q/(1 - q) \cdot (1 - \rho)/\rho$. The closed
forms are checked against Monte Carlo simulations of the model in the repository's tests.

For discrete answers, each column has an ordered latent model: the person's stable level is
$T \sim N(0, \rho)$, each occasion adds independent noise $e \sim N(0, 1 - \rho)$, and the answer is where
$T + e$ falls among thresholds set by the column's answer shares. $\rho$ is fitted per column so that the
model's retest accuracy, under the authors' metric, equals the observed one. The model then gives the crowd's
accuracy (guessing the median answer), the knowable ceiling (guessing the median of the person's own answer
distribution given $T$, the best guess under absolute error) and the Bayes-optimal echo after $n$ earlier
answers, computed by Gauss–Hermite quadrature with 80 nodes. The model's ordinal ceiling matches a simulation
(0.8565 against 0.8563). Its uncertainty comes from {{f:t1.boot.draws:d}} bootstrap draws of people, each
refitting every column's answer shares and $\rho$ and rescoring the predictors on the same people.

## Predictors and scoring

Every predictor for a person is a function of other people's data and of that person's inputs only, never of
their answer. In Twin-2K-500 the predictors are fitted per target column by tenfold cross-validation over
people. The crowd is the median of other people's answers, the best constant guess under the accuracy measure's
absolute error; in the other datasets, which are scored by squared error, the crowd is the mean. The twins are scored as released; a twin's missing
answers are scored as the crowd's in the planned test and left out in the coverage-matched comparison.
Persona regressions are ridge regressions on standardized features, with the penalty chosen by efficient
leave-one-out on the training people; multiple-choice answers and the five most frequent answers of numeric
text fields are one-hot coded, Likert and price-list rows are numeric, missing values are imputed with the
training mean plus a missing indicator, and free text is excluded. Separate regressions use demographics,
self-descriptions, economic choices, cognitive tests, all four ('persona') and the persona plus the person's
waves 1–3 answers to the other sixteen tasks. Point predictions are rounded to the nearest admissible answer.
Copying uses the person's own earlier answer to the same column. The planned two-layer echo is
$a + b\,m + c\,x$, where $x$ is the earlier answer and $m$ the persona regression, with $(a, b, c)$ fitted on
other people and $m$ nested so that it is out of fold for the people on whom the weights are fitted. The
exploratory transition echo guesses, for a person who first answered $x$, the median second answer of the
other people who first answered $x$ (within deciles for many-level scales). The echo on the twins replaces
$m$ with the average of the twins' predictions. A boosted median model (gradient boosting with absolute loss)
replaces ridge in a planned robustness check.

Accuracy is the authors' metric, $1 - |\text{guess} - \text{answer}|/\text{range}$ with their ranges and task
map; the anchoring answers are converted to deciles of the pooled waves 1–3 answers, each person's score is
the mean over the {{f:t1.tasks:d}} tasks of the task's mean, and the result is averaged over people. It
reproduces the authors' test–retest accuracy (0.8173 against their 0.8172) and their headline twin's (0.7171
against 0.7172) when the twins are scored, as the authors scored them, against the earlier waves, and the other
twelve specifications match their published table. In the forward direction used in the main text, the same
twin scores {{f:t1.llm_headline.acc:.4f}}. The individual-level
correlation r is the Pearson correlation across people, per column, between a predictor's guess and the
answer (zero for a constant guess), averaged within each task and then over tasks; the score version uses
continuous guesses where a predictor has them. The forward direction (truth in wave 4) is primary; the
authors' direction (truth in waves 1–3, with wave 4 as the earlier answer) is reported beside it.

In the Basel–Berlin Risk Study the target is a person's standing on each of the seven task indices of Frey
et al. (2017) at the retest (z-scored within each session). The questionnaires are all self-report scale
scores on risk, impulsivity and sensation seeking (the SOEP general item and its six domains, the DOSPERT
subscales, GABS, PRI, PRIw, the BIS-11 and SSS-V subscales and totals, AUDIT, FTND and DAST). The
questionnaire, other-task and persona ridges are trained on the main-sample participants who were not
retested, predicting their first-session task scores, so they never see a retest participant. Copying is the
person's own first-session standing, and the echo is $a + b \cdot \text{persona} + c \cdot \text{copy}$, with
weights fitted on the other retest participants (leave one out). In the Self-Regulation Ontology the same
predictors are used, with the self-report and other-task ridges trained on the 372 participants who were not
retested, every variable of the target's own task excluded from the other tasks, and an echo without a
persona, $a + c \cdot \text{copy}$. Skill in both is $1 - \mathrm{MSE}/\mathrm{var}(\text{target})$ over the
retest participants, and $\rho$ is each measure's test–retest correlation. Because $\rho$ is computed on the
same retest participants whose results are predicted, copying's skill equals $2\rho - 1$ up to the difference
between the samples used for z-scoring, and the echo's is close to $\rho^2$; these two studies therefore show
the predictions at observed stabilities rather than test them. The questionnaire and other-task predictors are
fitted on people who were not retested and are out of sample.

## The Moral Machine

For each dilemma of dimension $d$, filtered as by the original authors (rows whose `ScenarioType` and
`ScenarioTypeStrict` both equal $d$), the choice $y$ is `Saved` on the row whose `AttributeLevel` is the
dilemma's default side (more characters, males, fit, young, high status, humans). A person is the user part
of `ExtendedSessionID`, because the `UserID` column was stored as a rounded floating-point number, and a visit
is a session. An observation of a person on dimension $d$ is the mean of $y$ over one visit's two dilemmas of
type $d$; visits without exactly two such dilemmas are not used. Sessions carry no timestamp, so a person's
observations are exchangeable, and which one is predicted is chosen at random.

All predictors are fitted on other people, in ten folds over people by a hash of the person. The crowd is the
mean of $y$ in each dilemma's situation (dimension, intervention, pedestrians or passengers, barrier,
crossing signal, number of characters and their difference) among the training people, averaged over the
visit's two dilemmas; cells with fewer than 100 training dilemmas fall back to coarser cells. $\hat\rho$ is
fitted per dimension and training split as the correlation of the residuals, around the crowd, of one random
pair of observations per training person. The echo after $n$ observations is the crowd plus
$\kappa_n = n\hat\rho/(n\hat\rho + 1 - \hat\rho)$ times the mean residual of $n$ other observations; copying
uses $\kappa = 1$. Skill is $1 - \mathrm{MSE}/\mathrm{MSE}(\text{crowd})$ on held-out observations. The
planned panel for a dimension is the people with at least $K + 1$ observations, where $K$ is the largest
$n \le 20$ that at least 2,000 people reach; each panel person is predicted in 20 random draws of target and
observations, with nested observation sets, and the same people serve every $n$. Copying and one observation
use everyone with at least two observations. The survey predictor is a ridge regression, added to the crowd,
on age, gender, education, income, the political and religious sliders and country (countries with fewer
than 500 survey takers pooled), with the penalty chosen by exact leave-one-out. The country crowd adds each
country's mean residual shrunk by $n_c/(n_c + 100)$. Survey values outside the data's documented ranges are
treated as missing.

## Statistical inference

Intervals are bootstrap percentile intervals over people (2,000 draws in Twin-2K-500 and the Basel–Berlin
Risk Study, 1,000 in the Self-Regulation Ontology and 500 in the Moral Machine). Comparisons over tasks use
sign tests. The four primary Twin-2K-500 hypotheses were tested one-sided at α = 0.05 with Holm's (1979)
correction. Directional tests are one-sided where the plan stated a direction; all other intervals are
two-sided. No data were excluded beyond the coding rules above.

## Software and verification

The analyses were run in Python 3.13 with NumPy 2.3 (Harris et al., 2020), SciPy 1.16 (Virtanen et al.,
2020), scikit-learn 1.7 (Pedregosa et al., 2011) and pandas 2.3 (McKinney, 2010). Automated tests check that
changing one person's answer moves none of that person's predictions, for every predictor, while it does move
other people's, and that six plausible leaks planted in the code (training on the test fold, rounding to the
person's own answer, a crowd that includes the person, an echo prior that sees the test fold, rounding that
admits the person's own answer, and a stacker fitted on the test people) are each caught. The Moral Machine
pipeline was first run on synthetic people with a known answer, which caught an indexing error before the real
analysis.

## Use of AI tools

An AI assistant (Claude, Anthropic) was used to write and test analysis code and to draft and edit text. The
author checked every analysis, result, figure and reference, and takes full responsibility for the content.
No AI tool generated or altered data; the language-model twins evaluated here are those released with
Twin-2K-500.

# Data availability

All four datasets are publicly available from their original sources: Twin-2K-500 at
https://huggingface.co/datasets/LLM-Digital-Twin/Twin-2K-500, the Basel–Berlin Risk Study at
https://osf.io/rce7g, the Self-Regulation Ontology at https://github.com/IanEisenberg/Self_Regulation_Ontology
and the Moral Machine at https://osf.io/3hvt2. The result files from which every number in this paper is
computed are in the code repository (`research/deeds/runs`).

# Code availability

All analysis code, the analysis plans and the result files are available at
https://github.com/artunbalta/echo/tree/27e8fd6610c9bb09f831ef2c1386e061670ae6b3/research/deeds. An archived
copy will be deposited with a DOI on acceptance.

# References

- Argyle, L. P., Busby, E. C., Fulda, N., Gubler, J. R., Rytting, C., & Wingate, D. (2023). Out of one, many: Using language models to simulate human samples. *Political Analysis, 31*(3), 337–351. https://doi.org/10.1017/pan.2023.2
- Awad, E., Dsouza, S., Kim, R., Schulz, J., Henrich, J., Shariff, A., Bonnefon, J.-F., & Rahwan, I. (2018). The Moral Machine experiment. *Nature, 563*(7729), 59–64. https://doi.org/10.1038/s41586-018-0637-6
- Brown, W. (1910). Some experimental results in the correlation of mental abilities. *British Journal of Psychology, 3*(3), 296–322. https://doi.org/10.1111/j.2044-8295.1910.tb00207.x
- Dang, J., King, K. M., & Inzlicht, M. (2020). Why are self-report and behavioral measures weakly correlated? *Trends in Cognitive Sciences, 24*(4), 267–269. https://doi.org/10.1016/j.tics.2020.01.007
- Eisenberg, I. W., Bissett, P. G., Enkavi, A. Z., Li, J., MacKinnon, D. P., Marsch, L. A., & Poldrack, R. A. (2019). Uncovering the structure of self-regulation through data-driven ontology discovery. *Nature Communications, 10*, 2319. https://doi.org/10.1038/s41467-019-10301-1
- Enkavi, A. Z., Eisenberg, I. W., Bissett, P. G., Mazza, G. L., MacKinnon, D. P., Marsch, L. A., & Poldrack, R. A. (2019). Large-scale analysis of test–retest reliabilities of self-regulation measures. *Proceedings of the National Academy of Sciences, 116*(12), 5472–5477. https://doi.org/10.1073/pnas.1818430116
- Epstein, S. (1979). The stability of behavior: I. On predicting most of the people much of the time. *Journal of Personality and Social Psychology, 37*(7), 1097–1126.
- Fleeson, W. (2001). Toward a structure- and process-integrated view of personality: Traits as density distributions of states. *Journal of Personality and Social Psychology, 80*(6), 1011–1027.
- Frey, R., Pedroni, A., Mata, R., Rieskamp, J., & Hertwig, R. (2017). Risk preference shares the psychometric structure of major psychological traits. *Science Advances, 3*(10), e1701381. https://doi.org/10.1126/sciadv.1701381
- Harris, C. R., Millman, K. J., van der Walt, S. J., Gommers, R., et al. (2020). Array programming with NumPy. *Nature, 585*, 357–362. https://doi.org/10.1038/s41586-020-2649-2
- Hedge, C., Powell, G., & Sumner, P. (2018). The reliability paradox: Why robust cognitive tasks do not produce reliable individual differences. *Behavior Research Methods, 50*(3), 1166–1186. https://doi.org/10.3758/s13428-017-0935-1
- Holm, S. (1979). A simple sequentially rejective multiple test procedure. *Scandinavian Journal of Statistics, 6*(2), 65–70.
- Hsu, A., Borst, A., & Theunissen, F. E. (2004). Quantifying variability in neural responses and its application for the validation of model predictions. *Network: Computation in Neural Systems, 15*(2), 91–109. https://doi.org/10.1088/0954-898X_15_2_002
- Kelley, T. L. (1927). *Interpretation of Educational Measurements.* World Book.
- Lord, F. M., & Novick, M. R. (1968). *Statistical Theories of Mental Test Scores.* Addison-Wesley.
- McKinney, W. (2010). Data structures for statistical computing in Python. *Proceedings of the 9th Python in Science Conference*, 56–61. https://doi.org/10.25080/Majora-92bf1922-00a
- Mischel, W. (1968). *Personality and Assessment.* Wiley.
- Mischel, W., & Shoda, Y. (1995). A cognitive-affective system theory of personality. *Psychological Review, 102*(2), 246–268.
- Murphy, A. H. (1992). Climatology, persistence, and their linear combination as standards of reference in skill scores. *Weather and Forecasting, 7*(4), 692–698. https://doi.org/10.1175/1520-0434(1992)007%3C0692:CPATLC%3E2.0.CO;2
- Ouellette, J. A., & Wood, W. (1998). Habit and intention in everyday life: The multiple processes by which past behavior predicts future behavior. *Psychological Bulletin, 124*(1), 54–74. https://doi.org/10.1037/0033-2909.124.1.54
- Park, J. S., Zou, C. Q., Shaw, A., Hill, B. M., Cai, C., Morris, M. R., Willer, R., Liang, P., & Bernstein, M. S. (2024). Generative agent simulations of 1,000 people. Preprint at arXiv, https://arxiv.org/abs/2411.10109v1.
- Pedregosa, F., Varoquaux, G., Gramfort, A., Michel, V., Thirion, B., et al. (2011). Scikit-learn: Machine learning in Python. *Journal of Machine Learning Research, 12*, 2825–2830.
- Peng, T., Brucks, M., Gui, G., Merlau, D. J., Fan, G. J., Ben Sliman, M., Johnson, E. J., et al. (2026). Digital twins are funhouse mirrors: Five systematic distortions. *Science Advances, 12*(36), eaeh8260. https://doi.org/10.1126/sciadv.aeh8260
- Schoppe, O., Harper, N. S., Willmore, B. D. B., King, A. J., & Schnupp, J. W. H. (2016). Measuring the performance of neural models. *Frontiers in Computational Neuroscience, 10*, 10. https://doi.org/10.3389/fncom.2016.00010
- Sheeran, P. (2002). Intention–behavior relations: A conceptual and empirical review. *European Review of Social Psychology, 12*(1), 1–36. https://doi.org/10.1080/14792772143000003
- Spearman, C. (1904). The proof and measurement of association between two things. *American Journal of Psychology, 15*(1), 72–101. https://doi.org/10.2307/1412159
- Spearman, C. (1910). Correlation calculated from faulty data. *British Journal of Psychology, 3*(3), 271–295. https://doi.org/10.1111/j.2044-8295.1910.tb00206.x
- Steyer, R., Schmitt, M., & Eid, M. (1999). Latent state–trait theory and research in personality and individual differences. *European Journal of Personality, 13*(5), 389–408. https://doi.org/10.1002/(SICI)1099-0984(199909/10)13:5%3C389::AID-PER361%3E3.0.CO;2-A
- Toubia, O., Gui, G. Z., Peng, T., Merlau, D. J., Li, A., & Chen, H. (2025). Twin-2K-500: A data set for building digital twins of over 2,000 people based on their answers to over 500 questions. *Marketing Science, 44*(6), 1446–1455. https://doi.org/10.1287/mksc.2025.0262
- Virtanen, P., Gommers, R., Oliphant, T. E., Haberland, M., et al. (2020). SciPy 1.0: Fundamental algorithms for scientific computing in Python. *Nature Methods, 17*, 261–272. https://doi.org/10.1038/s41592-019-0686-2
- Wang, S., Hunt, K., Tang, S., & Joseph, K. (2026). When can LLM digital twins reduce human measurement? From behavioral fidelity to statistical substitutability. Preprint at arXiv, https://arxiv.org/abs/2609.07987.
- Youyou, W., Kosinski, M., & Stillwell, D. (2015). Computer-based personality judgments are more accurate than those made by humans. *Proceedings of the National Academy of Sciences, 112*(4), 1036–1040. https://doi.org/10.1073/pnas.1418680112

# Acknowledgements

The author thanks the teams behind Twin-2K-500, the Basel–Berlin Risk Study, the Self-Regulation Ontology and
the Moral Machine for releasing their data openly. This work received no specific funding.

# Author contributions

A.B. conceived and designed the study, developed the theory, carried out the analyses and wrote the
manuscript.

# Competing interests

The author is developing commercial products related to the ideas in this paper: ECHO, a multiplayer
platform that learns individual behaviour from repeated play, and a tool for auditing digital twins against
the baselines proposed here. The author may benefit financially from their use. Neither product supplied
data for this study.

<!-- pagebreak -->

# Figures

![](figures/fig1_theory.png){width=100%}

**Fig. 1 | What can be known about a person's next choice.** **a**, The differences between people's answers
to one kind of situation, measured around the crowd's average answer, split into three parts: a small part
that a description of the person predicts (their persona: self-descriptions, demographics, choices in other
situations), a larger part that is the person's own steady way with this particular situation, and a part
that is chance. Only the first two can be known; together they make up the choice's stability, $\rho$.
**b**, What each source of information can know about the next choice, as a skill (the fraction of the
crowd's error it removes: 0 is the crowd, 1 is perfect). A model that sees only the persona can at best reach $\pi$,
the share that the persona can explain. Copying the person's last answer scores $2\rho - 1$, which is below the crowd whenever $\rho$ is
below one half. The echo, which moves from the crowd's answer towards the person's earlier answers by as much
as the stability warrants, approaches the ceiling $\rho$ with each observation. Illustrative values,
$\rho = 0.6$ and $\pi = 0.04$, are close to the averages of the Twin-2K-500 tasks.

<!-- pagebreak -->

![](figures/fig2_twins.png){width=100%}

**Fig. 2 | Every digital twin is less accurate than the crowd.** Accuracy of each predictor of a person's
fourth-wave answers on Twin-2K-500 ({{f:t1.people:,d}} people, {{f:t1.tasks:d}} tasks), on the benchmark's
own measure. Each aqua dot in the second row is one of the {{f:t1.llm.specs:d}} released language-model
twins, scored on the people it answered. The solid vertical line marks the population median, the crowd's
answer, which knows nobody; the dashed line marks the knowable ceiling, the most that any observer could achieve without
knowing the moment. The best statistical model of the same persona only matches the crowd. The person's own
earlier answer beats every twin, and the echo, which reads that answer against the crowd, beats people's
agreement with themselves. Hollow circles: the best possible echo after three and eight earlier answers,
under the ordered latent model.

<!-- pagebreak -->

![](figures/fig3_individuals.png){width=100%}

**Fig. 3 | One earlier answer tells people apart; a 500-question persona barely does.** How well each
predictor tells people apart: the correlation across people between its prediction and their fourth-wave
answer, averaged within and then over the {{f:t1.tasks:d}} tasks of Twin-2K-500 (0 for a predictor that gives
everyone the same answer). All predictions are rounded to admissible answers, as the accuracy measure scores
them; continuous versions are given in the text. Aqua: predictors built from the persona. Orange: the person's
own earlier answer to the same question.

<!-- pagebreak -->

![](figures/fig4_looks.png){width=80%}

**Fig. 4 | Each new observation adds a predictable share of what can be known.** The share of what can be
known about a person's answers that a predictor knows, on Twin-2K-500: 0% is the population median (the crowd's
answer) and 100% is the knowable ceiling. The line is the best possible echo after a given number of earlier answers to
the same question, under the ordered latent model; three earlier answers would capture
{{f:t1.know.looks3:%}} and eight {{f:t1.know.looks8:%}}. Dots are observed, with 95% intervals from
{{f:t1.boot.draws:d}} bootstrap samples of people: the headline language-model twin knows less than the
crowd, and one earlier answer, read against the crowd, knows more than the same answer copied.

<!-- pagebreak -->

![](figures/fig5_laws.png){width=100%}

**Fig. 5 | Copying and the echo at the stabilities that behaviour really has.**
Skill at predicting a person's result at a retest (0 is the crowd; below 0 is worse than knowing nothing),
against how stable the behaviour is. **a**, The seven risk tasks of the Basel–Berlin Risk Study, six of them
with real money at stake, retested after about six months ({{f:t2.n_min:d}}–{{f:t2.n_max:d}} people); grey
lines join the two predictors on each task. **b**, The {{f:t3.deeds.n:d}} behavioural measures of the
Self-Regulation Ontology, retested after about four months (150 people). Orange: copying the person's earlier
result, which is worse than the crowd wherever the behaviour is less than half stable, as $2\rho - 1$ says.
Blue: the same observation read against the crowd (the echo), which follows $\rho^2$. Dashed lines: what the
theory implies at each stability. Because stability is measured on the same people who are predicted, copying
follows its line almost by construction; the panels show the size of the effects, and the out-of-sample test
of the theory is Fig. 6.

<!-- pagebreak -->

![](figures/fig6_moral_machine.png){width=100%}

**Fig. 6 | How fast a person becomes knowable, forecast from pairs of visits.** Skill at predicting a
person's choice on a new visit to the Moral Machine, against the number of their earlier visits the echo has
seen, among everyone with more than six visits on a choice ({{f:t4.x6.people_min:,d}}–{{f:t4.x6.people_max:,d}}
browsers per choice; an analysis added after the plan). Dashed lines: the forecast
$n\hat\rho^2/(n\hat\rho + 1 - \hat\rho)$, computed from pairs of visits alone. Dots: measured skill with 95%
intervals over people. **a**, Humans against pets, the choice in which people differ most. **b**, The five
choices about the characters' traits, each on its own scale. {{f:t4.x6.inside:d}} of {{f:t4.x6.points:d}}
forecast points fall inside their measured intervals (r = {{f:t4.x6.corr:.5f}}); among everyone with more
than three visits, all {{f:t4.x3.points:d}} do, and in the planned panel of browsers with more than twenty
visits, {{f:t4.m1.inside:d}} of {{f:t4.m1.points:d}} (Supplementary Table 4).

<!-- pagebreak -->

# Tables

**Table 1 | What each predictor knows about a person's next choice, and how well it can do.** For a
standardized answer $y_{it} = A_i + U_i + e_{it}$, with persona share $\pi$, stability $\rho$ and chance
$1 - \rho$. Skill is the fraction of the crowd's error that a predictor removes, $1 - \mathrm{MSE}/\mathrm{var}(y)$.

| Predictor | What it knows about person $i$ | Skill |
|:-------------------------------------------------|:------------------------|:----------------------------------|
| The crowd's answer | nothing | $0$ |
| Any model that sees only the persona | at most $A_i$ | at most $\pi$ |
| Copying the person's last answer | one earlier answer | $2\rho - 1$ |
| The echo after $n$ earlier answers | $A_i$ and $n$ earlier answers | $\pi + \dfrac{n(\rho - \pi)^2}{n(\rho - \pi) + 1 - \rho}$ |
| Knowing the person exactly, but not the moment | $A_i + U_i$ | $\rho$ |

**Table 2 | Copying, one visit and the whole survey on the Moral Machine.** People: browsers with two or more
visits on the choice. $\hat\rho$: stability, estimated from pairs of visits. Copy: skill of copying the other
visit, beside its forecast $2\hat\rho - 1$. One visit: skill of the echo after one visit, beside its forecast
$\hat\rho^2$. Survey and one visit (survey takers): skill of a regression on everything the site's survey
asked, and of one visit, among survey takers with two visits
({{f:t4.m3.status.people:,d}}–{{f:t4.m3.util.people:,d}} per choice). Skill is
$1 - \mathrm{MSE}/\mathrm{MSE}(\text{crowd})$ on held-out visits.

| Choice | People | $\hat\rho$ | Copy | $2\hat\rho - 1$ | One visit | $\hat\rho^2$ | Survey | One visit (survey takers) |
|:-----------------|-------:|------:|-------:|-------:|-------:|------:|-------:|--------------:|
| more lives | {{f:t4.m2.util.people:,d}} | {{f:t4.m2.util.rho:.3f}} | {{f:t4.m2.util.copy:+.3f}} | {{f:t4.m2.util.theory:+.3f}} | {{f:t4.m2.util.echo1:.4f}} | {{f:t4.m2.util.echo1_theory:.4f}} | {{f:t4.m3.util.persona:+.3f}} | {{f:t4.m3.util.echo1:.3f}} |
| men over women | {{f:t4.m2.gender.people:,d}} | {{f:t4.m2.gender.rho:.3f}} | {{f:t4.m2.gender.copy:+.3f}} | {{f:t4.m2.gender.theory:+.3f}} | {{f:t4.m2.gender.echo1:.4f}} | {{f:t4.m2.gender.echo1_theory:.4f}} | {{f:t4.m3.gender.persona:+.3f}} | {{f:t4.m3.gender.echo1:.3f}} |
| fit over large | {{f:t4.m2.fitness.people:,d}} | {{f:t4.m2.fitness.rho:.3f}} | {{f:t4.m2.fitness.copy:+.3f}} | {{f:t4.m2.fitness.theory:+.3f}} | {{f:t4.m2.fitness.echo1:.4f}} | {{f:t4.m2.fitness.echo1_theory:.4f}} | {{f:t4.m3.fitness.persona:+.3f}} | {{f:t4.m3.fitness.echo1:.3f}} |
| young over old | {{f:t4.m2.age.people:,d}} | {{f:t4.m2.age.rho:.3f}} | {{f:t4.m2.age.copy:+.3f}} | {{f:t4.m2.age.theory:+.3f}} | {{f:t4.m2.age.echo1:.4f}} | {{f:t4.m2.age.echo1_theory:.4f}} | {{f:t4.m3.age.persona:+.3f}} | {{f:t4.m3.age.echo1:.3f}} |
| high status over low | {{f:t4.m2.status.people:,d}} | {{f:t4.m2.status.rho:.3f}} | {{f:t4.m2.status.copy:+.3f}} | {{f:t4.m2.status.theory:+.3f}} | {{f:t4.m2.status.echo1:.4f}} | {{f:t4.m2.status.echo1_theory:.4f}} | {{f:t4.m3.status.persona:+.3f}} | {{f:t4.m3.status.echo1:.3f}} |
| humans over pets | {{f:t4.m2.species.people:,d}} | {{f:t4.m2.species.rho:.3f}} | {{f:t4.m2.species.copy:+.3f}} | {{f:t4.m2.species.theory:+.3f}} | {{f:t4.m2.species.echo1:.4f}} | {{f:t4.m2.species.echo1_theory:.4f}} | {{f:t4.m3.species.persona:+.3f}} | {{f:t4.m3.species.echo1:.3f}} |
