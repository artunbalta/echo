# Counting a delivery: the rules both programs follow

One step is one working day. All amounts are whole minutes. There is no chance in it: the same plan always gives the same days.

## The plan (JSON)

- `start`: the first calendar day that may be counted, "YYYY-MM-DD". `weekend`: weekday numbers nobody works, Sunday = 0 (default [0, 6]). `holidays`: calendar days nobody works. A working day is a day that is neither. Working days are numbered 1, 2, 3 … from the first one on or after `start`.
- `hands`: who gives time. `id`; `min`: minutes they can give on a working day (never null in these files); `open`: optional [from, till], minutes since midnight between which they work; `off`: optional weekday numbers they do not work; `shut`: optional list of times they are away; `share`: optional map from delivery to the most minutes a day they give that delivery; `in`: optional id of the team they are counted in.
- A `shut` entry has `day` and optionally `to` (last day, inclusive; default the same day). With neither `from` nor `min` it takes the whole of each of those days. With `from` and `till` (minutes since midnight) it takes that time of each of those days. With only `min` it takes that many minutes off each of those days, wherever in the day.
- `jobs`: `id`, `deal` (the delivery), `hands` (ids), `min`, and optionally `wait`, `after` (ids of jobs), `whole`, `rank` (default 5), `due` ("YYYY-MM-DD"), `at` (a number, default 0), `from` ("YYYY-MM-DD"), `off` (called off: it is not there, and whatever waits for it no longer does).

## What somebody can give on a day

1. Nothing on their weekday off, or on a day that is wholly shut.
2. `closed` is the union of their timed `shut` entries of that day (overlaps count once), `lost` the sum of the `min` of their untimed ones.
3. The minutes they have:
   - with `open`: `max(0, min - lost)`, laid out from `open[0]` onwards, going round every closed stretch, never past `open[1]`;
   - without `open`: `max(0, min - length(closed) - lost)`, laid out from 09:00 (minute 540) onwards, going round every closed stretch, never past midnight.
   The result is a list of free stretches. (So with `open`, a closed stretch costs them minutes only if the rest of their hours is too short.)

## A day

1. Work to be done is ready on day n when everything in its `after` was finished on a day before n (a job whose predecessors are done today starts on the next working day), its `from`, if any, is not later than today.
2. A job with `min` 0 and no `wait` takes no day: it counts as finished on the latest day any of its predecessors was finished (day 0 where it has none), as soon as they are.
3. The ready jobs stand in a queue in this order: smaller `rank`; then nearer `due` (none is last); then the earlier working day on which it first became ready; then smaller `at`; then smaller `id` (plain character order).
4. Going down the queue:
   - A job with `wait` w takes nobody's time: it is finished on the w-th working day it has been ready, the first included.
   - A job with one hand and no `whole` takes as many minutes as it still needs, as far as the hand has them left today, from the hand's earliest free time on.
   - A job with `whole`, or with two hands, is done in one go or not at all: it needs one stretch of `min` minutes that is free for every one of its hands at the same time; it takes the earliest one there is. Each hand spends `min` minutes. If there is none today, it stays in the queue and the ones behind it get their turn.
   - No hand gives a delivery more than its `share` a day, where it has one.
   - A hand that is `in` a team also uses up the team's minutes for the day (and those of any team that team is in), and can never give more than the team has left. The team itself is a hand too and may have jobs of its own; its own jobs use its own minutes. A team's stretches are only used up in time by the team's own jobs, but its minutes left for the day by both.
5. A job is finished on the day its last minute is done.

A delivery is done on the latest day any of its jobs (those called off left out) is finished; if one of them never is within 260 working days, it is not done. Predecessors may belong to another delivery.
