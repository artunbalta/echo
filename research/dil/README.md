# A life told in English (C186)

What of a telling in English reaches the goals and the calendar? A separate writer invented 28 tellings, half of them whole lives and half single days, from people of many countries, and marked in each what has to be written down and what must not be. Half of them (`alistirma.json`) are for practice. The other half was sealed before it was read, sha256 `984ac2c0e0560ec8…`, was run once on 2026-12-29, and is used up. It is not in this repository.

The bars were written down before the sealed half was run: at least 70% of the goals, at most 10% of what must not be written, and no fewer things caught in all than before.

| sealed half, three readings each | before | after |
| --- | --- | --- |
| goals | 36 of 78 (46%) | 62 of 78 (79%) |
| out of whole lives | 58 of 114 (51%) | 92 of 114 (81%) |
| out of single days | 65 of 84 (77%) | 71 of 84 (85%) |
| written though it must not be | 2 of 132 (2%) | 7 of 132 (5%) |
| written and in neither list | 6 | 18 |

What changed is one rule and no prompt. A goal without a day was let go where its title shares no word with the page. The titles are Turkish, so a page in English lost nearly half of its goals. On such a page only a title carried over from the shown example is let go now.

The people are invented and one writer wrote them all, so this says how the reader does on these tellings and not how it will do on everybody's.

```
cd apps/web && node --import tsx ../../research/dil/olc.mts ../../research/dil/alistirma.json 3 --ayrinti
```

It needs `ANTHROPIC_API_KEY` and costs about two cents.
