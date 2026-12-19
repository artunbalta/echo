# Echo V8 · Private village predictions

## Play

Play starts a fresh, tab-only crossing. The first choice supplies the evidence for the next prediction. Choices two to four each have one forecast sealed before the choice. The fourth answer opens the village. The arrival summary explains the denominator and Guesses shows all four decisions. A saved invitation stays separate. The landing page offers an optional friend link and a waitlist.

## What changes in the village

In Your Echo, turn on Remember me on this device. Older saves need a separate opt-in with Use village context. To remove these inputs use Manage memory and Clear and turn off village context. This leaves the underlying letters, their original speakers and the scores that were shown. Forget village memory removes the entire village profile. A guest shares the browser's guest slot.

* A walk records counts for the green, homes, pier, fields, mine and trails. The classifier uses the actual plan. Five metres of movement and five consecutive samples in one area are required. A counted area must change in a continuous walk. Counts halve at saturation. The saved profile has no ordered route or coordinates.
* A local resident key can accompany a conversation action. The model sees counts of contacts with this person and others, and previous replies to the same person. The key itself never enters the neural network. Matching conversation actions also receive extra weight in future topic menus.
* Each completed manual letter or resident story reply can carry a reading-time band. The boundaries are 0.3, 3, 9 and 45 seconds. Hidden pages, loss of focus, accidental taps and extended idle intervals are excluded. These timings include reading and motor effort. No interpretation such as doubt, honesty or intent is warranted.

Information stays within the existing private browser memory limits. The separate, optional live report can contain losses influenced by context. It never includes the new counts, timings, resident keys or local comparison predictions. Movement and elapsed time by themselves earn no readiness points. The old device-memory rules and deletion paths are described in [Village replies](VILLAGE-REPLIES.md).

## How a forecast is made

V8 adds a 26 → 32 → 16 → 1 SiLU network trained offline with random cue masking. The shared encoder uses up to 18 earlier direct replies, region counts, resident contact and reply statistics, and the distribution of earlier replies over three time bands. It never receives a user ID, a script label, a raw resident key, the current duration or the current answer.

Three passes hold the reply history and current question fixed. A masked pass sets the reference. The second pass adds earlier replies to this resident. The third adds visits, contacts and timing. The two logit differences against the masked pass are limited to ±1.3 and applied to the original forecast. The combination updates separately for the resident and remaining evidence using discounted log likelihood ratios on earlier decisions. The discount is 0.94. The original forecast remains available even when the player has a long history. Frozen probabilities drive the personal comparison in Your Echo. A lower mean log loss indicates better probability predictions on the retained paired replies. This is a comparison with the additional letter head switched off, conditional on the menus actually seen. It cannot estimate changes to the player's path or choices under a different model.

The blind study and its sealed probes retain the Study 07 rule. The new correction affects ordinary village play only. Players with no context follow the existing prediction rule. The model is a synthetic starting hypothesis with online personal weighting. Its training labels come from simulated choices. No participants' data were used.

## Paired simulation

All values below are synthetic. Each row replays 8,192 players with the same prompts and actions for both predictors. The generator differs from training and explicitly sets associations between behavior and replies. In the linked case social trips, preferred contacts and time after previous choices are informative. In sparse play there are no conversation actions and at most one trip. The unrelated control removes resident-specific reply effects as well. The reversal test flips place, contact and timing associations. Prompt order may adapt from choice nine. The comparison follows the V8 prompt path.

| Scenario | Mean log loss reduction through 6 | Through 12 | Brier reduction through 6 | Through 12 |
| --- | ---: | ---: | ---: | ---: |
| Linked | 2.84% | 2.78% | 3.67% | 3.60% |
| Sparse | 0.87% | 1.09% | 1.10% | 1.43% |
| Unrelated | −0.74% | −0.88% | −0.95% | −1.10% |
| Reversed | −2.55% | −1.68% | −3.35% | −2.19% |

For linked play, paired log loss gains in nats were 0.01823 [0.01717, 0.01930] and 0.01779 [0.01694, 0.01864]. The intervals use 1.96 standard errors across independent simulated players, with the two windows overlapping. They quantify simulation noise under these assumptions. Accuracy rose from 61.91% to 65.37% and from 62.73% to 65.52%, with half credit for exact ties. Turning off each of places, resident evidence or timing increased linked loss in both windows. Timing had the smallest effect.

The original 28 policies × 1,536 players had identical V7 and V8 forecasts without new inputs. Their average Brier scores through six and twelve were 0.21892 and 0.20265. Assigning random context in a separate stress replay raised these to 0.22020 and 0.20409. The original mixed simulation and ferry sensitivity checks also had zero change without the new inputs. Claims about human benefit require independent prospective data. In particular, routes may reflect the starting point, and timing may reflect device or reading differences. The relationship can be absent or reversed.

## Reproduce from apps/web

Use a separate checkout of commit 8052b92 for the V7 comparator. The output directory must exist. The two training commands are optional and regenerate the checked-in weights using PyTorch 2.5.1 CPU and NumPy. Evaluation loads the shipped browser weights.

```sh
node --import tsx scripts/makeVillageTraining.mts "$OUT/train.bin"
python3 scripts/trainVillage.py "$OUT/train.bin"
node --import tsx scripts/virtualPlayers.mts 1536 818378161 --export "$OUT" >"$OUT/virtual.json"
node --import tsx scripts/checkVillageProfiles.mts "$V7" "$OUT/scripted.json" >"$OUT/profiles.json"
node --import tsx scripts/compareMixed.mts "$V7" 819041617 8192 >"$OUT/mixed.json"
node --import tsx scripts/checkCrossing.mts "$V7" 8192 81436721 >"$OUT/ferry.json"
for mode in linked sparse unrelated reversed
do
  node --import tsx scripts/checkVillage.mts "$V7" 8192 582103971 "$mode" >"$OUT/$mode.json"
done
```
