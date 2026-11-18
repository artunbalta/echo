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

- *Number of twins.* The plan counted 11 twin specifications; the release has 13 distinct
  ones (one default folder duplicates another byte for byte). All are used.
- *Partial coverage.* Some specifications answered only some people (1,000 and 1,558 of
  2,058). The planned rule scores a twin's missing answers as the crowd's, which pulls a
  half-silent twin towards the crowd, so each twin is also scored on the people it answered. The conclusions
  are the same either way.
- *The authors' direction.* Trained on wave 4 to predict waves 1–3, the planned persona echo does not beat
  the retest (difference +0.0005); the crowd-transition echo does (Supplementary Note 2).
- *Added analyses.* The crowd-transition echo; the per-task test of whether copying beats the crowd exactly
  where $\rho > 1/2$; and the ordered latent model with the knowable ceiling, the personal knowledge index and
  its bootstrap intervals were added after the plan.
- *Not carried out.* The plan's exploratory comparison on the panel's later mega-study (its section 7) was
  not carried out for this paper.

**Basel–Berlin Risk Study.**

- The plan expected the echo to beat the crowd on every task. It does on 6 of
  7; the exception is decisions from experience, a task with no retest reliability
  ($\rho$ = 0.00).

**Self-Regulation Ontology.**

- Copying's skill correlates with $2\rho - 1$ at r = 0.88 across the deeds, short of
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
0.755 (92% of the retest) and the headline twin
0.717 (88%). The transition echo scores
0.822 against the retest's 0.817; the planned persona
echo's advantage is +0.0005 (one-sided P = 0.206).

**Without the anchoring tasks**, whose free numbers the metric bins into deciles: the crowd
0.760, the headline twin 0.727,
the retest 0.816 and the echo 0.821.

**Within-subject tasks only:** the crowd 0.747, the headline twin
0.735 (r = 0.116), the retest
0.821 and the echo 0.825.

**A boosted median model in place of ridge** (planned): it scores 0.761, the crowd's
accuracy, with r = 0.095.

**The closed form per column** (planned, descriptive). The one-observation echo's squared correlation,
$\pi + (\rho - \pi)^2/(1 - \pi)$, predicts the observed one per column with correlation
0.999 and mean absolute error 0.009. Because $\pi$ is small, this check
discriminates weakly; the copy-against-echo contrasts of the other studies are sharper tests.

# Supplementary Note 3. The Moral Machine's learning curve in every panel

**The planned panel** is the browsers with more than $K$ visits, with $K$ = 20 for five
contrasts and 6 for high status against low
(2,331–4,928 browsers per contrast). By the planned criterion
the curve holds: across the 106 (contrast, $n$) points, measured and predicted skill
correlate at r = 0.992, with a mean gap of 0.0019 (criteria: above 0.95 and
below 0.01). It is nonetheless a weak test, for four reasons.

- *Barely self-consistent.* Browsers that played 21 times or more agree with themselves little ($\hat\rho$
  0.008–0.068, against
  0.08–0.40 among everyone with two visits). Shared machines
  would do that.
- *Noisy where it is near zero.* $\hat\rho$ there is about as noisy as it is large, so for five contrasts the
  curve hugs zero and the criteria are easy to meet.
- *Humans against pets carries signal.* Its measured curve rises from 0.0045 at one
  visit to 0.0388 at twenty (95% interval
  0.0297–0.0478); the theory, from pairs alone, said
  0.0049 and 0.0408.
