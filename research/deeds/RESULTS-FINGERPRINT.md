# Results: is a person told apart by what they do? (Self-Regulation Ontology, retest)

*Registered in `PREREG-FINGERPRINT.md` (022aa0d) before any profile comparison was computed. Run with
`run_fingerprint.py` (→ `runs/fingerprint-results.json`, 18 s). The checks in the last section were chosen after
seeing those results and are not registered (`explore_fingerprint.py` → `runs/fingerprint-explore.json`).*

## In one paragraph

People are told apart by what they do. Their retest profile is compared with every time-1 profile, 111 days
earlier on average, and must be strictly the most similar to be counted. On that test the 138 task measures pick
out 55% of 150 people (chance 0.7%) and 40% of all 522 (chance 0.2%). The five traits of a ten-item personality
form pick out 27% and 11%. The measures of the ten tasks Forenod's games are made from pick out 29% and 15%: 43 and
80 times chance. Five numbers are not enough. With the first five directions of the task measures about 11% are
picked out; with thirty, 49%; with all of them, 55%.

Two things went against expectation. The survey scales, people's words about themselves, pick out more: 91% and
89%. And the oldest model of a person, a fixed point seen through noise, failed its registered test. The
registered model ended up with lower reliabilities than the data, so the test could not tell whether that model
is wrong.

## The registered predictions

| | Prediction | Result | Verdict |
|---|---|---|---|
| F1 | A_deeds(150) above ten times chance (6.7%), permutation p < .001 | 55.3%; p = 1/1001 | **held** |
| F2 | A_deeds(150) > A_five traits(150), paired 95% interval above 0 | +28.7 points [17.3, 41.3] | **held** |
| F3a | A(all 138 components) − A(5): 95% interval above 0 | −12.0 points [−24.0, −10.0] | **failed** |
| F3b | the smallest k reaching 90% of the best A is 20 or more | k = 50 | **held** |
| F4 | A_game tasks(150) above ten times chance, permutation p < .001 | 28.7%; p = 1/1001 | **held** |
| F5 | true-score model: r > .95 and mean absolute difference < 5 points over 28 points | r = .94; 13.3 points | **failed** |

### The four sets

| Set | Variables | A(2) | A(10) | A(50) | A(150) | 95% interval* | A(522) | Median rank of own (of 150) |
|---|---|---|---|---|---|---|---|---|
| deeds (tasks) | 138 | 98.3% | 89.3% | 71.8% | 55.3% | 53.3–71.3 | 40.0% | 1 |
| words (surveys) | 66 | 99.2% | 96.3% | 92.7% | 90.7% | 86.7–96.0 | 88.7% | 1 |
| five traits (TIPI) | 5 | 93.0% | 69.8% | 42.6% | 26.7% | 24.7–41.3 | 11.3% | 4 |
| game tasks | 46 | 90.5% | 65.3% | 39.9% | 28.7% | 24.7–40.7 | 15.3% | 5 |

\*As registered, the bootstrap draws people with replacement and the gallery is the people drawn. A drawn sample
holds about 95 different people, so its galleries are smaller than 150 and its A higher; the interval therefore
sits above the point estimate. With the gallery fixed at 150 and only the probes drawn (not registered), the
intervals are 47.3–63.3 (deeds), 86.0–95.3 (words), 20.0–34.0 (five traits) and 21.3–36.7 (game tasks).

The exact expectation of the random galleries (`A_exact`) matches the 200 registered draws to within 0.5 points
everywhere. The mean correlation of a person's two profiles is .37 (deeds), .76 (words), .80 (five traits) and .41
(game tasks); between two different people it is 0.00 in every set.

### F3: how many directions

The task measures' principal components were fitted on the 372 people never retested. Each was divided by its
standard deviation there, as registered:

| k | 1 | 2 | 3 | 5 | 10 | 20 | 30 | 50 | 75 | 100 | 138 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A(150), registered (Pearson) | 0 | 0 | 5.3 | 12.0 | 26.0 | 25.3 | 32.7 | 38.7 | 36.0 | 36.7 | 0.0 |
| A(150), distance (not registered) | 2.0 | 8.0 | 13.3 | 21.3 | 28.7 | 23.3 | 30.0 | 30.7 | 28.7 | 26.0 | 1.3 |
| variance explained in the 372 | 10% | 16% | 20% | 27% | 37% | 52% | 63% | 79% | 91% | 97% | 100% |

F3a failed for a reason the registration did not foresee. Some task measures are exact combinations of others:
Kirby's overall share of patient choices is the mean of its three amounts. So the 372's covariance has a direction
with variance 7 × 10⁻¹⁶. Dividing by its standard deviation turns rounding error into the largest number in every
profile, and with all 138 components nobody is identified. F3b held under the registered rule. Under Euclidean
distance, nine tenths of the best is reached by k = 10. The claim that it takes 20 or more directions therefore
depends on the rule. Without the division (last section), thirty directions give 49 of the 55 points.

### F5: a fixed point seen through noise

Predicted A(150) against seen: deeds 32.9% vs 55.3%, words 58.2% vs 90.7%, five traits 15.6% vs 26.7%, game tasks
20.9% vs 28.7%. The model under-predicts everywhere.

