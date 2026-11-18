---
title: "Supplementary Information"
subtitle: "One look beats the persona: what can be known about a person's next choice, and how fast"
---

**Artun Balta**, Imperial College London, London, UK (artun.balta@outlook.com)

**Contents**

- Supplementary Note 1. Deviations from the analysis plans, and analyses added after them
- Supplementary Note 2. Twin-2K-500: robustness checks and the closed form per column
- Supplementary Note 3. The Moral Machine's learning curve in every panel
- Supplementary Table 1. Twin-2K-500, task by task
- Supplementary Table 2. The visit as a unit, and the country crowd (Moral Machine)
- Supplementary Table 3. Again, elsewhere and the same visit (Moral Machine)
- Supplementary Table 4. The learning curve in every panel (Moral Machine)
- Supplementary Table 5. $\hat\rho$ for humans against pets by panel (Moral Machine)
- Supplementary Fig. 1. The exchange rate (Twin-2K-500)

# Supplementary Note 1. Deviations from the analysis plans, and analyses added after them

The analysis plans are `PREREG.md`, `PREREG-BBRS.md`, `PREREG-SRO.md` and `PREREG-MM.md` in
`research/deeds/` of the code repository (Methods). The files keep the name PREREG for historical reasons:
they were committed before each analysis but not deposited in an independent registry, so the studies are
described as following analysis plans, not as preregistered. Every departure from them, and every analysis
added after them, is listed here. The planned analyses are reported in the main text beside the added ones.

**Twin-2K-500.**

- *Number of twins.* The plan counted 11 twin specifications; the release has {{f:t1.llm.specs:d}} distinct
  ones (one default folder duplicates another byte for byte). All are used.
- *Partial coverage.* Some specifications answered only some people (1,000 and 1,558 of
  {{f:t1.people:,d}}). The planned rule scores a twin's missing answers as the crowd's, which pulls a
  half-silent twin towards the crowd, so each twin is also scored on the people it answered. The conclusions
  are the same either way.
- *The authors' direction.* Trained on wave 4 to predict waves 1–3, the planned persona echo does not beat
  the retest (difference {{f:t1.pub.H4.delta:+.4f}}); the crowd-transition echo does (Supplementary Note 2).
- *Added analyses.* The crowd-transition echo; the per-task test of whether copying beats the crowd exactly
  where $\rho > 1/2$; and the ordered latent model with the knowable ceiling, the personal knowledge index and
  its bootstrap intervals were added after the plan.
- *Not carried out.* The plan's exploratory comparison on the panel's later mega-study (its section 7) was
  not carried out for this paper.

**Basel–Berlin Risk Study.**

- The plan expected the echo to beat the crowd on every task. It does on {{f:t2.echo_positive:d}} of
  {{f:t2.tasks:d}}; the exception is decisions from experience, a task with no retest reliability
  ($\rho$ = {{f:t2.experience.rho:.2f}}).

**Self-Regulation Ontology.**

- Copying's skill correlates with $2\rho - 1$ at r = {{f:t3.deeds.copy_corr:.2f}} across the deeds, short of
  the planned 0.9, mostly through heavy-tailed measures.
- The planned per-resample bootstrap interval for the echo's mean advantage over copying is unstable on
  heavy-tailed measures; the interval reported holds each measure's variance at its full-sample value.

**Moral Machine.**

- *Coding.* The survey's age and religiosity hold impossible values (for example, an age of −10^11^); values
  outside the data's documented ranges are treated as missing. A person is the user part of
  `ExtendedSessionID`, not `UserID` as planned, because the `UserID` column was stored as a floating-point
  number rounded to 15 digits.
- *Added analyses.* The learning-curve panels for people with more than 3, 6 and 10 visits; whether a browser
  is one person; and again against elsewhere were added after the plan.

# Supplementary Note 2. Twin-2K-500: robustness checks and the closed form per column

**The authors' direction** (truth in waves 1–3, wave 4 as the earlier answer). The crowd scores
{{f:t1.pub.base.acc:.3f}} ({{f:t1.pub.base.norm:%}} of the retest) and the headline twin
{{f:t1.pub.llm_headline.acc:.3f}} ({{f:t1.pub.llm_headline.norm:%}}). The transition echo scores
{{f:t1.pub.echo_transition.acc:.3f}} against the retest's {{f:t1.pub.again.acc:.3f}}; the planned persona
echo's advantage is {{f:t1.pub.H4.delta:+.4f}} (one-sided P = {{f:t1.pub.H4.p:.3f}}).

