# The last ferry · model 2

**Question.** Does knowing the earlier choices in this particular story improve the probability assigned to the next choice? One warm-up supplies evidence. The next three scenes each receive two predictions before their outcome. The return ticket is held apart. TR and EN use the same fixed scene order. Option 0 always means stopping to help.

### How a prediction changes

The coefficients in [model.ts](model.ts) are authored assumptions. No player data was used to fit them. Each of 27 hypotheses combines three independent values from −1, 0, +1 with prior probabilities ¼, ½, ¼ per axis. They represent willingness to stop, willingness to lose time, and willingness to accept physical effort or discomfort. These are model variables. No personality label is assigned to a player.

For a scene with coefficients (b, u, v, w), a hypothesis (r, t, e) gives probability **q = sigmoid(b + ur + vt + we)**. The cart and the ticket share time pressure. Rain and rowing share physical cost. The scene-only baseline averages q under the prior. For the personalized forecast, multiply each prior mass by q for each previous choice of option 0, or 1 − q for option 1, using that earlier scene's coefficients. Normalize these masses and average the new scene's q. No random sampling is needed.

All probabilities and the weighted standard deviation of q across hypotheses are sealed in basis points. The spread describes disagreement among assumptions. It does not establish calibration or a confidence interval. Option 0 wins at or above 5000 basis points. For an explanation, flip each earlier answer separately, keep all others fixed, and show the largest absolute change in the next probability. Earliest wins a tie. This describes sensitivity of a computation. A person's reasons remain unknown.

### Integrity and evaluation

- Inputs are the fixed scene and earlier answers. Self-predictions enter the SHA-256 commitment only. Guest guesses, IDs, language, timestamps and later outcomes never enter the model.
- New runs carry `model: 2`. The save container and invitation protocol stay at v1. Unversioned model saves finish with the original recency rule and hash format. Preserve existing coefficient tables and byte formats when adding versions. Local hash replay detects an inconsistent record. Someone controlling the browser could rebuild it.
- Call `intact` before opening and scoring. `pairedScore` reports mean binary Brier losses over the same three answers using y = 1 for option 0. Gain equals baseline loss minus personalized loss, so positive favors personalization. Keep losses and negative gains. Exclude incomplete runs, legacy saves, the return choice, self and friend comparisons. Report completion and opt-in rates separately.
- For the optional field export, rounding to 0.05 leaves only three possible gains across the 16 paths. A rounded zero can hide either sign. The highest bucket implies all four choices matched each other. Treat a shared score as potentially revealing.
- These choices are dependent and all concern helping at a cost. A usability sample cannot validate generalization. Before claiming predictive lift, freeze a fresh protocol with new items and a participant-level analysis, compare stronger baselines, track missingness and reserve an independent cohort.

From `apps/web`, run `node --import tsx --test tests/{model,voyage,friendDuel,field}.test.mts`. Coverage includes all paths, prior coherence, single-flip replay, tampering, legacy resumption and a losing example.
