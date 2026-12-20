# Village Letters · Study 07

New sessions use `letters-7`, `letters-7-research` and `echo.village.blind.7`. Prior versions retain their consent codes and archives. Keep one release per group. The primary hypothesis, timing, frozen six-item evaluation and consent rules from [Study 02](STUDY-02.md) and [Study 06](STUDY-06.md) remain in force.

## Immediate forecasts

A two-hidden-layer network estimates a correction to V6 from the same 65 contextual features and the previous neural estimate. At one through eleven retained replies, we cap the correction at 0.08 in either direction before mixing. The first blind forecast remains 0.5. Display position, profile, answer mask, story identifier and future choices never enter the correction. The three sealed blocks are unchanged. Checkpoints at 6 and 12 predict replies 19–24. The diagnostics below score immediate predictions over questions 1–6 or 1–12. The windows overlap.

The teacher minimises weighted Brier loss under group loss constraints. For each script, we integrate the probability of every 12-bit answer sequence. Summation over completions gives the probabilities of each prefix with either next answer. The continuous mixture uses scrambled Sobol integration over 524,288 simulated parameter vectors. For fixed dual weights the best unconstrained probability is the weighted probability of acceptance divided by the weighted mass of the observed prefix. We optimise the multipliers numerically, then distil the resulting targets. The fitting script checks the achieved constraints. The solver can stop at its iteration limit, so we claim no proof of optimality.

The simulated laws are training targets. The optimisation included constraints for all profiles and tighter ones for three near ties. The 28 scripts and continuous family are known even for fresh random seeds. The matched reference knows which generating process is in use and starts at 0.5. Its estimated error reduction over the non-neural control for the continuous mixture is 1.52% and 1.80% at the two windows. This comparison applies only under those assumptions.

## Results

On the original 8,192-player Study 06 mixed sample, dropping both neural branches while retaining the other relative weights gives the same control in both releases. The 12-choice reduction against this control moved from 1.19% to 1.25%. On a fresh 8,192-player draw the new reductions were 0.99% and 1.22%. Against V6 the fresh reductions were 0.028% and 0.064%. The first paired 95% interval for the absolute Brier difference includes zero. On 28,672 fresh scripted sessions the reductions relative to V6 were 0.022% and 0.034%. These are small effects.

The table gives expected percentage reductions in Brier loss relative to V2. Negative entries favour V2. The first six and twelve choices each had 12 deficits. All 24 shrank. Four crossed zero. No winning comparison switched to a loss. These are model expectations within the simulated laws. Individual draws can reverse small gains.

| Profile | V6 at 6 | V7 at 6 | V6 at 12 | V7 at 12 |
|---|---:|---:|---:|---:|
| Always yes | +5.849 | +3.781 | +5.020 | +1.714 |
| Always no | +15.839 | +13.597 | +10.941 | +7.972 |
| Usually yes | -0.051 | +0.025 | +0.459 | +0.454 |
| Usually no | +3.942 | +3.625 | +1.461 | +1.930 |
| Different base rates | +0.462 | +0.349 | -0.184 | -0.128 |
| Shared cost | +4.433 | +4.749 | +6.489 | +6.451 |
| Different cost | -2.412 | -2.347 | -1.719 | -1.669 |
| Opposite cost | -1.074 | -1.015 | +4.141 | +2.238 |
| Mild cost | -2.014 | -1.956 | -1.560 | -1.500 |
| Topic | +0.462 | +0.349 | -0.380 | -0.325 |
| Mixed | -1.586 | -1.524 | -1.305 | -1.220 |
| Warming | +3.623 | +3.246 | +1.225 | +1.043 |
| Fatigue | -0.062 | +0.025 | -0.066 | +0.044 |
| Switch at 12 | +3.729 | +3.343 | +1.987 | +1.987 |
| Switch at 18 | +3.729 | +3.343 | +1.987 | +1.987 |
| Alternating | +5.077 | +6.102 | +14.374 | +14.750 |
| Sticky | +3.809 | +3.210 | +1.458 | +0.062 |
| Late noise | +0.462 | +0.349 | -0.184 | -0.128 |
| Coin | -1.844 | -1.778 | -1.604 | -1.546 |
| First button | +2.184 | +3.208 | +14.103 | +15.813 |
| Second button | +2.184 | +3.208 | +14.103 | +15.813 |
| Position bias | -1.201 | -1.065 | -0.780 | -0.724 |
| Stochastic switches | -0.186 | -0.128 | -0.676 | -0.616 |
| Delayed fatigue | -0.051 | +0.025 | +0.459 | +0.454 |
| Topic exception | +0.462 | +0.349 | +2.419 | +2.304 |
| Cost and habit | -1.016 | -0.921 | -0.812 | -0.709 |
| Paired replies | +1.879 | +1.460 | +1.996 | +1.691 |
| Two thirds | -1.895 | -1.692 | -1.287 | -1.133 |
| Continuous | +1.009 | +1.043 | +1.114 | +1.177 |

