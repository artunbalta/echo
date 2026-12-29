# The wedding of somebody close (C187)

"My sister gets married on the twenty-seventh" was put on the calendar about half the time. The reader is told to write down only what the teller does themselves, with one exception: the health of their family and a birth. A sister's wedding was taken for the sister's own business. There is now a second exception, a ceremony of somebody close whose day was said: whoever is close is invited, also where they do not say that they will go.

**How it was counted.** A separate writer who did not know the instruction invented 40 days told aloud, 22 in Turkish and 18 in English. In 26 of them somebody close has a ceremony with a day, and nobody says "I am going". In 26 stand one or two things that look like it and must not be written, 37 in all: one they say they will not go to, one that is over, one in a series, a dream or the news, one of a stranger, one with no day, one that was called off, and what somebody close does alone, a move, a flight, an exam, a shift. The bars were written down first. The records were sealed, sha256 `e2bf1b5e6e9af227…`, each was read three times by the old and by the new instruction on 2026-12-29, and they are used up. They are not in this repository.

| sealed, three readings each | before | after | bar |
| --- | --- | --- | --- |
| ceremonies of somebody close | 43 of 78 (55%) | 76 of 78 (97%) | at least 90%, and 20 points more: held |
| written though it must not be | 15 of 111 (14%) | 8 of 111 (7%) | at most 5%: **not held** |

Half as much is written wrongly as before, and still more than the bar allows. What it was has not been looked at, since the records are sealed.

**Whether anything else got worse.** The 120 practice records of `research/kayit400` and the 14 of `research/dil` were read again: see C187 in `docs/DECISIONS.md`.

`alistirma.json` holds 16 records for practice, written by whoever wrote the rule. On those it went from 62% to 97%.

```
cd apps/web && node --import tsx ../../research/dil/olc.mts ../../research/toren/alistirma.json 5 --ayrinti
```

It needs `ANTHROPIC_API_KEY` and costs about two cents. Everybody in it is invented.
