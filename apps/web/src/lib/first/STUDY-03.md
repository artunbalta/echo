# Village Letters · Study 03

For new runs see [Study 04](STUDY-04.md). Study 03 uses letters-3, letters-3-research and echo.village.blind.3. New groups, archived Study 01 records and archived Study 02 records are kept separate. A group link is a participant link. Do not publish the dashboard key. The fixed 14-day window, second permission for matching, missing-outcome analysis, six held-out items and four predeclared comparisons follow [Study 02](STUDY-02.md). Keep the deployed build fixed for a group. Withdrawals and deletion are unchanged.

## Forecasts before answers

After three observed notes, three small neural networks map 38 history and query features through 48 and 32 SiLU units to a probability. Each model was trained on different mixtures of synthetic decision processes. Query features contain the known request type, topic and horizon. There is no profile ID, benchmark seed, future reply, raw text, item ID or button position. These models use up to 24 retained personal replies. The online network still updates locally on player decisions and can use recent village activity. Ignored events and handoffs cannot train it.

At the 6, 12 and 18 checkpoints every forecast targets the same final six notes. The training simulator integrates hidden binary transitions before computing its soft targets. The per-player online component still marginalises the possible traces of the six hidden replies. Frozen predictions never use the actual hidden replies for training.

The context networks have weights 0.2, 0.4 and 0.4. The result shrinks toward a shared versus by-cost estimate using the relative marginal likelihood of the observed sequence under uniform Bernoulli priors. The strength falls when recent replies diverge from the longer record or the network strongly disagrees with the estimate. See contextNet.ts. After the cold start, 3% of the final forecast preserves the non-neural fallback. Within the neural portion, the online contribution is 1.5% for letters alone and 18% after scored object choices. The activity-trace comparison toggles only the online trace. Both variants see the observed note history. For object menus the original local policy still learns directly. These constants are engineering choices. They were tuned on synthetic data.

The noNetworks comparison removes both neural branches and renormalises the remaining forecasts. The mixed simulation also replaces both branches with the statistical anchor at the same weights. This second control helps separate the contribution of the learned predictors from the rate estimate. Neither comparison establishes a causal effect on human behaviour.

## Village readiness

The HUD shows the active task and a risk line. Readiness counts only unique top predictions recorded before a genuine choice. Ties provide context but cannot count as hits. Completing an animation, choosing from a single option and time spent standing still cannot earn readiness. A sustained movement bout has at most one pace trial. Object evidence groups by the offered menu, independent of which option won. Device memory for activities is opt-in. Synthetic actions, rehearsals and delegated replies earn no credit.

The shared standing rule checks a one-sided Wilson lower bound, minimum count, recent accuracy, calibration and any server vetoes. Below the minimum count, evidence is capped in proportion to the number of calls. Below-threshold rounding never displays a pass. Device-only tasks use 6 calls and 60% for low stakes, 10 and 70% for medium stakes, 16 and 80% for high stakes including choosing a topic. Room speech requires separate permission, server evidence, 30 calls and 85% before any veto. These are decision rules, not a percentage of a person's identity or a confidence guarantee over repeated looks.

A passing record still requires a clear current prediction and an eligible action. The player requests an object handoff or a scripted topic choice. A note handoff can be authorised for one cost in the current conversation. Inventory transfers, speech in rooms and server authority cannot be unlocked by local scores. Guest demonstrations do not change the shared world. The research test stays blind during its questions.

## Reproduce

Use the source in apps/web. The three training runs use Python and PyTorch 2.5.1 on CPU, a batch of 1,536 and independent random initialisations. Each runs 20,000 batches. To regenerate the weight artifact, combine the three files in population order in a JSON array. Tiny floating-point differences across machines are possible.

```sh
for i in 0 1 2
do
  python3 scripts/trainContexts.py "$i" 20000 "/tmp/context-$i.json"
done
python3 -c 'import json; print(json.dumps([json.load(open("/tmp/context-%d.json" % i)) for i in range(3)],separators=(",",":")))' > /tmp/contextWeights.json
node --import tsx scripts/virtualPlayers.mts 1536 706491827 > /tmp/regression.json
node --import tsx scripts/virtualPlayers.mts 512 314159626 > /tmp/replication.json
python3 scripts/validateLetters.py /tmp/regression.json
node --import tsx scripts/compareMixed.mts /path/to/study02/apps/web 1872706367 8192
node --import tsx scripts/compareMixed.mts /path/to/study02/apps/web 314159626 8192
```

Study 02 is commit cbc7e4668d90ab58c910b92a22345201ba2f9403. The original 28-profile and mixed data are development regression tests. The replication seed was run after freezing the model. This tests new random draws from the same artificial families, not new human participants. Keep both results. Profile averages give each scripted behaviour equal weight. Report the six test items per session as a single mean Brier loss. The paired Monte Carlo standard errors describe variability under the specified simulator only.