**Without the anchoring tasks**, whose free numbers the metric bins into deciles: the crowd
{{f:t1.rob.no_anchoring.base.acc:.3f}}, the headline twin {{f:t1.rob.no_anchoring.llm_headline.acc:.3f}},
the retest {{f:t1.rob.no_anchoring.again.acc:.3f}} and the echo {{f:t1.rob.no_anchoring.echo.acc:.3f}}.

**Within-subject tasks only:** the crowd {{f:t1.rob.within_only.base.acc:.3f}}, the headline twin
{{f:t1.rob.within_only.llm_headline.acc:.3f}} (r = {{f:t1.rob.within_only.llm_headline.r:.3f}}), the retest
{{f:t1.rob.within_only.again.acc:.3f}} and the echo {{f:t1.rob.within_only.echo.acc:.3f}}.

**A boosted median model in place of ridge** (planned): it scores {{f:t1.persona_hgb.acc:.3f}}, the crowd's
accuracy, with r = {{f:t1.persona_hgb.r:.3f}}.

**The closed form per column** (planned, descriptive). The one-observation echo's squared correlation,
$\pi + (\rho - \pi)^2/(1 - \pi)$, predicts the observed one per column with correlation
{{f:t1.H6.corr:.3f}} and mean absolute error {{f:t1.H6.mad:.3f}}. Because $\pi$ is small, this check
discriminates weakly; the copy-against-echo contrasts of the other studies are sharper tests.

# Supplementary Note 3. The Moral Machine's learning curve in every panel

**The planned panel** is the browsers with more than $K$ visits, with $K$ = {{f:t4.m1.util.k:d}} for five
contrasts and {{f:t4.m1.status.k:d}} for high status against low
({{f:t4.m1.status.people:,d}}–{{f:t4.m1.species.people:,d}} browsers per contrast). By the planned criterion
the curve holds: across the {{f:t4.m1.points:d}} (contrast, $n$) points, measured and predicted skill
correlate at r = {{f:t4.m1.corr:.3f}}, with a mean gap of {{f:t4.m1.mad:.4f}} (criteria: above 0.95 and
below 0.01). It is nonetheless a weak test, for four reasons.

- *Barely self-consistent.* Browsers that played 21 times or more agree with themselves little ($\hat\rho$
  {{f:t4.m1.gender.rho:.3f}}–{{f:t4.m1.species.rho:.3f}}, against
  {{f:t4.m2.fitness.rho:.2f}}–{{f:t4.m2.species.rho:.2f}} among everyone with two visits). Shared machines
  would do that.
- *Noisy where it is near zero.* $\hat\rho$ there is about as noisy as it is large, so for five contrasts the
  curve hugs zero and the criteria are easy to meet.
- *Humans against pets carries signal.* Its measured curve rises from {{f:t4.m1.species.obs1:.4f}} at one
  visit to {{f:t4.m1.species.obsK:.4f}} at twenty (95% interval
  {{f:t4.m1.species.obsK.lo:.4f}}–{{f:t4.m1.species.obsK.hi:.4f}}); the theory, from pairs alone, said
  {{f:t4.m1.species.pred1:.4f}} and {{f:t4.m1.species.predK:.4f}}.
