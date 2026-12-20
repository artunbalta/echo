# Village Letters · Study 04

Study 04 uses `letters-4`, `letters-4-research` and `echo.village.blind.4`. Start a fresh session for a new participant. Keep each earlier version in its own archive and keep the model fixed within each study group. The research question, ordering, 14-day group window, separate consent for matching, missing-outcome bounds and four predeclared comparisons continue from [Study 02](STUDY-02.md). Nothing on the invitation list is a study observation.

## Two questions about the first twelve decisions

1. How well does Echo predict the very next choice? Each observed outcome is scored against its own forecast made before the choice. Average the squared probability errors over the first six or first twelve. Both averages include the initial neutral forecast. They overlap.
2. How well can the same player’s final six choices be predicted after seeing six, twelve or eighteen choices? Evaluate every frozen prediction on the identical six outcomes at positions 19 through 24. The primary study contrast remains the per-player Brier loss at six minus the loss at eighteen. The middle checkpoint and next-choice averages are diagnostics.

Each player has equal weight. The 28 scripted policies get equal weight in the scripted mean. The continuous mixed simulation is separate from the scripted profile named `mixed`. Scores measure probabilistic forecasts of binary choices. More familiarity with a person outside the game cannot be inferred. A negative learning contrast can be correct when preferences reverse.

## What changed

The prior long-range forecast sent a horizon of 1–6 to the context networks at every checkpoint. At the first checkpoint this treats a possible change over twelve intervening decisions as if it were immediate. For example a run of refusals may be stable, or may precede warming to the villagers. The new context networks receive horizons of 13–18, 7–12 and 1–6. The auxiliary online policy still averages over possible traces within the six-item block. The intervening replies are never supplied to the earlier forecast. The reference model is unchanged.

The first real choice starts with the existing village prior. For one through five observed replies a small 34-input model reads only the recorded sequence, agreement with the query’s topic and cost, and a few summary statistics. Its training sample includes people who diversify when returning to a similar decision. This model never sees a button position. At six replies it hands off to an ensemble of three 66-input networks. Each estimates smooth preferences, episodic alternatives and their relative plausibility. A learned gate combines the two neural estimates with seven alternatives based on rates, topics, recency, persistence and alternation. It is a single shared policy. It receives no player ID, simulated profile, seed, test label or story identifier.

The short-horizon adjustments shrink weak evidence toward a neutral forecast, retain stable preferences, and allow large cost differences to influence the estimate. Their strengths and the adjustments for forecast distance are engineering settings selected on development simulations. They have no interpretation as human confidence. The online network, offline context component and fallback retain the Study 03 mixing proportions. The player’s online state updates locally. Only synthetic decisions were used for offline fitting. The readiness rules are independent of any new benchmark score.

## Evaluation

The original regression seeds and the former Study 03 replication sample are development data. The new sample uses new random draws from the same synthetic families. It checks sensitivity to Monte Carlo noise. It does not test new human participants or new behaviour families. Results from the original profiles informed engineering choices. Keep both wins and regressions in the report.

For the mixed comparison, `change` is the earlier release’s squared error minus the current error on the same player, with a paired Monte Carlo standard error. `net` removes both neural paths and renormalises the rest. `vsReplacement` substitutes the statistical anchor at the same weights. Each addresses a different question. The optional oracle knows latent preferences and preceding hidden replies and is inaccessible in play. It is an illustrative reference only.

## Reproduction

Run from apps/web with PyTorch 2.5.1 on CPU. The Python commands below overwrite the three local weight files. Use a scratch checkout to compare the generated weights. The runtime needs only the saved parameters. Tiny numerical differences across machines are possible.

```sh
for k in 0 1 2
do
  python3 scripts/trainContexts.py "$k" 20000 "/tmp/context-$k.json"
done
python3 -c 'import json; print(json.dumps([json.load(open("/tmp/context-%d.json" % i)) for i in range(3)], separators=(",",":")))' > src/lib/knowable/contextWeights.json
python3 scripts/fitGate.py 14500 src/lib/knowable/gateWeights.json
python3 scripts/trainOpening.py src/lib/knowable/openingWeights.json
node --import tsx scripts/virtualPlayers.mts 1536 706491827 > /tmp/regression.json
node --import tsx scripts/virtualPlayers.mts 512 314159626 > /tmp/replication.json
node --import tsx scripts/virtualPlayers.mts 1024 861402957 > /tmp/fresh.json
python3 scripts/validateLetters.py /tmp/regression.json
for seed in 1872706367 314159626 861402957
do
  node --import tsx scripts/compareMixed.mts /path/to/study03/apps/web "$seed" 8192
done
```

The earlier checkouts use commits `5e14151f7632bb1e21cdca5ed4b4ab345e82633c`, `cbc7e4668d90ab58c910b92a22345201ba2f9403` and `49e916870dced2af652c7372eb0004e539bc3008`. Use the same seeds and counts. The 12-reply checkpoint first appeared in Study 02.
