# Stage 7 · Personal forecasting in the village

See [Echo V8](VILLAGE-08.md) for optional area counts, resident contacts, response-time bands and the local comparison.

Open [Your Echo](https://echovirtualworld.com/parcel/84dcee5ffffffff#learning) and answer a note. The graph starts empty. The comparison is personal to a browser profile. Turning on memory saves the current visit locally and enables learning from subsequent solo activity. A guest slot is shared by anyone using that browser. A reset clears the local record including the blind test. The game provides no cross-device sync for this profile.

## 7.1 · Which decisions count

Each completed direct choice with a frozen menu enters an ordered local record. A story offers two replies. Village objects and conversation menus offer two to four options. The forecast is conditional on acting and on the available options. Seeing an object, declining to act, moving away or having no other feasible option supplies no target. Movement, map use and other single actions supply context. The action stream uses the existing debounce and completion rules in [Village replies](VILLAGE-REPLIES.md). A demonstration or a reply entrusted to Echo supplies no training label. The control for excluding evidence rebuilds future forecasts. It leaves measured scores and historical checkpoints intact.

A visit retains at most 96 story turns and 160 actions, capped at 32 per activity family. The order follows settlement. A slow server response can settle after an intervening event. The score still uses the distribution from the original offer. The learner replays events in settlement order. Corrections and evictions therefore affect future weights. The chart and running mean cover retained scored observations. Earlier versions' records can inform the prior but have no invented loss. An initial encounter means the situation was absent from eligible memory at forecast time. It can recur after eviction or erasure.

## 7.2 · Predict, score, update

[The event model](learning.ts) stores five distributions before learning the outcome. These are the served Echo prediction, the village rule, a smoothed frequency, and the networks with and without the activity trace. It also stores four mixing weights. The displayed loss is `−ln(p[chosen])` in nats. Even a 50/50 cold start receives this loss. Directional matches and the older story Brier score have different eligibility. Scores on menus with different sizes are hard to compare directly. Use the filters and paired baselines. Hidden forecasts are local UI state, without any guarantee against someone inspecting their own storage.

## 7.3 · Representation

Each player's [two networks](network.ts) start identically. Both represent the current situation, cost, topic and available actions using learned sparse input columns, a shared layer of 16 tanh units and separate output weights per action. A softmax over the current menu gives the probability of each option. Only one network also sees recent actions, their activity families, pace and earlier replies by cost. Trace values decay by a factor of 0.69 per subsequent event and expire below a small cutoff. A 16-dimensional activation describes a situation in this player's model. There is no population embedding or inferred personality score.

## 7.4 · Adaptation

Each eligible direct choice produces one cross-entropy gradient update per model. AdaGrad accumulates squared gradients separately for each weight. Replaying a retained prefix always starts from the same seeded weights. The implementation caches the resulting state until the visit changes. It runs locally with no inference request. The first two measured decisions per stream use the existing village rule. Then the weight on the adaptive prediction grows to 80%.

Two discounted log probability ratios control that prediction. One compares the trace network with the network trained without the trace. The other compares their blend against frequency. Each updates only after the observation. The ratio accumulator uses discount 0.93 and clips to ±6. A logistic transform bounds the weight at each split between 0.12 and 0.88. Frequency starts with one pseudo-observation per candidate, counting past stories together or actions on the same target type. The network sees the menu even when the frequency model has seen different options. These are design choices to test.

## 7.5 · Inspection

The Loss curve tab shows single-choice or cumulative historical losses. Selecting a point reveals its frozen probabilities, the mixture and the chosen option. The comparison with the second network uses all filtered choices. The live network panel instead evaluates the last eligible situation again with current weights and current context. Signed paths show terms in the actual forward calculation. They do not explain the player's motives.

CSV export occurs on request and can reveal choices. Use `chosen_index` to select from the pipe-separated probability vectors. The four component weights multiply `prior`, `frequency`, `network` and `network_no_trace` in that order. Their sum of products reproduces the Echo forecast for each option. The event id is local order, with gaps for unscored events or dropped rows. No free text or resident names are exported.

## 7.6 · Adaptive order

The first four pairs stay fixed. Each subsequent pair is drawn once per round from the remaining pairs. [The planner](visit.ts) ranks their first notes by the Jensen–Shannon divergence between the two networks plus 0.2 times the entropy of the served forecast. It preserves the follow-up and its branch across visits. This is a heuristic. More uncertainty need not indicate greater value for predicting a different question.

## 7.7 · Behaviour and blind comparison

The blended forecast drives delegated replies and the ranking of allowed demonstrations. Companion actions remain restricted by the existing safety and inventory rules. The private Meet Your Echo rehearsal may use the personal forecast. Public study scores and the research book remain separate.

After direct story replies 6 and 18, the model records predictions on [the same six unseen prompts](challenge.ts). Both checkpoints forecast before any test outcome. The player answers without seeing the two sets of predictions. The six answers never enter training, model selection or the live curve. At the end compare the paired mean losses for Echo, the trace network and frequency. The result is descriptive. Different recent context and other actions between checkpoints can contribute to a difference. Someone can have seen the prompts on another browser. Repeated assessment with fresh prompts needs a separate study.

## 7.8 · Diagnostics and next study

From `apps/web` run `node --import tsx --test tests/learning.test.mts` and `node --import tsx tests/learningBench.mts`. The latter is a deterministic synthetic diagnostic with 24 scripted runs per condition and 48 notes per run. Some rules repeat identical histories. The table contains no human data or uncertainty estimates. Lower mean loss is better.

| Scripted rule | Echo | Frequency | Network | Without trace | Network first 8 | Network last 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Constant | 0.0842 | 0.0811 | 0.0561 | 0.0768 | 0.2762 | 0.0054 |
| Depends on cost | 0.2177 | 0.6737 | 0.1714 | 0.1572 | 0.5737 | 0.0235 |
| Depends on previous gait | 0.3330 | 0.7096 | 0.1188 | 0.7546 | 0.4024 | 0.0466 |
| Reverses after 24 | 0.3211 | 0.7291 | 0.2238 | 0.4414 | 0.2762 | 0.0348 |
| Independent simulated coin | 0.7190 | 0.7151 | 0.7686 | 0.7444 | 0.8094 | 0.7839 |

The trace helps most when the script explicitly depends on it. It hurts relative to its control on the cost-only script. The served mixture loses to frequency on the constant and random scripts. Even the first-to-last window comparison can look favourable on a simulated coin. Evidence of personalization requires matched alternatives, unseen situations and independent participants. See [the proposed study and prior work](STAGE7-RESEARCH.md).