- *Where $\hat\rho$ is near zero,* the measured curve sits below the theory's: an echo weighted by a noisy
  $\hat\rho$ does worse than the theory, which assumes $\rho$ known, and averaging the theory over noisy
  $\hat\rho$ inflates it (Jensen's inequality).

**Every panel.** The curve was also measured on everyone with more than $K$ visits for smaller $K$, an
analysis added after the plan (Supplementary Table 4). Where $\hat\rho$ is measured on many people the curve
lands: at four visits or more all 18 points do. Humans against pets, the contrast where
people differ most, lands at every point of every panel. Where $\hat\rho$ is near zero, in the heaviest
panels, most points of the other contrasts miss. The more a browser played, the less it behaves as one
person: for humans against pets, $\hat\rho$ falls with the number of visits a panel requires (Supplementary
Table 5). Shared machines would do that, and so would two other things: people who click with little
attention after many plays, whose stability would fall towards zero, and people who change their strategy as
they play, which breaks the assumption that one visit is like another. A direct check would rerun the
heavy-user panel on browsers whose reported person never changed, but the survey is too sparse for it: of the
24,478 browsers that answered it at least twice, only a few dozen played more than twenty
times, against thousands in the planned panel. The three explanations cannot be separated with these data.

**Is a browser one person?** Among browsers whose stated person never changes, two dilemmas in one visit
agree 1.2–1.5 times as much as two from different
visits, against 1.6–3.1 times among browsers whose
stated person changes: part of the within-visit excess is browsers that are more than one person.

<!-- pagebreak -->

# Supplementary Table 1. Twin-2K-500, task by task

The 17 tasks, ordered by retest reliability $\rho$. $\rho$ and the ceiling come from the
ordered latent model; accuracies are observed in the forward direction; r is the individual-level
correlation of the headline twin and of the retest; 'Echo, one look' is the exploratory transition echo. On
several tasks the headline twin gives the crowd's answer to almost everyone, scoring the crowd's accuracy
with r $\approx$ 0; on the framing problem, the sunk-cost task and the Allais problem it falls far below the crowd.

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

# Supplementary Table 2. The visit as a unit, and the country crowd (Moral Machine)

Within a visit: correlation of the two dilemmas of a contrast in the same visit. Across visits: correlation
of single dilemmas from two visits. Visits for 80%: visits needed for 80% of what can be known,
$4(1 - \hat\rho)/\hat\rho$. Country crowd: skill of the crowd plus each country's mean residual, shrunk by
$n_c/(n_c + 100)$. One visit: skill of the echo after one visit.

| Contrast | Within a visit | Across visits | Visits for 80% | Country crowd | One visit |
|:---------------------|------:|------:|------:|------:|------:|
| more lives | 0.14 | 0.06 | 31 | +0.0042 | 0.0129 |
| men over women | 0.09 | 0.06 | 34 | +0.0039 | 0.0109 |
| fit over large | 0.10 | 0.04 | 45 | +0.0019 | 0.0067 |
| young over old | 0.19 | 0.09 | 22 | +0.0049 | 0.0241 |
| high status over low | 0.15 | 0.05 | 47 | +0.0033 | 0.0058 |
| humans over pets | 0.44 | 0.28 | 6 | +0.0196 | 0.1569 |

# Supplementary Table 3. Again, elsewhere and the same visit (Moral Machine)

Skill at predicting a visit's choice on one contrast from the same contrast in another visit (again), from
the five other contrasts in that visit (elsewhere), or from the five other contrasts in the target's own
visit (same visit). Exploratory.

| Contrast | Again | Elsewhere | Same visit |
|:---------------------|------:|------:|------:|
| more lives | 0.013 | 0.014 | 0.060 |
| men over women | 0.011 | 0.002 | 0.008 |
| fit over large | 0.007 | 0.003 | 0.013 |
| young over old | 0.025 | 0.014 | 0.062 |
| high status over low | 0.013 | 0.010 | 0.047 |
| humans over pets | 0.158 | 0.014 | 0.045 |

<!-- pagebreak -->

# Supplementary Table 4. The learning curve in every panel (Moral Machine)

Each cell counts the predicted points of a contrast's curve that lie inside their measured 95% intervals.
The planned panel is the last column; the others were added after the plan.

| Contrast | More than 3 visits | More than 6 | More than 10 | More than 20 (planned) |
|:---------------------|:------|:------|:------|:------|
| more lives | 3/3 | 6/6 | 0/10 | 0/20 |
| men over women | 3/3 | 6/6 | 1/10 | 0/20 |
| fit over large | 3/3 | 1/6 | 0/10 | 1/20 |
| young over old | 3/3 | 4/6 | 4/10 | 0/20 |
| high status over low | 3/3 | 6/6 | 0/10 | 6/6 |
| humans over pets | 3/3 | 6/6 | 10/10 | 20/20 |
| browsers per contrast | 4,826–52,263 | 2,331–19,119 | 1,344–10,289 | 2,331–4,928 |
| all points inside | 18/18 | 29/36 | 15/60 | 27/106 |
| r, mean gap | 0.99996, 0.0004 | 0.99985, 0.0008 | 0.989, 0.0028 | 0.992, 0.0019 |

# Supplementary Table 5. $\hat\rho$ for humans against pets by panel (Moral Machine)

| Panel | $\hat\rho$ |
|:---------------------|------:|
| two visits or more | 0.40 |
| four or more | 0.31 |
| seven or more | 0.20 |
| eleven or more | 0.13 |
| 21 or more (planned panel) | 0.07 |

<!-- pagebreak -->

# Supplementary Fig. 1. The exchange rate (Twin-2K-500)

![](figures/sfig1_exchange.png){width=85%}

How well a ridge regression on $k$ persona questions drawn at random tells people apart (correlation across people, continuous score; mean of 20 draws per $k$), for each pool of the persona, against one earlier answer to the same question (orange line, r = 0.486). In the regressions evaluated, no pool comes near it at any size available in the persona: 256 self-description items reach 0.157, and 64 answers to other tasks 0.108.