The offline challenger uses different constraints and no 0.08 correction cap. It beats V2 on all 28 profiles in both windows in expectation, with narrow margins. It cuts continuous mixed error relative to the neural ablation by only 0.28% and 0.26%. The browser ships the higher-performing mixed model. We do not select the winner per player.

Weak cost variation, a fair coin, mixed rates and position bias can all produce short strings that look like a stable preference. Cost-specific and opposite-cost players give little information before the same cost recurs. A subject change exposes the weakness of the initial shared topic. Base rates and late noise are indistinguishable over twelve choices. The fatigue and delayed-fatigue scripts share evidence with stable rates. The same limitation affects changing moods, habit and a two-thirds acceptance rate. Expect remaining losses where the available observations support competing explanations.

## Optional crossing in village play

Only a visitor who elects to bring the four ferry choices into the village activates the transfer network. It combines the earlier answers with local cost, topic, order and trend statistics. Earlier choices do not count towards earned handoffs. Contradictory evidence discounts the transfer and it ends after twelve local replies. The original statistical prior still uses the optional crossing. The study starts empty and never reads the ferry.

The simulator varies the correlation of latent preferences across the two scenes. Both releases receive identical ferry answers, fixed village questions and outcomes. The four conditions reuse 16,384 players. A separate development draw informed the disagreement adjustment.

| Correlation | V7 reduction vs V6 at 6 | At 12 |
|---:|---:|---:|
| 1 | 2.91% | 2.23% |
| 0.5 | 1.24% | 0.97% |
| 0 | −0.07% | 0.01% |
| −0.5 | −1.27% | −0.86% |

These are sensitivity checks. A negative correlation is a stress test where prior experience can hurt. No human transfer effect has been established.

## Reproduction

Run in apps/web with tsx, NumPy, SciPy and CPU PyTorch 2.5.1. Set V2 and V6 to absolute apps/web paths at cbc7e4668d90ab58c910b92a22345201ba2f9403 and f222c7dfec379453f76181093e0117e33cfed7d8. Install dependencies for each checkout. Use a scratch directory. Floating point and solver results can vary by platform.

```sh
D=$(mktemp -d)
P="$PWD/scripts/prefix"
mkdir "$D/check"
node --import tsx "$P/inputs.mts" "$V2" "$V6" "$D"
node --import tsx "$P/inputs.mts" "$V2" . "$D/check"
(
  cd "$D"
  python3 "$P/ferry.py" transfer.json
  python3 "$P/fit.py"
  python3 "$P/check.py" check/v6.json
)
cmp "$D/prefixWeights.json" src/lib/knowable/prefixWeights.json
node --import tsx scripts/virtualPlayers.mts 1024 1739321513 --export "$D" > "$D/profiles.json"
node --import tsx scripts/compareMixed.mts "$V6" 802327045 8192 --export "$D" > "$D/mixed-results.json"
node --import tsx scripts/checkCrossing.mts "$V6" 16384 659149035 > "$D/transfer-results.json"
```

## Why the two goals conflict

Consider a single predictor seeing only the semantic prefix and current context, with a neutral first forecast. Require its expected Brier loss to be at most V2’s on every one of the 28 scripts at both windows. Its mixed gain against the non-neural control is bounded above by that same gain plus any nonnegative weighted sum of its 56 scripted gains over V2. For each choice prefix we can maximise this sum analytically over all probabilities, including predictors far larger than the shipped network. Each set of nonnegative weights yields a bound even if optimisation stops early.

Across four scrambled integrations the resulting numerical upper bounds on the mixed gain were 0.470–0.472% at six and 0.6580–0.6581% at twelve. These apply to the specified integrated simulations, subject to numerical approximation. The released V7 can exceed them because it still trails V2 on some scripts. Neither the bounds nor the synthetic transfer results establish a limit on human behaviour.

After generating the scratch inputs above, run `(cd "$D" && python3 "$P/frontier.py")` for the multipliers and numerical bounds. The first 28 multipliers follow the script order at six, the next 28 at twelve.
