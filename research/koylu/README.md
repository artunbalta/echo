# Which model should the villagers speak through? (C187)

Everybody grown in the open village, eleven people, was asked about their family, their brothers and sisters and their past, once in English and once in Turkish. A second reader (`claude-sonnet-5-6`) held what they said against the facts they had been given, and counted what contradicts them or names somebody or something that is not there. Small things of a day, the weather, the soup, are allowed. 2026-12-29.

| model, effort | talks with something wrong | a reply costs | half of the replies within |
| --- | --- | --- | --- |
| `claude-opus-5-5`, low | 1 of 22 | $0.0091 | 3.8 s |
| `claude-sonnet-5-6`, low | 1 of 22 | $0.0045 | 2.1 s |
| `claude-haiku-5-5`, medium | 5 of 22 | $0.0004 | 2.4 s |
| `claude-haiku-5-5`, low | 5 of 22, then 4 of 22 | $0.0003 | 2.0 s |

What a reply costs and how long it takes was measured apart, over six talks of five lines each. So it is Sonnet: as true to its own life as Opus here, for half the money. 22 talks are few, and between 1 and 1 nothing can be told apart; between 1 and 5 not much.

Before this, both settings of Haiku let a married woman speak of her husband as "my wife". The facts said "You are married to Dri" and never whether she was a woman. They say it now, and whether a child is a son or a daughter, and that there are no children where there are none. In the 110 talks since then the second reader found no husband taken for a wife.

```
cd apps/web && node --import tsx ../../research/koylu/olc.mts claude-sonnet-5-6:low claude-haiku-5-5:low
```