- *Where $\hat\rho$ is near zero,* the measured curve sits below the theory's: an echo weighted by a noisy
  $\hat\rho$ does worse than the theory, which assumes $\rho$ known, and averaging the theory over noisy
  $\hat\rho$ inflates it (Jensen's inequality).

**Every panel.** The curve was also measured on everyone with more than $K$ visits for smaller $K$, an
analysis added after the plan (Supplementary Table 4). Where $\hat\rho$ is measured on many people the curve
lands: at four visits or more all {{f:t4.x3.points:d}} points do. Humans against pets, the contrast where
people differ most, lands at every point of every panel. Where $\hat\rho$ is near zero, in the heaviest
panels, most points of the other contrasts miss. The more a browser played, the less it behaves as one
person: for humans against pets, $\hat\rho$ falls with the number of visits a panel requires (Supplementary
Table 5). Shared machines would do that, and so would two other things: people who click with little
attention after many plays, whose stability would fall towards zero, and people who change their strategy as
they play, which breaks the assumption that one visit is like another. A direct check would rerun the
heavy-user panel on browsers whose reported person never changed, but the survey is too sparse for it: of the
{{f:t4.p.two_surveyed:,d}} browsers that answered it at least twice, only a few dozen played more than twenty
times, against thousands in the planned panel. The three explanations cannot be separated with these data.

**Is a browser one person?** Among browsers whose stated person never changes, two dilemmas in one visit
agree {{f:t4.p.same.ratio_min:.1f}}–{{f:t4.p.same.ratio_max:.1f}} times as much as two from different
visits, against {{f:t4.p.mixed.ratio_min:.1f}}–{{f:t4.p.mixed.ratio_max:.1f}} times among browsers whose
stated person changes: part of the within-visit excess is browsers that are more than one person.

<!-- pagebreak -->

# Supplementary Table 1. Twin-2K-500, task by task

The {{f:t1.tasks:d}} tasks, ordered by retest reliability $\rho$. $\rho$ and the ceiling come from the
ordered latent model; accuracies are observed in the forward direction; r is the individual-level
correlation of the headline twin and of the retest; 'Echo, one look' is the exploratory transition echo. On
several tasks the headline twin gives the crowd's answer to almost everyone, scoring the crowd's accuracy
with r $\approx$ 0; on the framing problem, the sunk-cost task and the Allais problem it falls far below the crowd.

{{f:t1.table.tasks:s}}

# Supplementary Table 2. The visit as a unit, and the country crowd (Moral Machine)

Within a visit: correlation of the two dilemmas of a contrast in the same visit. Across visits: correlation
of single dilemmas from two visits. Visits for 80%: visits needed for 80% of what can be known,
$4(1 - \hat\rho)/\hat\rho$. Country crowd: skill of the crowd plus each country's mean residual, shrunk by
$n_c/(n_c + 100)$. One visit: skill of the echo after one visit.

| Contrast | Within a visit | Across visits | Visits for 80% | Country crowd | One visit |
|:---------------------|------:|------:|------:|------:|------:|
| more lives | {{f:t4.m4.util.within:.2f}} | {{f:t4.m4.util.across:.2f}} | {{f:t4.m4.util.n80:.0f}} | {{f:t4.m4.util.country:+.4f}} | {{f:t4.m2.util.echo1:.4f}} |
| men over women | {{f:t4.m4.gender.within:.2f}} | {{f:t4.m4.gender.across:.2f}} | {{f:t4.m4.gender.n80:.0f}} | {{f:t4.m4.gender.country:+.4f}} | {{f:t4.m2.gender.echo1:.4f}} |
| fit over large | {{f:t4.m4.fitness.within:.2f}} | {{f:t4.m4.fitness.across:.2f}} | {{f:t4.m4.fitness.n80:.0f}} | {{f:t4.m4.fitness.country:+.4f}} | {{f:t4.m2.fitness.echo1:.4f}} |
| young over old | {{f:t4.m4.age.within:.2f}} | {{f:t4.m4.age.across:.2f}} | {{f:t4.m4.age.n80:.0f}} | {{f:t4.m4.age.country:+.4f}} | {{f:t4.m2.age.echo1:.4f}} |
| high status over low | {{f:t4.m4.status.within:.2f}} | {{f:t4.m4.status.across:.2f}} | {{f:t4.m4.status.n80:.0f}} | {{f:t4.m4.status.country:+.4f}} | {{f:t4.m2.status.echo1:.4f}} |
| humans over pets | {{f:t4.m4.species.within:.2f}} | {{f:t4.m4.species.across:.2f}} | {{f:t4.m4.species.n80:.0f}} | {{f:t4.m4.species.country:+.4f}} | {{f:t4.m2.species.echo1:.4f}} |

# Supplementary Table 3. Again, elsewhere and the same visit (Moral Machine)

Skill at predicting a visit's choice on one contrast from the same contrast in another visit (again), from
the five other contrasts in that visit (elsewhere), or from the five other contrasts in the target's own
visit (same visit). Exploratory.

| Contrast | Again | Elsewhere | Same visit |
|:---------------------|------:|------:|------:|
| more lives | {{f:t4.e.util.again:.3f}} | {{f:t4.e.util.elsewhere:.3f}} | {{f:t4.e.util.same_visit:.3f}} |
| men over women | {{f:t4.e.gender.again:.3f}} | {{f:t4.e.gender.elsewhere:.3f}} | {{f:t4.e.gender.same_visit:.3f}} |
| fit over large | {{f:t4.e.fitness.again:.3f}} | {{f:t4.e.fitness.elsewhere:.3f}} | {{f:t4.e.fitness.same_visit:.3f}} |
| young over old | {{f:t4.e.age.again:.3f}} | {{f:t4.e.age.elsewhere:.3f}} | {{f:t4.e.age.same_visit:.3f}} |
| high status over low | {{f:t4.e.status.again:.3f}} | {{f:t4.e.status.elsewhere:.3f}} | {{f:t4.e.status.same_visit:.3f}} |
| humans over pets | {{f:t4.e.species.again:.3f}} | {{f:t4.e.species.elsewhere:.3f}} | {{f:t4.e.species.same_visit:.3f}} |

<!-- pagebreak -->

# Supplementary Table 4. The learning curve in every panel (Moral Machine)

Each cell counts the predicted points of a contrast's curve that lie inside their measured 95% intervals.
The planned panel is the last column; the others were added after the plan.

| Contrast | More than 3 visits | More than 6 | More than 10 | More than 20 (planned) |
|:---------------------|:------|:------|:------|:------|
| more lives | {{f:t4.x3.util.inside:d}}/3 | {{f:t4.x6.util.inside:d}}/6 | {{f:t4.x10.util.inside:d}}/10 | {{f:t4.m1.util.inside:d}}/{{f:t4.m1.util.k:d}} |
| men over women | {{f:t4.x3.gender.inside:d}}/3 | {{f:t4.x6.gender.inside:d}}/6 | {{f:t4.x10.gender.inside:d}}/10 | {{f:t4.m1.gender.inside:d}}/{{f:t4.m1.gender.k:d}} |
| fit over large | {{f:t4.x3.fitness.inside:d}}/3 | {{f:t4.x6.fitness.inside:d}}/6 | {{f:t4.x10.fitness.inside:d}}/10 | {{f:t4.m1.fitness.inside:d}}/{{f:t4.m1.fitness.k:d}} |
| young over old | {{f:t4.x3.age.inside:d}}/3 | {{f:t4.x6.age.inside:d}}/6 | {{f:t4.x10.age.inside:d}}/10 | {{f:t4.m1.age.inside:d}}/{{f:t4.m1.age.k:d}} |
| high status over low | {{f:t4.x3.status.inside:d}}/3 | {{f:t4.x6.status.inside:d}}/6 | {{f:t4.x10.status.inside:d}}/10 | {{f:t4.m1.status.inside:d}}/{{f:t4.m1.status.k:d}} |
| humans over pets | {{f:t4.x3.species.inside:d}}/3 | {{f:t4.x6.species.inside:d}}/6 | {{f:t4.x10.species.inside:d}}/10 | {{f:t4.m1.species.inside:d}}/{{f:t4.m1.species.k:d}} |
| browsers per contrast | {{f:t4.x3.people_min:,d}}–{{f:t4.x3.people_max:,d}} | {{f:t4.x6.people_min:,d}}–{{f:t4.x6.people_max:,d}} | {{f:t4.x10.people_min:,d}}–{{f:t4.x10.people_max:,d}} | {{f:t4.m1.people_min:,d}}–{{f:t4.m1.people_max:,d}} |
| all points inside | {{f:t4.x3.inside:d}}/{{f:t4.x3.points:d}} | {{f:t4.x6.inside:d}}/{{f:t4.x6.points:d}} | {{f:t4.x10.inside:d}}/{{f:t4.x10.points:d}} | {{f:t4.m1.inside:d}}/{{f:t4.m1.points:d}} |
| r, mean gap | {{f:t4.x3.corr:.5f}}, {{f:t4.x3.mad:.4f}} | {{f:t4.x6.corr:.5f}}, {{f:t4.x6.mad:.4f}} | {{f:t4.x10.corr:.3f}}, {{f:t4.x10.mad:.4f}} | {{f:t4.m1.corr:.3f}}, {{f:t4.m1.mad:.4f}} |

# Supplementary Table 5. $\hat\rho$ for humans against pets by panel (Moral Machine)

| Panel | $\hat\rho$ |
|:---------------------|------:|
| two visits or more | {{f:t4.m2.species.rho:.2f}} |
| four or more | {{f:t4.x3.species.rho:.2f}} |
| seven or more | {{f:t4.x6.species.rho:.2f}} |
| eleven or more | {{f:t4.x10.species.rho:.2f}} |
| 21 or more (planned panel) | {{f:t4.m1.species.rho:.2f}} |

<!-- pagebreak -->

# Supplementary Fig. 1. The exchange rate (Twin-2K-500)

![](figures/sfig1_exchange.png){width=85%}

How well a ridge regression on $k$ persona questions drawn at random tells people apart (correlation across people, continuous score; mean of 20 draws per $k$), for each pool of the persona, against one earlier answer to the same question (orange line, r = {{f:t1.again.r:.3f}}). In the regressions evaluated, no pool comes near it at any size available in the persona: {{f:t1.ex.self.max_k:d}} self-description items reach {{f:t1.ex.self.max_r:.3f}}, and {{f:t1.ex.others.max_k:d}} answers to other tasks {{f:t1.ex.others.max_r:.3f}}.
