# ECHO field review

Use [the offline review](field-review.html) for the first usability round. The page opens directly from disk. It needs a modern browser with JavaScript. No account, installation or server is required.

## Run one group

1. Before recruitment, fix the build, the same instructions for everyone and the first 12 eligible sessions. Use consenting adults who have never played this version. Keep an independent tally of attempts, including people who leave early or decline export.
2. Ask each person to open `/playtest`. Let them play without explaining the prediction timing. They can stop, answer optional questions and decide whether to share the previewed file. Accept only reports they choose to provide. The optional score is unnecessary for the usability check.
3. Keep raw files in a restricted local folder. Agree on access, retention and deletion before collection. Do not put names, contact details, invitations or free text in the folder or the import box.
4. Open **field-review.html**. Select **Add reports** for one or several JSON files, drop them over the controls, or choose **Paste JSON** for an object, an array or one object per line. The page accepts `echo.playtest.1` only. The limit is 2 MB per file or two million characters in the paste box.
5. Reconcile counts with the separate tally. A random report ID identifies one run. It cannot tell if someone played twice. Verify the group only when all first attempts are represented. If someone declined export, leave the check unverified. Never replace missing people with later completions or pick a favorable subset.
6. Save the aggregate JSON or use **Print / PDF** for the review. Keep even aggregates private for very small groups. Reset before importing another build. Reloading clears the review. The browser cannot remove files you downloaded, clipboard history or copies kept elsewhere.

## Interpret the result

The proposed product target is 9 confirmed passes in 12 first attempts. Each pass requires all four conditions in the same report.

- The letters opened.
- Elapsed time was at most 90 seconds. Each recorded time rounds up to the next whole second.
- The player reported no help.
- The player selected **before** when asked when ECHO made its predictions.

The final item measures recognition from a short list. If you need an unaided explanation, ask separately and record that outcome separately.

An early exit, a slow completion, help, **after** or **unsure** establishes a miss. A skipped answer leaves the outcome unresolved when no definite miss is known. The lower count consists of confirmed passes. The upper count adds unresolved reports. If the target lies between those counts, the decision stays open. The decision also stays unverified until the operator confirms the original 12 people and there are no invalid inputs or conflicting IDs.

Each table row gives the observed numerator and denominator. The joint table row uses only resolvable reports. The headline bounds use all reports. Completion time is the median of completed runs. Each optional question has its own denominator. Friction categories can overlap. Feature use records an action in the interface. Tapping invite alone tells us nothing about whether a friend played.

The 95% Wilson score intervals describe one observed proportion at a time under an independent-trials assumption. They can be wide. For example, 9 of 12 gives roughly 47% to 91%. These intervals do not correct for self-selection, missing reports, repeat players or multiple comparisons. Treat the threshold as a reason to choose the next product change. Check that change in a fresh group.

## Optional model comparison

Each included play contributes one equally weighted difference over three matched choices. Subtract personalized mean Brier loss from mean Brier loss with the scene alone. A positive value favors personalization. The baseline uses design assumptions. No population calibration is implied.

The player shares only a difference rounded to 0.05. Even the average can shift by up to 0.025, and a rounded zero can hide a difference. The current version can produce −0.05, 0 or +0.10. The positive value reveals that the three scored choices followed a unanimous run. Treat this as potentially sensitive. The review withholds the mean for unexpected values. Inspect the version before proceeding. Three related decisions and voluntary exports cannot establish predictive validity.

## Resolve import issues

- An identical report ID and identical fields count once. Field order and friction order do not matter.
- Different content under one ID excludes every copy of that ID. Ask the operator to verify the intended export, reset and load a clean batch.
- Invalid objects, extra fields, malformed files, unsupported schemas and out-of-range values do not enter the analysis. A malformed file can count as one invalid input regardless of how many records it contained.
- A saved summary uses `echo.field-review.1`. It contains counts and derived statistics without report IDs or individual rows. The importer rejects this schema to avoid double counting.
- Shape checks cannot authenticate files. Preserve the original voluntarily shared exports only for the agreed review period.

The review starts empty. It ships without sample participants or claimed outcomes.

