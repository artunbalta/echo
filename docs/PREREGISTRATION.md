# Preregistration: can a program guess my answer before I give it?

**Draft.** It becomes a preregistration when it is published with a public timestamp before day 1. Fill in the four lines below first. After that, nothing in it changes.

| | |
|---|---|
| Day 1 | 7 January 2027 (planned) |
| Last day | day 30: 5 February 2027 |
| Fingerprint of the code | output of `npm run pilot -- freeze` |
| Language model | the exact model name the server uses for the comparison |

## The question

Coding agents ask for permission many times a day. Forenod guesses the answer, seals the guess, and opens it after the person has answered. Does knowing the person make the guess better, or would anything that sees only the situation do as well?

## The person and the work

One person: me, the founder, doing my ordinary work for 30 days with Claude Code in manual mode, where it asks before it acts. I chose the product's questions and built the product, so this says whether it can work for one person. It cannot say how well it works for others.

## What is sealed, and when

When the agent asks, three guesses are locked before my answer arrives:

1. **Forenod.** It knows my earlier answers and how I played the game before day 1.
2. **A language model.** It sees the kind of action and the situation, the same few features Forenod stores, and is told nothing about me. One fixed prompt, one fixed model.
3. **A fixed table.** One rate for each kind of action, written down before day 1.

A seal is the SHA-256 of the guess and a random salt. Its place in an append-only record is fixed by the server, and a daily root of all records is published. Anyone can check afterwards that no guess was added or changed after an answer.

## Hypotheses

**H1 (primary).** On questions where both guesses were sealed in time, Forenod's log loss is lower than the language model's. The difference, in bits per question, is the *person lift*. H1 is supported if the 95% interval of the lift lies above zero. If it lies below zero, I report that the opposite was found.

**H2.** Over the first 20 answers of each kind of action, starting from my game results gives a lower log loss than starting from a flat prior, Beta(1, 1). Everything else in the model stays the same. Same rule for the interval. I also report the comparison with a start from people in general, without the game; it is secondary.

**H3 (exploratory).** A no becomes more likely as the questions of the last ten minutes pile up. I report the rate of noes after 0–1, 2–4 and 5 or more questions, and the slope of a logistic regression on log₂(1 + questions), with the table's rate for the kind of action as an offset. No conclusion is drawn from H3 alone.

## Intervals

Percentile bootstrap, 10,000 draws, fixed seed. **Whole sessions are drawn, not single questions**, because answers in one session depend on each other. I checked this choice on 400 simulated months in which the true lift was zero and moods lasted a session: the session interval excluded zero in 6.8% of them, the single-question interval in 13.5%. The single-question interval is reported beside it.

## How much this can find

I expect 750 to 1,800 questions. In simulated months with 750, a lift of about 0.07 bits was found in nine of ten. With 1,500, a lift of about 0.02 bits was found in about half. A real but very small lift could be missed.

## What is left out

- Guesses sealed on my computer because the server could not be reached.
- Questions asked while Forenod was paused, or in the practice folder.
- Answers that were not a clear yes or no, such as an interrupted session.
- For H1 only: questions I answered before the language model did. Their number is reported.

Nothing else is left out, and every number above is reported.

## Keeping myself blind

For 30 days Forenod answers nothing for me and offers nothing. I see no score, no comparison and no report. The analysis shows only counts until the last day is over. I may see a single guess opened after I have answered it.

## Stopping

Day 30, whatever has happened. No early stop and no extension.

## Afterwards

The result is published whichever way it goes, with the sealed guesses, their openings, the daily roots, and the exported record with my work described in kinds, not in words. The analysis is one command on that file:

```
npm run pilot -- record.jsonl --from 2027-01-07
```

Anything I do beyond this plan is called exploratory.
