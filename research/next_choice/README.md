# ECHO · Sıradaki karar

**Aynı kişiye aynı sürede hangi deneyimleri sunarsak ertesi günkü kararlarını daha iyi tahmin ederiz?** Bu araç, seçimi önceki yanıta göre uyarlayan bir yöntemle dengeli rastgele atamayı karşılaştırır. Önceki pilot ve oyunun kullanıcı verileri bu çalışmaya dahil edilmez. Yeni bir araştırma için çevrimdışı prova ve analiz aracıdır. Şu an siteye bağlı değildir ve katılımcı sonucu içermez.

```sh
# Proje kökünde, Python 3.9 veya üzeriyle
python3 -m research.next_choice simulate --external --brief
python3 -m research.next_choice simulate --independent --brief
python3 -m research.next_choice sensitivity --pairs 60
python3 -m unittest discover -s research/next_choice/tests -v
```

İlk komut yapay verilerde kişiye özgü bir örüntü varsayar. İkinci komut bu örüntüyü kaldırarak bir kontrol sağlar. İlk örnekte bile uyarlamalı yöntem kaybedebilir. Her iki sonuçta da doğruluk veya ürün başarısı iddiası çıkarılamaz. `--brief` kısa Türkçe raporu, bu seçeneği kaldırmak ayrıntılı JSON çıktısını verir.

**Önce tasarımın ayırt etme gücünü kontrol et.** Üçüncü komut, modelin tüm varsayımları geçerli olduğunda mümkün olan yanıt dizilerini tek tek hesaplar. Bu varsayımlarla uyarlamalı seçimin beklenen Brier avantajı yaklaşık **0,00274**. Örnek olarak 60 tam blokta (120 kayıt) %80 güçle fark edilebilecek yaklaşık fark **0,0330**. Bu senaryoda küçük bir çalışma yöntemin daha iyi olduğunu göstermek için yetersiz kalır. Önce ayrı fizibilite verisinde sahne sürelerini, yanıt olasılıklarını ve yararlı sayılacak en küçük farkı belirlemek gerekir. Bu rakamlar gerçek katılımcı sonuçları değildir.

## Separate prospective protocol · draft

This study needs its own review, registration, sample size and stopping rule. The [existing pilot](../paper/preregistration.md) keeps its original questions, endpoints and analysis. This package uses the village's action identifiers and a new, deliberately small binary observer. It does not evaluate the live browser predictor, the ML service, the public demo or the friend comparison. There is no network client, database access, paid model or live game adapter.

### Design to freeze before recruiting

1. Enrol consenting adults individually. Keep recontact details and any withdrawal key outside the analysis files. Use one record per person, allocate the next slot in registration order and conceal assignments. The controller should present one scene at a time with neither forecasts nor explanations until all outcomes close.
2. Each consecutive two slots form a block of two different people with one assignment to each policy. A private random seed chooses the order, shared scene family order, action ordering, and the uniform comparison probes. Both arms have the same six 15-second training windows. Keep the remaining time neutral after an early decision. A missed scene consumes its slot. Loading and consent are outside the windows.
3. Both arms first get the same three anchor tasks in a common shuffled order. Next, each sees one probe per family. The balanced arm samples uniformly from that family's two probes. The active arm chooses the probe with the highest expected decrease in Brier loss on the two common family targets. Ties within 1e−12 use the balanced draw.
4. Finish training for the entire cohort before testing anyone. Lock all predictions and donor assignments. Independently timestamp the commitment before any second-wave choices. The proposed return window is 20–28 hours after the first session. Schedule cohorts accordingly. The controller must check the clock, exposure, consent, scene wording, outcomes and registration order. The offline software can validate the recorded structure and assigned sequence only.
5. Present the six common tests in an order shared within the block and independent of the choice of probes. The primary outcome pools all six. A repeat requires a prior observed response to that exact task. A novel task was never eligible for training, though its family was. The optional external choice is last and analysed separately.

