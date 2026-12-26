# Unasked: what was to be counted, and how

Written before the held-out entries were opened. The desk reads a diary nobody wrote for it, hears what is being turned over,
lives both sides of it in the background and says what comes of each. Three things can go wrong, and each has its own count.

## 1. Does it hear it?
`entries.py` has the model on this computer write diary entries from a card: a topic (or none), a stance (weighing, decided, let go,
somebody else's), a style and an ordinary day around it. The card is the answer. 420 practice entries were read while the rules were
written; 600 more, from another seed, are counted once with `count.mts`, before anybody looks at one.

* heard: of the entries with a plan of their own in them, how many gave that topic; and how many the stance as well
* false alarm: entries with no plan that gave one
* somebody else's plan written down as theirs
* **The line:** under 85% heard, or over 5% false alarms on entries without a plan, the rules are not enough and a small trained
  reader is tried in their place. What is already done (moved, married, started) is not counted as heard.

## 2. Does it know how they are?
`how.py` writes four weeks of somebody who is well, badly, neither, sliding or getting up: 40 people to practise on, 80 held out.
The desk has five sentences for it; guessing gives 20%.

* the right one of the five
* the turn noticed, where there was one
* the opposite said: well to somebody who is badly, or badly to somebody who is well. **The line:** over 10%, the sentence is softened
  or left out.

## 3. Does it read the day?
`day.mts` holds the rules in the page against what a larger model read from the five-year diary. Days before 900 were used to write
the rules, days from 900 on are counted once.

## 4. What moving, changing jobs and moving in together do
`pull.py` and `turns.py`: graduates aged 22 to 36 in the American panel, each who did it beside others like them who did not,
one and five years on. A gap whose range covers zero is said to be no difference that could be measured.
