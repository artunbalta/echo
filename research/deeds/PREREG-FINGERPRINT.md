# Pre-registration addendum: is a person told apart by what they do? (Self-Regulation Ontology, retest)

*Secondary analysis of public data. Written and committed before any comparison between two people's profiles
was computed on these data; the commit that adds this file is the timestamp. It extends PREREG-SRO.md: the same
data, the same split of deeds and words.*

## 0. What was seen before this was written

- The files' structure: 522 people at time 1, 151 at the retest (150 matched), 204 variables over 59 tasks and
  surveys, about 3% missing.
- Study 2b (PREREG-SRO, `out/sro/results.json`): each variable's time-1/retest correlation ρ among the 150, and the
  laws that held for them one variable at a time (copy tracks 2ρ − 1, the echo tracks ρ²).
- Nothing that compares one person's profile with another's: no distance, no similarity, no identification has been
  computed on these data by this project.

## 1. The question

Forenod's claim is that a person is one point in a space of many dimensions, learned from what they do, and not a
handful of named traits. This asks it of real people. From the tasks alone, measured about 111 days apart, is each
person told apart from everyone else? How much of that needs more than five dimensions? How much of it do the tasks
that Forenod's games are taken from carry? And is it all explained by the oldest model of a person there is: a fixed
point, seen each time through independent noise?

## 2. Data and preparation

**Source.** As PREREG-SRO §1 (Eisenberg et al., 2019; Enkavi et al., 2019; CC BY 4.0).

**Sets of variables.**

| Set | What |
|---|---|
| deeds | the 138 deed variables of PREREG-SRO (132 task variables, `holt_laury_survey`, `cognitive_reflection_survey`) |
| words | the other 66 survey variables |
| five traits | the five scores of `ten_item_personality_survey` (a part of words) |
| game tasks | every variable of the tasks the games are taken from or nearest to: `angling_risk_task_always_sunny` and `columbia_card_task_hot` (the balloon), `information_sampling_task` (black or white), `kirby`, `discount_titrate`, `bickel_titrator` (the orchard), `tower_of_london` (towers), `spatial_span` (lanterns), `stop_signal` (stop), `shift_task` (sorting) |

**Preparation, in this order.** Each variable is z-scored within its session (time 1 among the 522, the retest
among the 150), as in PREREG-SRO; values beyond ±4 are set to ±4; a missing value becomes 0, its session's mean.
A person's profile in a set is the vector of their values on its variables, at time 1 (x) and at the retest (y).

## 3. Identification

- **Similarity** of a retest profile y_i and a time-1 profile x_j: the Pearson correlation across the set's
  variables. It is the connectome fingerprint's own rule (Finn et al., 2015) and has nothing to fit.
- **Identified**: x_i is strictly the most similar to y_i in the gallery. A tie counts as a miss.
- **A(N)**: the share identified in galleries of N people that include i, drawn at random from the 150, for N = 2,
  5, 10, 25, 50, 100 (200 draws of each gallery for each person), and N = 150 (the whole gallery, exact). Chance is
  1/N.
- **A harder gallery**: each of the 150 retest profiles against all 522 time-1 profiles (N = 522).
- **Uncertainty**: A(150) by bootstrap over people (2,000 draws; the gallery is the people drawn); p-values by
  permuting who is who at the retest (1,000 permutations).

## 4. Hypotheses

- **F1, a fingerprint in what people do.** A_deeds(150) is above ten times chance (6.7%), permutation p < .001.
- **F2, more than five traits.** A_deeds(150) > A_five traits(150): the 95% paired bootstrap interval of the
  difference lies above 0.
- **F3, many dimensions.** The deeds' principal components are fitted on the 372 people never retested (time 1) and
  applied to both sessions; each component is divided by its standard deviation in the 372; A(150) is computed with
  the first k components, k = 1, 2, 3, 5, 10, 20, 30, 50, 75, 100, 138. Predictions: A(all 138) − A(5) has a 95%
  bootstrap interval above 0; and the smallest k at which A reaches 90% of its largest value over these k is 20 or
  more.
- **F4, the games' tasks.** A_game tasks(150) is above ten times chance, permutation p < .001.
- **F5, a fixed point seen through noise.** The classical true-score model predicts identification from second
  moments alone. For each of the four sets: Σ is the correlation matrix of the time-1 profiles of the 372; C is the
  cross-session covariance of the 150 (x and y), made symmetric, its negative eigenvalues set to 0, and shrunk where
  needed so that Σ − C has none. Simulated people have a true part t ~ N(0, C) and two sessions t + e, e ~ N(0, Σ −
  C) independently; they are prepared and identified exactly as the real ones, 200 simulated samples of 150. The
  prediction: over the 4 sets × 7 gallery sizes (28 points), predicted and observed A(N) correlate above .95, and
  their mean absolute difference is under 5 percentage points.

## 5. Named now, reported as exploratory

- **How many people.** From F5's model, the gallery size at which half are identified (N50), and log2 N50 as the
  bits of a person a set carries. Past N = 522 this is the model's extrapolation, never an observation, and is said
  so wherever it is shown. Computed per probe from the model's same-person and different-person similarity
  distributions (Fisher z, normal tails).
- Each task alone (tasks with two or more variables), and each task left out of the deeds.
- Deeds and words together.
- Similarity weighted by reliability (ρ/(1 − ρ) per variable, ρ from the other half of the 150, cross-fitted).

## 6. What would count against the product

- F1 or F4 failing: the tasks do not tell people apart months later, and games made from them cannot be the
  sense organ the product needs.
- F2 or F3 failing: five numbers do as well as many, and "a point in many dimensions" adds nothing over traits here.
- F5 failing: a fixed point plus noise does not explain how people are told apart (they change between sessions in
  ways it does not see). That would be worth knowing either way.

## 7. Limits stated now

- These are laboratory tasks of several minutes each, done online by MTurk adults. The games are two-minute
  versions; nothing here measures the games themselves.
- 150 people. Anything beyond a gallery of 522 is a model's extrapolation.
- No game of the "other people" family has a task in these data.