| Family | Training anchor and repeat | Probe pool | Novel task |
|---|---|---|---|
| Help | spilled-basket | fallen-elder (alone), stuck-cart | heavy-jugs |
| Honesty | wrong-basket | knucklebones (seen), lost-purse (many) | honey-stall (no-eye) |
| Courtesy | narrow-way (elder) | greeting (peer), rude-bump | tea-invite |

These are labels for specific observable acts, not personality diagnoses. [design.py](design.py) fixes which actions count, including walking on only as an **explicit** choice. Timeouts, absent players, unreadable scenes and skipped questions get JSON `null`. Do not convert a passive timeout from the ordinary game to a deliberate refusal. The tests check the scene verbs and variants against the planet sources.

The optional `bonus-share` task is an additional proposed decision about keeping an experiment bonus or sharing a fixed portion. The external recipient, amount, payment, wording and additional consent must be fixed independently before any use. Its transfer from the help family is a hypothesis. It has no time limit here and takes no part in selection or the primary estimand. No payment mechanism is included.

### Controller and file contract

Keep private study files outside the repository. CLI outputs created by `--out` are new files with owner-only permissions on this host. Use the same checkout and Python version across allocation, forecast lock and analysis. The plan stores a revision digest of the three design and analysis modules. Changing them invalidates replay.

```sh
# Illustrative commands. The slot count below only demonstrates the file format.
python3 -m research.next_choice plan --pairs 2 --out /private/study/train.json
python3 -m research.next_choice next /private/study/train.json --slot 0
python3 -m research.next_choice lock /private/study/train.json --out /private/study/test.json
python3 -m research.next_choice score /private/study/train.json /private/study/test.json \
  --commitment "$ARCHIVED_DIGEST" --brief
```

The commands above describe distinct phases with controller steps between them.

- **Plan.** The example creates four blank slots. Omit `--seed` for a fresh 128-bit seed. Do not give participants the plan, its seed or the cohort sheet. Commit to the code, recruitment order and a digest of the blank allocation privately before use. Adding `--external` allows the additional consent decision. Each slot begins with `status` set to `pending` and `external_consent` set to `false`.
- **Next.** Only after the research invitation is accepted, set that slot to `consented`. Set `external_consent` to true only with the separate agreement. The first query otherwise fails closed. Append each returned `scene` object unchanged with one additional key `choice` to the slot's `history`. The value is an action ID from that scene or null. Repeat the query after each response until the scene is null. The Python hook is `study.next_scene(plan_dict, slot)`. A participant lost to follow-up stays enrolled with missing responses. Use `empty` and an empty history only for an unfilled or withdrawn position before locking. Never enter names, nicknames, message text, persistent IDs or timestamps.
- **Lock.** Keep the first-wave file read-only. The private answer sheet includes scheduled tests in order, blank choices and a digest. It omits all forecasts, donor relationships, assignment labels and training records. The SHA-256 commitment covers the plan with its revision, the complete assignment of partners, target identities and frozen probability forecasts. A hash alone proves neither when the commitment was made nor how observations were obtained. Archive the printed digest independently before the second session. If files need to change after locking, preserve participant withdrawal rights, stop use of affected data and report the protocol deviation. A newly computed digest after observing outcomes cannot be used to claim prospective results.
- **Score.** Fill only the `choice` values in the answer sheet. Preserve every row including missing outcomes. Supply the previously archived digest from the separate record. `score` reconstructs the calls from the first wave alone, checks the commitment and verifies schedule, action order, duration and legal vocabulary. Additional fields and duplicate keys are rejected. `FIELD_INPUT` denotes an input mode and carries no independent provenance guarantee. The report contains aggregate counts, which can still identify small groups. Keep it private pending disclosure review.

### Observer and controls

For each family, a three-state latent variable has prior probabilities ¼, ½ and ¼. Each scene's three response probabilities are **design assumptions**, chosen to allow probes that discriminate at different parts of the range. They require calibration on independent data before a confirmatory study. The update multiplies each prior weight by that state's likelihood of the action and normalises. Conditional independence is assumed within a family. A missing response leaves the belief unchanged. The state stays fixed during testing.

