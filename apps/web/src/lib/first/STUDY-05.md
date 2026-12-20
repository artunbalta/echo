# Village Letters · Study 05

The identifiers for new sessions are `letters-5`, `letters-5-research` and `echo.village.blind.5`. Earlier live records retain their original consent and archive. The 14-day window, separate matching permission, missing-outcome bounds and four planned comparisons follow [Study 02](STUDY-02.md). Use one frozen model per study group. The waitlist supplies no training data.

## What is scored

Echo commits to the probability of accepting a request before the answer. The next-choice score is the mean squared probability error over choices 1–6 or 1–12. Both include the first neutral prediction. Separately, each snapshot after 6, 12 or 18 answers predicts the same six hidden outcomes at positions 19–24. The primary within-player contrast remains the early loss minus the late loss. A model with a better start can have a smaller contrast.

Only the 18 observed answers, their costs, topic relationships and distance to the forecast enter the contextual model in the study. In the village the model retains up to 24 answers and also uses a separate online action policy. Corrections replay the retained prefix. Delegated choices and ignored observations supply no supervision. Eligibility to act still has its own evidence and permission checks.

## Model and calibration

Five small networks share a 65-value history representation. Three learn from a broad population with stationary preferences, changes over time and serial dependence. Two see more weak signals, isolated topic preferences and inconsistent replies. Each predicts five conditional probabilities and five mixing logits. The populations share a random-effects component. Relative weights compare each alternative with that common component. Only the training code receives simulated source labels. No subject name, story number, button position, player identity or synthetic policy name is available to the deployed head.

For a short history the network uses the observed prefix directly. At 13–18 observations it gradually introduces a regularised linear calibration of the neural predictions, general, cost-specific and topic-specific rates and their interactions with evidence strength. A small adjustment reduces overconfidence on evenly split histories. Specific coefficients and mixture settings were chosen in development. The online neural policy, statistical fallback, first neutral prediction, choice order and scoring rules are unchanged from [Study 04](STUDY-04.md).

The original 1,536 runs per profile and 8,192 continuous mixed runs are **development data**. The calibration layer was fitted on that draw, using loss targets for the six profiles that challenged V4 and the 28-profile mean. Its fitting loss approximates the small online contribution. Evaluation replays the full game policy. The previous replication and fresh draw from Study 04 are reused checks. The last draw uses new streams after freezing the model. All use the same behaviour families. No human outcome is implied.

| Sample | Runs per profile | Scripted seed | Mixed seed | Mixed runs |
|---|---:|---:|---:|---:|
| Development | 1,536 | 706491827 | 1872706367 | 8,192 |
| Repeat | 512 | 314159626 | 314159626 | 8,192 |
| Prior draw | 1,024 | 861402957 | 861402957 | 8,192 |
| New draw | 1,024 | 2573179531 | 398701381 | 8,192 |

## Results and limits

On the new draw the scripted mean next-choice loss fell by 0.49% over six choices and 1.68% over twelve relative to V4. Across the separate continuous mixed sample those differences were 0.21% and 0.07%. After 18 decisions the mixed reduction was 2.18% relative to V1 and 0.12% relative to V4. The latter difference is small relative to sampling uncertainty. A lower Brier loss measures the quality of a probabilistic forecast. It does not measure how much of a person is understood.

The six named comparisons below are expectations under the specified virtual policies. Each possible 18-bit prefix receives its own probability. Integrate acceptance rates with polynomial quadrature and sum possible outcomes analytically. For button bias, integrate over each balanced pair of positions. For a fair coin the irreducible expected loss is 0.25. The remaining error measures excess confidence.

| Profile | V2 | V4 | V5 |
|---|---:|---:|---:|
| Mild cost | 0.247612 | 0.248114 | 0.246595 |
| Topic | 0.239250 | 0.243154 | 0.238604 |
| Mixed script | 0.246013 | 0.246828 | 0.245203 |
| Coin | 0.259339 | 0.261511 | 0.259050 |
| Position bias | 0.256197 | 0.257483 | 0.255896 |
| Topic exception | 0.194380 | 0.200554 | 0.191838 |

These improvements hold at the last checkpoint. Earlier predictions still lose to V2 for some profiles. V5 can place too much weight on apparent structure in short noisy histories. The 512-run replication also favours V2 for mild cost and position bias at the last checkpoint. Always inspect all profiles and report the time horizon.

## Reproduction

Run from apps/web with Node, tsx, Python, NumPy, SciPy and CPU PyTorch 2.5.1. Set V2 and V4 to the respective apps/web directories at cbc7e4668d90ab58c910b92a22345201ba2f9403 and 7a67259b530db604ad090411e1203cbd9295817e with their dependencies available. Use a scratch directory. The optional exports contain only simulated choices. Floating-point rounding can differ between platforms.

```sh
D=$(mktemp -d)
node --import tsx scripts/virtualPlayers.mts 1536 706491827 --export "$D" > "$D/development.json"
node --import tsx scripts/compareMixed.mts "$V4" 1872706367 8192 --export "$D" > "$D/development-mixed.json"
for i in 0 1 2 3 4
do
  n=18000
  if [ "$i" -ge 3 ]; then n=16000; fi
  python3 scripts/trainEvidence.py "$i" "$n" "$D/net$i.json"
done
python3 scripts/fitEvidence.py "$D" "$D/weights.json"
cmp "$D/weights.json" src/lib/knowable/evidenceWeights.json
node --import tsx scripts/virtualPlayers.mts 1024 2573179531 > "$D/new.json"
node --import tsx scripts/compareMixed.mts "$V4" 398701381 8192 > "$D/new-mixed.json"
node --import tsx scripts/enumerateLetters.mts "$V2" "$D/v2"
node --import tsx scripts/enumerateLetters.mts "$V4" "$D/v4"
node --import tsx scripts/enumerateLetters.mts . "$D/v5"
python3 scripts/expectedLetters.py "$D/v2" "$D/v4" "$D/v5"
```