The reason is in its construction, not in people. The registered recipe takes the cross-session covariance of 150
people as the true part. It sets its negative eigenvalues to 0 and cuts it wherever it exceeds the whole (Σ, from
the 372). With 66–138 variables and 150 people, that covariance is noisy enough to exceed Σ in many directions:
19 for words, 33 for deeds. The cutting removes real variance with the noise. The model's per-variable reliability
falls to .27 (deeds; the data's is .37) and .56 (words; the data's is .78). Its people's two profiles correlate
.28 and .54, where real people's correlate .37 and .76. The model's people are noisier than real people, and so
are told apart less. The spread of similarities between different people is the same in model and data (SD
.14 vs .13 for deeds). Whether a fixed point plus noise explains identification remains open. Testing it needs a
better estimate of the true part, or more people retested.

## After the results, not registered

**How many stable directions does a person have?** Each principal component was fitted on the 372 never retested,
so nothing is fitted on the people it is judged on. A component counts as stable if its order of people holds
across the 111 days:

| Set | Components | retest r > .3 | > .5 | > .7 |
|---|---|---|---|---|
| deeds | 138 | 31 | 8 | 3 |
| words | 66 | 66 | 52 | 20 |
| five traits | 5 | 5 | 5 | 5 |
| game tasks | 46 | 16 | 4 | 1 |

**How many directions identification needs.** These are the same components, without the division:

| k | 3 | 5 | 10 | 20 | 30 | 50 | all |
|---|---|---|---|---|---|---|---|
| deeds | 6.0 | 11.3 | 28.0 | 40.7 | 48.7 | 52.0 | 54.7 |
| words | 6.0 | 41.3 | 78.0 | 86.7 | 89.3 | 90.7 | — |
| game tasks | 0.7 | 6.7 | 19.3 | 25.3 | 26.7 | — | — |

**How many people.** For each probe, a normal is fitted to the Fisher z of its rivals' similarities among the 522
and extended to galleries of any size. This is an extrapolation past 522, never an observation. It reproduces what
was seen at 150 (deeds 58.0% vs 55.3%; words 89.2% vs 90.7%) and at 522 (42.9% vs 40.0%; 84.0% vs 88.7%). The
gallery in which half are still picked out is about 281 people for deeds (8.1 bits), about 105,000 for words
(16.7 bits), 39 for the five traits (5.3 bits) and 26 for the game tasks (4.7 bits). F5's model gives 30, 100, 17
and 14. It under-predicts what was seen, so these are not used.

**Exploratory analyses named in the registration.**
- Deeds and words together: 92.7% of 150.
- Weighting by cross-fitted reliability (halves of 75): 63.3% weighted vs 64.7% plain. Weighting did not help.
- Every task alone picks out at most 4.7% of 150 (the Columbia card task, the Tower of London). The fingerprint is
  in the combination, not in any one task.
- Leaving out any one task costs at most 4 points (the attention network task).

**More tasks, found more often.** Chosen after these results. For k tasks drawn at random from the 37 (300
different sets at each k, or every set when there are fewer), how often each of the 150 is found again; the brackets
hold the middle 90% of the sets. The words are drawn the same way from their 22 questionnaires
(`explore_more_tasks.py`, `runs/fingerprint-more-tasks.json`).

| Tasks | 1 | 2 | 5 | 10 | 20 | 30 | 37 |
|---|---|---|---|---|---|---|---|
| deeds, among 150 | 1.5 | 4.5 | 11.3 [6.0, 18.0] | 22.2 [14.7, 30.7] | 38.4 [32.0, 46.7] | 49.6 [43.3, 55.3] | 55.3 |
| deeds, among 522 | 0.5 | 1.6 | 5.3 | 12.7 | 25.5 | 35.4 | 40.0 |

| Questionnaires | 1 | 2 | 4 | 8 | 15 | 22 |
|---|---|---|---|---|---|---|
| words, among 150 | 6.4 | 23.0 | 53.6 | 80.0 | 89.1 | 90.7 |

- On average each task adds about a point and a half. The gain falls, from about two points a task over the first
  ten to under one past thirty, but the curve has not flattened at 37. The words flatten near 90% after about
  fifteen questionnaires.
- The ten tasks the games are made from find 28.7%; ten of the 37 drawn at random find
  22.2% on average (14.7 to 30.7). They are no worse than the others.
- More of what somebody does finds them more often, as far as 37 tasks go. Where it would stop is not known: nothing
  past 37 is observed.

## What it means, and what it does not

- What people do carries a personal signature that lasts for months. It is far more than five traits carry, and
  it lives in many directions at once. This is the claim Forenod's model of a person rests on, here on 150 real
  people.
- What people say about themselves on long questionnaires carries more: 66 scales built from hundreds of items. The
  case for deeds is not that they beat words here. Deeds can be gathered while people play, without asking, and
  they keep adding up: here every task added found more people, to the last of the 37.
- The games are two-minute versions of these tasks. Nothing here measures the games themselves. A game's
  fingerprint has to be measured on the games, with people who play them twice.
- No task of the "other people" family is in these data.
