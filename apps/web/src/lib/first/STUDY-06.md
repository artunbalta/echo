# Village Letters · Study 06

New sessions use `letters-6`, `letters-6-research` and `echo.village.blind.6`. Study 05 has its own archive. The five neural models, calibration weights, fixed first choice, observations, statistical controls and loss definitions are documented in [Study 05](STUDY-05.md). Group timing, consent and matching rules continue unchanged.

## Why a follow-up was needed

On a new [Study 05](STUDY-05.md) sample, the average squared error of the first twelve decisions fell by 1.68% relative to V4. Excluding strict alternation and the two deterministic button policies reversed the effect. On the remaining 25 profiles, error increased by 0.44%. These three strategies are useful tests of the engine but are a weak basis for an inference about personal preferences.

For immediate forecasts we recalibrated the prior mixture of the same learned components. We gave sustained changes and weak evidence more weight relative to serial repetition. The odds still update from the observed history at each choice. We selected a single set of eight prior weights on the original development simulation, considering the full scripted mean, the 25-profile sensitivity analysis and the continuous mixture. No profile identifier, display position or future label enters a prediction. None of the archived observations were rewritten.

The separate held-out forecasts use distances 13–18 and 7–12 at the two early checkpoints. After 18 decisions the full calibration head takes over. The immediate-prior adjustment therefore leaves all three sealed blocks unchanged to floating-point precision. In particular, the six-profile recovery after 18 replies belongs to Study 05. This follow-up addresses what happens during play.

## Assessment

Replay every earlier sample and add a fresh draw after fixing the adjustment. Treat the preceding four samples as development or regression checks. This is a sensitivity analysis on synthetic behaviour. It provides no evidence about unobserved people. Compare Brier loss with V4, the starting release for this revision, and also with the intermediate V5. A change in the mean is compatible with individual regressions. Report the full mean and the sensitivity subset together.

Run from apps/web, using the V4 and V2 checkout locations from [Study 05](STUDY-05.md). The first script includes all 28 profiles. To compute the 25-profile sensitivity statistic, discard only the rows labelled `alternating`, `first button` and `second button`, then average each remaining first6 or first12 column with equal weights. Retain every row for the primary scripted mean.

```sh
D=$(mktemp -d)
node --import tsx scripts/virtualPlayers.mts 1024 30414197 --export "$D" > "$D/profiles.json"
node --import tsx scripts/compareMixed.mts "$V4" 354920753 8192 --export "$D" > "$D/continuous.json"
node --import tsx scripts/enumerateLetters.mts "$V2" "$D/v2"
node --import tsx scripts/enumerateLetters.mts "$V4" "$D/v4"
node --import tsx scripts/enumerateLetters.mts . "$D/v6"
python3 scripts/expectedLetters.py "$D/v2" "$D/v4" "$D/v6"
```