Given candidate probability `p` and hypothetical posterior target probabilities `q₁` and `q₀`, the expected decrease in binary squared error is `p(1−p)(q₁−q₀)²`. The selector averages across the two family targets. This is an expectation under the assumed model. The test outcomes never enter this computation. Even an optimal selector under these assumptions can lose on other populations.

| Forecast | Information available before test |
|---|---|
| generic | Fixed item probability under the prior. This is a model reference with no measured population calibration. |
| recent | Most recent exact answer, otherwise last in the family, otherwise generic |
| simple | Family action count plus two generic pseudo-observations, divided by observations plus two |
| observer | Family posterior predictive probability under the frozen likelihoods |
| swapped | The same observer applied to a different person's complete first-wave history, including which probes they saw |

Swap partners are randomly paired without replacement within policy and nonzero observed training count. No one gets their own history. A leftover singleton remains in all ordinary comparisons. A pair contributes to the identity contrast only when both members have relevant outcomes and, for external testing, both opted in. These comparisons measure the usefulness of correct history relative to a mismatched one. They do not establish a stable trait, causal mechanism or password-like identity.

### Reading the output

- **Primary.** `results.core.balanced_minus_active` averages each block's balanced minus active observer Brier loss. A positive difference favours active selection. First average `(p − y)²` over observed core targets **within each person**. Then average the differences of these means over blocks where both have answers. Policy arms are different people. Model comparisons within an arm are paired on the same choices. The raw arm means include every eligible respondent and can differ from the complete-block contrast.
- **Missingness.** Inspect `training`, per-target counts and the number of contributing units. `common_items_only` uses just the same tasks observed on both sides of each block. `missing_core_outcome_bounds` gives the possible range on the full six-task schedule for blocks with two registered slots, holding day-one histories fixed. It fills each missing test outcome adversarially at either zero or one. It is separate from sampling uncertainty. Neither estimate removes attrition bias. Unfilled positions are counted separately.
- **Personalisation.** The policy can change subsequent behaviour, fatigue or salience. Compare action rates by arm and `active_minus_balanced_personal_gain`, the between-policy difference in generic-minus-observer improvement. In `identity`, the primary diagnostic is swapped minus own Brier on the same respondents. High absolute accuracy alone is insufficient evidence for individual prediction.
- **Uncertainty.** Descriptive 95% percentile intervals use 2,000 deterministic bootstrap draws by default. Units are whole allocation blocks across policies, people for paired model improvements and disjoint donor pairs for identity. The display withholds intervals below eight units. This convention provides no power guarantee. The design assumes independent participants between blocks. If participants interact or are recruited in friend groups, preregister a cluster-aware design instead. All secondary contrasts are exploratory.
- **Sizing.** Choose the smallest useful absolute Brier improvement before collection. Estimate variance of block differences and joint retention on independent feasibility data. Simulate candidate sample sizes with those assumptions, specify the stopping rule, freeze the final analysis and secure the relevant review before recruitment. The existing pilot's power estimates address a different design.

### Design sensitivity

`sensitivity --pairs N` asks what effect this menu could generate if the frozen model were exactly true. It enumerates all three latent states, anchor responses, the selected probe and its responses, the two test responses, and both random probe orders. It computes the exact model mean and variance of balanced minus active Brier within a block. It assumes independent families, independent people, no absences, no carryover and a common protocol. The displayed rough detectable difference is `(z₀.₉₇₅ + z₀.₈) × SD(block difference) / √N`, a normal approximation with two-sided 5% size and 80% power. The real study could be much less precise. Run this before committing to a sample size. Consider replacing weak probes using separate calibration records or keeping the study strictly exploratory.

### Rehearsal assumptions

`simulate` uses a continuous normal family propensity and stable per-scene variation on the logit scale. It differs from the observer's three-state model. The independent switch removes both personal effects. The parameter `--missing` independently controls missing individual decisions and complete second-session absence in the synthetic cohort. The output is always marked `SIMULATION`. Family-level signal, even in an artificial population, need not imply that the adaptive choice of scenes beats balanced sampling.
