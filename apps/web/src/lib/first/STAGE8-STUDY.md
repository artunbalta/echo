# Stage 8.4 · Village letters · Study 01 (archived)

New sessions use [Study 03](STUDY-03.md). The following is the historical plan. Keep past runs and exports separate.

This is a ready-to-run exploratory protocol. No participants, outcomes or registration are claimed. Pin the version and analysis plan in a dated study record before recruitment.

## Live collection

For all three protocols, use the [private dashboard](https://echovirtualworld.com/playtest/dashboard) to follow consenting runs. Use Copy link in the selected tab to invite participants. Both friends must agree on the shared device. Results update without a file transfer. Keep the live cohort separate from manually returned files. The identifiers differ and the two sources can overlap. See [collection and scoring](../live/README.md) for fields, retention, withdrawal and interpretation. The host review column below covers optional offline alternatives.

## Choose the right link

| Goal | Participant page | Host review |
|---|---|---|
| First-use usability, timing, comprehension | [The Last Ferry](https://echovirtualworld.com/playtest) | [Existing offline review](../../../../../docs/company/FIELD-REVIEW.md), protocol `echo.playtest.1` |
| One-phone handoff and comparison | [Friends](https://echovirtualworld.com/playtest/pair) | Optional text note, one per pair |
| Predicting unseen village replies without prior feedback | [Village letters](https://echovirtualworld.com/playtest/study) | [Review a group](https://echovirtualworld.com/playtest/review), protocol `echo.village.blind.1` |

Keep these data separate. The short ferry playtest still records when someone tries the invitation control. That is a measure of interest. It cannot establish a friend's response rate. Do not pre-expose participants in Village letters to the game’s blind test. Ordinary play and the study use the same questions.

## Testing the handoff

Recruit pairs of adult friends who are comfortable reviewing their choices together. Use a separate cohort from the solo playtest. Ask each pair to play once unaided. Give them the Friends link and a private way to return the optional note. One person guesses first on the shared phone, then the other plays. The game shows both sets of guesses to the player and lets the pair replay the result. The study disables the public scorecard.

Count starts, pairs returning a note, successful handoffs and comparisons reached. Record missing notes as unknown. Times are elapsed seconds from Start together, including breaks. A pair may stop without sharing. Tally friction categories, including skipped responses, separately. Do not combine times with solo runs or treat these outcomes as link acceptance, retention or accuracy. For the separate two-device product path use [the invitation flow](https://echovirtualworld.com/first#invite) with both people’s permission. Return the encrypted reply to the original browser. Never collect invitation, response or score links as study data.

## Before recruiting

1. Record the build commit, protocol, start and end dates, recruitment channel, eligibility checks, intended sample, stopping rule, primary contrast and deletion date. If multiple builds must run, review each separately. The schema tag identifies a protocol, not a deployment.
2. For a feasibility round, consider the first 30 eligible starts or 14 days, whichever comes first. This is a practical way to learn about completion and the variance of player-level gains. It provides no guarantee of statistical power. Keep a tally of starts independently of files returned. Do not replace withdrawals, repeat poor runs, stop when the effect turns positive or inspect subgroups to select a preferred result.
3. Recruit English readers aged 18 or over who have never used the village notes or the blind test. Ask for one unaided attempt. Explain how to contact the host privately, who can access files, how to request deletion and when the host will remove them. Keep identifying correspondence away from the review folder.
4. Use the invitation in [Study review](https://echovirtualworld.com/playtest/review) and append the host-specific details. Only an explicit opt-in enables live reporting. Invitations remain manual. Hosting and return channels may identify users. The random run ID allows file deduplication only.

## Participant flow

A visitor confirms age, novelty and voluntary participation. The session starts with empty history. It uses [the Stage 7 learner](../knowable/STAGE7.md) on a schedule set by [blindStudy.ts](blindStudy.ts). The game records no study data in its usual village memory. A person can stop and clear their session or, optionally, return a progress-only file. Closing a tab can leave no report.

The first 18 notes are nine pairs, slots 0–15 and 20–21 in the [village script](../knowable/notes.ts). The six [test notes](../knowable/challenge.ts) are slots 24–29 for the model. Every block of six has two quick requests, two time costs and two sharing costs. Within each block and cost, agreement appears first once and second once. A fresh random bit selects the order of those two positions. Branch wording follows the earlier choice. The schedule never changes with the predictions.

Training uses only direct replies. At six and eighteen replies, forecasts for **all six** test notes are frozen. Each test reply is recorded only for scoring. No test reply enters a subsequent forecast. There are no estimates, delegated acts, other game actions, or correction controls during the study. Participants can preview an optional report once the task ends, then close the export step to inspect their own detailed results. A participant may decide whether to share after inspecting the file or their results. Selection bias remains possible.

## Analysis specified in advance

Let y be one for accepting a request, zero for declining. For each forecast use the mean of (p − y)² over the six held-out replies. Each person contributes one paired difference per comparison. Lower loss is better. Positive gain favours the forecast subtracted in each row.

| Key | Difference in mean Brier loss | Purpose |
|---|---|---|
| frequency | Smoothed frequency after 18 − Echo after 18 | Primary. Does the deployed mixture beat one simple personal rule? |
| early | Echo after 6 − Echo after 18 | Secondary. Do twelve more replies help? |
| context | Fixed cost rule − Echo after 18 | Secondary. Compare with the same rule for everyone |
| neutral | 0.25 − Echo after 18 | Secondary. Even odds for every answer |
| trace | Network without recent activity − network with recent activity | Secondary. Both train on the same 18 replies |

Frequency equals (1 + agreements) / 20. The fixed rule assigns agreement probabilities 0.65, 0.40 and 0.45 for quick, time and sharing requests. These are explicit assumptions. The primary comparison alone cannot distinguish general task structure from individual knowledge. Echo 6 and Echo 18 differ in recent input as well as amount of training. A later confirmatory study needs independent participants, a pooled model trained on separate people and an authorized matched comparison with another person's history. See [the research plan](../knowable/STAGE7-RESEARCH.md). Avoid claiming superiority over other people from this study.

## Handling the files

The preview defaults to the schema tag, a 24-character random run ID and the number of notes answered. For a complete attempt participants can opt to add five gains, each rounded independently to 0.02. The second opt-in enables copy and download. No exact replies, per-question scores, names, timestamps or free text are included. Derived scores can still reveal patterns. Treat even these coarse exports as sensitive. Any previously shared copies must be deleted through the agreed channel.

The host opens [Study review](https://echovirtualworld.com/playtest/review) on a private device and selects one or more files or pastes one report. Enter the actual number of eligible starts if known. The importer uses a strict field list, one object per file, a 4 KB size limit and a 2,000-run capacity. Repeated identical IDs and content count once. Conflicting content quarantines the entire ID. Invalid inputs and conflicting IDs suppress the sample bounds and summary download. Resolve issues against the original files and reimport a clean batch. The protocol cannot verify who played, the actual build, or whether a submitted report was edited.

Report counts of eligible starts, returned reports, early stops, completed tasks and voluntarily shared scores. Missing reports do not imply abandonment. Use every valid scored report with equal weight. The review suppresses gain summaries for fewer than five scores. This modest display limit does not guarantee privacy or precision. Inspect the mean, player-level standard deviation and sign counts, including rounded zeros. Save the aggregate JSON separately. Reopen the raw files only as agreed.

With N known eligible starts, n scored reports and sum S of rounded gains, bound each retained gain within ±0.01 and every missing gain in [−1, 1]. The resulting range is [(max(−n, S − 0.01n) − (N − n))/N, (min(n, S + 0.01n) + (N − n))/N]. These are sensitivity bounds for the selected attempts. Sampling uncertainty can additionally affect the mean. If the range includes zero, even the sign across all starts is unresolved under these assumptions. Sampling variation, recruitment bias and dependencies between friends require separate treatment. Do not use this pilot to advertise population-level gains.

## Reproduction

From `apps/web` run `node --import tsx --test tests/blindStudy.test.mts`. The tests verify exposure balance, frozen checkpoints against the actual learner, all 64 held-out reply patterns for a scripted training prefix, opt-in defaults, rejection of unexpected keys, duplicated and conflicting IDs and missing-data bounds. The mobile browser flow is exercised by `tests/e2e/blindStudy.spec.ts`.
