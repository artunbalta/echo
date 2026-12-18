# ECHO / Village replies

## What the game predicts

Before a player answers a resident, can a short history of that player's decisions improve the probability assigned to their next reply? In this activity the predicted event is a choice to take on a cost. The score has no interpretation as a percentage of a person understood.

A fishing net needs a knot now and might need mending until sundown. Helping with the knot and leaving before dark are compatible choices. The distinction matters for a model that tries to learn when someone will help. Work on conditional behaviour by [Shoda, Mischel and Wright](https://pubmed.ncbi.nlm.nih.gov/7965613/) motivates keeping the situation in the model. The choice of these three situations is a design hypothesis. The paper does not validate the categories or this game.

The model is deliberately small enough to inspect after every choice. This follows the distinction between a representation of play and its use in the game in [Bakkes, Spronck and van Lankveld](https://research-portal.uu.nl/en/publications/player-behavioural-modelling-for-video-games/). An optional delegation plays out the reply in dialogue. The resident's next line depends on what the player or Echo just said. These are authored interactions. No physical labour or transfer of inventory is inferred from a line of dialogue.

## The observation boundary

1. A player opens a note or chooses a conversation with a resident. Each of three stories has two turns. Both routes share the same six turns. A conversation can continue by letter.
2. A snapshot is made when each question opens. It contains the probability, the comparison forecast, the context, the amount of evidence and the directional prediction if any. The reply has no role in this computation. The snapshot stays in memory. It is not a cryptographic commitment.
3. The player sees the predictions only after answering. The estimate for another similar situation can then change. Showing this feedback may influence future choices. An independent evaluation needs a group that receives no feedback until the end.
4. A direct choice updates the model. A delegated choice influences dialogue but supplies neither an observation nor a test. Leaving or reading a note produces no inferred refusal. Tied forecasts make no directional prediction. The first unseeded choice has no earlier evidence and does not enter the error estimate.
5. The player can exclude a reply from future learning. Future forecasts replay the retained sequence, including the changing model weights. The old test remains in the displayed historical score. Forgetting the visit resets this activity, including the imported history. It does not erase a separately saved ferry game.

These rules apply to the private reply activity only. It runs in the current tab without a player identifier, storage write, service call or upload of replies. Four ferry answers can be brought in only by a separate opt-in when available. The other village systems for saved encounters, voice, research consent and the pilot remain separate. The preview clock pauses while the dialogue is open.

Prediction can change what it measures. The distinction between direct and delegated actions follows the problem described by [Perdomo et al.](https://proceedings.mlr.press/v119/perdomo20a.html) and [Oesterheld et al.](https://proceedings.mlr.press/v216/oesterheld23a.html). Excluding delegated choices removes direct self-training. It cannot remove selection bias if people delegate the hardest cases. The correction controls implement a design recommendation consistent with [Amershi et al.](https://www.microsoft.com/en-us/research/publication/guidelines-for-human-ai-interaction/) and the control manipulation studied by [Dietvorst, Simmons and Massey](https://doi.org/10.1287/mnsc.2016.2643). Their results cannot establish that people will prefer this interface.

## How a forecast is made

Let y = 1 mean accepting the cost. The underlying choice ID is 0 for that answer, whichever way the buttons are ordered. Let w be 1 for a direct reply and ½ for an imported ferry answer. A smoothed frequency is

    q = (1 + Σ w y) / (2 + Σ w).

Four candidate probabilities are available at every turn.

| Candidate | Evidence | Starting weight |
| --- | --- | ---: |
| Even odds | Always ½ | 0.15 |
| Overall frequency | All retained replies | 0.25 |
| Same cost | Quick favour, delay or personal sacrifice, considered separately | 0.40 |
| Recent replies | Each earlier observation receives an additional factor of 0.6 per intervening step, with the most recent at full weight | 0.20 |

The ferry sequence is mapped to quick favour, delay, personal sacrifice and delay. It initializes the frequencies only. It contributes no scored guesses or expert selection evidence. An imported answer has half the mass of a local one. This is a conservative design choice, not an estimated transfer rate.

The mixture probability is p = Σ aᵢ qᵢ. After observing a direct answer, each candidate weight aᵢ is multiplied by qᵢ for a positive outcome and by 1 − qᵢ otherwise. The weights are then normalized. This is a finite sequential mixture, motivated by [Hoeting et al.](https://sites.stat.washington.edu/www/research/online/hoeting1999.pdf) and [Hutter](https://arxiv.org/abs/cs/0301014). The starting weights, discount and category boundaries are explicit assumptions. No guarantee that these candidates contain the true process is made.

The context order in this release is quick, delay, personal, quick, delay, personal. At the first turn a refusal moves the same-context prediction from 50% to about 36%. The corresponding prediction for another cost is about 43%. Without further evidence, delegating the next reply leaves both values unchanged. Each estimate can be inspected by excluding a previous answer. A change after exclusion is a calculation under a changed input, never a causal explanation of the player's motives.

## What the numbers mean

The order of evaluation follows [Dawid's prequential approach](https://rss.onlinelibrary.wiley.com/doi/10.2307/2981683). For each eligible direct reply, the Brier loss is (p − y)². The interface shows the mean, where smaller is better, alongside the pooled-frequency rule evaluated at the very same turns and the constant ½ forecast. [Gneiting and Raftery](https://sites.stat.washington.edu/raftery/Research/PDF/Gneiting2007jasa.pdf) describe why proper scoring rules reward good probability estimates. The simple matched count in the header is descriptive. It omits ties, unlike the probability loss.

### Reproducible synthetic checks

Run `node --import tsx tests/replay/visit.mts` from `apps/web`. There are no player observations in this table. It enumerates binary replies, uses no ferry history and evaluates turns two through six. A repeat-last baseline assigns probability ⅔ to repeating the previous response.

| Constructed sequence | Even | Overall | Same cost | Repeat last | Echo |
| --- | ---: | ---: | ---: | ---: | ---: |
| Always accept or always decline | .2500 | .0524 | .1667 | .1111 | .1039 |
| Different by cost, identical on repetition | .2500 | .2950 | .1667 | .3333 | .2200 |
| All three answers reverse halfway through | .2500 | .3169 | .3667 | .1778 | .2959 |
| All 64 sequences equally likely | .2500 | .2785 | .2667 | .2778 | .2623 |

The mixture reduces error relative to the pooled rule for the cost-dependent example. The simple pooled rule wins for constant choices. A sudden reversal defeats the mixture, and under independent fair choices every adaptive candidate loses to even odds. These checks identify failure modes. They supply no field accuracy estimate.

## A test with players

Before recruiting, freeze the dialogue text, version, rules and primary comparison. Use a separately consented evaluation. Keep the private game free of study logging. The study should use additional equivalent scenes so that each cost occurs across multiple stories and positions. Otherwise cost, the resident, the narrative and presentation order are confounded.

* Randomize story order by pair and balance which response is shown first. Keep a second set of new stories for a return visit. Split development and confirmation by participant. Compare a player's forecasts with a history shuffled between players with the same opportunities. This is a test of personalization beyond an easy question.
* For the primary comparison, withhold prediction feedback and delegation until the direct-choice block ends. For an independent feedback arm, allow both and report coverage, opt-in, exclusions, dropout and delegation by scene. Compare imported and unseeded paths separately. Never classify silence or disappearance as a negative answer.
* Compute the mean paired Brier difference per returning player against a scene-only model fitted on development participants. Average those differences equally across players. Report a participant-level bootstrap interval, paired differences against the simpler baselines above, and sensitivity to excluding whole stories. Lock a minimum useful improvement and power the sample on participant-level variability from a separate pilot. Keep the confirmation sample hidden until the plan is frozen.
* Report calibration only across enough independent players, with uncertainty. A per-person reliability diagram with five guesses would imply unjustified precision. See [Vaicenavicius et al.](https://proceedings.mlr.press/v89/vaicenavicius19a) on the distinct questions a calibration measure can answer. The claim about generalization requires fresh observations as discussed by [Yarkoni and Westfall](https://pmc.ncbi.nlm.nih.gov/articles/PMC6603289/).
* Treat a next-day benefit over the scene-only and shuffled-history controls as the key test. If it fails, report that result and keep the feature framed as a prediction game. Trust, enjoyment, perceived recognition and actual forecasting improvement are different outcomes.

The current release does not run this study or collect responses for it.
