# How many directions does a person have?

One exploration behind [docs/MODEL.md](../../docs/MODEL.md): is it worth keeping a person as a point in many directions, or would a handful do? It uses the answers of 2,058 adults in the United States to more than 500 questions (Twin-2K-500, Toubia et al. 2025, CC BY 4.0).

```
python3 research/deeds/fetch.py               the data, once, into research/deeds/data (not committed)
python3 research/directions/directions.py     prints the tables below
```

Some of one person's answers are shown and the others guessed from how everybody else's go together. Whole questions are held out, and people too. Share of the difference between people that is guessed right, for 228 decisions:

| Answers seen | 1 direction | 2 | 5 | 15 | 30 | 60 | all |
|---|---|---|---|---|---|---|---|
| 10 | -0.1% | 1.4% | 2.9% | 3.8% | 4.0% | 4.0% | 4.0% |
| 40 | -0.1% | 3.5% | 7.3% | 10.4% | 11.1% | 11.2% | 11.4% |
| 160 | -0.1% | 4.9% | 12.5% | 18.0% | 19.3% | 19.8% | 20.1% |
| 320 | -0.1% | 5.0% | 13.1% | 18.9% | 18.8% | 19.5% | 19.0% |

51 directions stand out from what shuffled answers would show. 13 hold 80% of what people share, 20 hold 90%.

`bars.ts` in this folder answers another question, with made-up people only: how often the guess is clear enough to be acted on when an agent asks, and how often that is right. `npx tsx research/directions/bars.ts 21` prints it.

**What it does not show.** The survey asks about money, judgements and purchases, and nobody in it is followed into their work. The answers are put on a straight scale, which the game does not do. Nothing was registered before it was run, so these numbers are a reason to build it this way and not a test of Forenod.
