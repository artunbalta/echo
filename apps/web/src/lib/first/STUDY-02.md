# Village Letters · Study 02

New sessions use [Study 05](STUDY-05.md). This file describes the previous version. The solo protocol is unchanged in length. The online analysis uses letters-2 and the optional offline format uses echo.village.blind.2. Keep earlier reports separate. No real-player benefit is established by this release.

## Run a group

The public path is /playtest/study. Use the owner dashboard to open a new group if a dated study is needed. Creating a group sets a server timestamp and a fixed 14-day closing time and generates a different participant link. Nothing is sent automatically. Dates cannot be reset by refreshing. Late starts and unrecognized group IDs remain outside the group. Never give out the owner key.

Before the first invitation, record the deployed commit, link, planned recruitment channels and eligibility. Keep this model, instruction language, prompt order, controls and population definition fixed. Ask new adult English readers to play on their own once. Do not expose them to the in-game notes first. Keep a separate invitation count. The software counts runs, not verified individuals. Its consented data cannot establish the proportion of all visitors who start or complete. A voluntary link cannot prevent repeat visits, dishonest histories or participation selection.

The fixed window counts consented starts first received at zero decisions, with all six test replies received before close for a complete run. A late first upload, sharing after play and reports from other versions are displayed separately. A stop or an incomplete report is excluded from the paired means and included in the visible missingness bound. Withdrawal removes the entire record. Each shared record expires 30 days after its first accepted upload. Save the aggregate after closing and before the first expiry. Aggregates saved by the owner are separate copies. Handle changes from withdrawals explicitly. The public convenience sample remains exploratory. There is no public preregistration, unique identity check or signed client attestation.

## Forecasting

The game records each forecast before the reply. Three balanced six-item blocks of direct choices are followed by six unseen requests at fixed slots. Both positions of agreement occur once for each cost within each block. All six forecasts freeze at each of 6, 12 and 18. No test reply is available during these fits. A suffix-only model is trained from scratch on the last six of the eighteen, with the actual slots retained. The two network contributions can also be removed at prediction time, with remaining weights renormalized. The no-trace control instead trains a second neural policy without recent activity. These questions differ.

For stories, the first two forecasts use the village prior. Later, the prior retains mass 0.14. Nine further forecasts cover even odds, cost, topic, cost paired with topic, first-order transitions, decayed recent choices, overall smoothed frequency, and neural policies with and without recent activity. Binary counts receive symmetric pseudocounts. Evidence accumulates discounted pre-choice log probabilities, with discount 0.985. Expert weights use a tempered exponential update (0.9), a 1.5% reset toward initial weights and a reduction when the network trails the strongest non-neural expert on prior observations. See letterPolicy.ts for exact constants. All experts still train. Stored historical forecasts do not change. These are design choices, not estimates from human data.

The transition model integrates over earlier hypothetical answers in the block. The neural policy branches its transient state along all 63 prefixes of lengths zero through five. Path probabilities sum to one at each horizon. Neural weights and the evidence gate stay fixed. This procedure uses the same question order for every frozen model, including early forecasts. It cannot foresee a change at the first hidden response without a signal. There is no downstream reward in this supervised prediction task.

## Estimands

Use the mean squared probability error (Brier loss) on the same six test replies. Subtract the later loss from the reference loss. Each run contributes one paired difference. Positive values favour Echo at 18. Report mean loss at all three checkpoints, not just the best. The first 18 prequential log losses measure a different task. The primary comparison is 6 versus 18. The three planned controls are frequency at 18 versus Echo, swapping players, and swapping after centring.

The last two controls require separate permission at the start. After all replies the player may contribute six derived numbers, the acceptance rates and mean probabilities over two replies for each of three costs. Rates can identify choices. Participants are told this before agreeing. The primary sample includes participants who declined matching. Never treat this opt-in subset as representative of everyone.

For each cost let p_i be person i’s mean predicted probability and y_i their observed acceptance rate. Average the excess squared error from exchanging forecasts over all ordered pairs of distinct runs. It equals twice the sample covariance of p and y. Average over the three costs. For the pattern check first subtract each person’s three-cost mean from each of their vectors. This tests alignment beyond a general agreement tendency. It measures three request categories, not recovery of identity, personality or real-world behaviour. Fixed items and order can also produce apparent patterns. An additional descriptive reference uses the other players’ rates with one pseudocount per outcome. It is not a separately trained population model.

For paired differences use Student intervals on the player mean. For swaps recompute after deleting one player at a time and estimate variance with the jackknife, multiplying the sum of squared deviations of leave-one-out estimates by (n−1)/n. Do not count pairs or letters as independent observations. Four two-sided 98.75% intervals use a Bonferroni family budget of 5%. This is an approximate procedure under independent sampling. No repeated testing declaration is supported. Intervals can be unreliable for small, dependent or highly discrete samples. The interface labels all estimates descriptive while a window is open, suppresses directional labels below 30 or with zero estimated variability, and stops issuing labels once expiry begins.

An improvement claim needs the lower adjusted endpoint above zero in an independently collected closed sample. Report the estimate and interval. For practical superiority over 0.010 require the lower bound above 0.010. The planning estimate instead targets 90% power against zero at a true difference of 0.010, with no dropout allowance. It is approximate beyond 501 complete players. A positive 6-to-18 contrast alone cannot establish a monotonic curve, a neural benefit or user-specific alignment. Recheck on independent participants and different items before generalizing.

Include the observed sign counts with a rounding tolerance of 0.000001, the range of six leave-one-letter-out gains, and the bounds from assigning every missing difference −1 or +1 among visible shared starts. These sensitivity checks cannot address unobserved private or withdrawn sessions.

## Reproduce

From apps/web run the following commands with a clean tree.

```sh
node --import tsx --test tests/studyEvidence.test.mts tests/blindStudy.test.mts tests/liveResearch.test.mts tests/learning.test.mts
node --import tsx scripts/virtualPlayers.mts 1536 706491827 > /tmp/letters-synthetic.json
python3 scripts/validateLetters.py /tmp/letters-synthetic.json
```

The last command uses NumPy and SciPy. Compare numeric results without the elapsed-time field. The release exercise uses 28 equally weighted, artificial policies with 1,536 sessions each. The distribution is deliberately artificial. Neither the seeds nor these policies represent human prevalence. Regression tests include a complete enumeration of all 64 held-out answer patterns for fixed prefixes. A separate null simulation tests the interval machinery under specific synthetic assumptions. It is not a guarantee for other distributions.

For the scoring rationale see [Gneiting and Raftery](https://sites.stat.washington.edu/raftery/Research/PDF/Gneiting2007jasa.pdf). The [NIST paired observations guide](https://www.itl.nist.gov/div898/handbook/prc/section3/prc311.htm), [NIST simultaneous intervals](https://www.itl.nist.gov/div898/handbook/prc/section4/prc473.htm) and [Miller’s jackknife review](https://www.math.ntu.edu.tw/~hchen/teaching/LargeSample/references/Miller74jackknife.pdf) give the statistical background.
