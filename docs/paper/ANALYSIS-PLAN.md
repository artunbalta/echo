# Analysis plan: ten people, two days

20 December 2026. Written before anybody real has played. Every number about people below is a rule or a calculation, none is a result. What has been tried so far was tried on invented walkers (`packages/sim`), and no test on invented walkers stands in for T3 or T4.

This is a plan, fixed in the repository by its date and its commit. It is not registered anywhere. Whoever wants it registered can put this file on a public registry before the first of the ten plays; after that it may not be changed, only departed from, and every departure is told (section 9).

## 1. What is asked

People walk about in a village in their browser for twenty minutes. A frozen network that has learned what invented walkers in general do sees what they see, ten times a second. Beside it, one point moves: it learns from what this person does and from nothing else. Nothing is asked of the person.

| | Question | In the owner's plan |
|---|---|---|
| **T3** | Out of ten points, each made of one person's first day, is the one least surprised by a second day the point of whoever played it? | at least 5 of 10 |
| **T4** | On a second day, where something changes, is the person's own point less surprised than people in general? | for at least 9 of 10 people |
| **T5** | Shown two echoes, does somebody who knows the person say which one is theirs? | more often than a coin, one-sided 95 % |

T3 decides. If it fails, what is learned is not the person yet. Then the senses and the shared network are put right first, and no skill is taught to any echo.

## 2. Who, and how they play

- **Ten people** who know the owner, each on two days. At least twelve hours lie between the end of the first and the beginning of the second; the next day is meant, and a week is as good.
- **Twenty minutes** each day are asked for. Fewer than ten on either day and the person is replaced (section 6).
- **Two villages, the same two for everybody.** Day one in Drurnscree (`/parcel/84dcee5ffffffff`), day two in Senstrand (`/parcel/843f6a1ffffffff`). If each came back to a village of their own, the test could pass by knowing the place: the control in section 5 would not notice, since the place is handed round with the day. On invented walkers the place turned out to weigh little: the points of others who had learned in the village where a day was walked were 12 bits a day less surprised than the rest (standard error 9), and the walker's own 154 (14). For people nothing is known, so the door is shut.
- **The same kind of device on both days for everybody:** a computer with keys, and a mouse or a touchpad. A thumb moves the camera differently, and a test with five thumbs and five mice could pass by telling them apart. Which of the two, mouse or touchpad, is written down for each, and who changed it between the days is replaced. (Put down on 20 December 2026; nobody had played yet.) All ten use the same of the two: a point that knew nothing but mouse or touchpad would be right for five or more of ten about three times in a hundred if they were five and five. Where some used the other one after all, how many goes into the file and is said beside the result.
- **They play the whole of both days themselves.** The echo is not let out, and not watched, on these two days. If it kept somebody's body all the same, those ticks are marked in the file: they are neither learned from, nor asked about, nor counted as minutes. An echo walks as the point says, and the point asked about its own walking would know itself again.
- What they are told: "Walk about as you like. There is nothing to win, and no wrong way to do it." Not told: what is measured about them. Told, before they begin: that their movements are recorded, for what, who sees it, and that they can have it erased at any time, also after the second day.
- They sit down at the table, the page `/ten` on the owner's own computer, where the village is the seed's alone: whatever keys of a live village are on that computer, at the table there are none, so nobody meets what other people left there, the villagers answer with the lines they have by themselves, and nothing is sent anywhere (`infra/table.mjs`). (Put down on 20 December 2026, when the table was made. Nobody had played yet.) It holds to this section by itself: everybody begins as nobody the village has met, in the village of that day; the second day opens twelve hours after the first has ended; the echo is left out; the kind of device is asked each time, and the other one is not let in on the second day; and nothing can be counted before ten people have both days. Whoever played elsewhere saves each day as a file from the page `/walk`, and the file is put in at the table. Such a file does not say which device it was, nor which build of the village: whoever puts it in asks, and writes both down. Nothing is sent by either page.

## 3. What is frozen

- The shared network: `packages/brain/weights/v1.json` (SHA-256 `170361d8e2a93dacbc4ffd80a178c557bec4377dcb72c1fcbbed40c22bf51a9f`). It has never seen a real person. It is not changed between the first file and the last result. **A network trained on any of the ten is never used to test any of the ten**: the next one (S1) learns from them only after T3 and T4 have been counted.
- The code that counts: `packages/brain/src/friends.ts` as of this commit, and everything it uses. The table and the script `scripts/friends.ts` both count with it, and gave the same numbers to the last digit for ten invented walkers.
- **The village itself: one build for everybody, on both days.** How the villagers walk and what stands about is part of what a body meets. If some played both days before a change to it and others both days after, their points could be told apart by the change, as by a village or a device, and handing the days round would not show it. So the commit it is built from is written down before the first of the ten plays, and that build stays until the last file is in. Forenod builds anew by itself at the next start when anything in the folder of the site has changed, so the ten play from a copy in which nobody works. The table writes down the mark of the build each day was played in, and says so beside the result if there was more than one. It is a mark of the whole site: the same mark means the same village, and another need not mean another. If what a body meets has to change in between, all begin again, with both days, also those who had finished: two old days beside two new ones are just what must not be. What no body meets (a page beside the village, a word in a menu) may change, and is told.
- The point begins empty for everybody and has no setting that is chosen for a person.

## 4. What is counted, exactly

The button on the table does all of it. For saved files it is, in `packages/brain`, `node --import tsx scripts/friends.ts <folder> --who people --out ../../docs/paper/human.json`. `--who people` says that real people played, as the box beside the button does: a file does not know.

**Surprise.** A moment is guessed before it is learned from. What was then done costs −log₂ of the chance it had been given. Five questions: where the body is a second later and whether it jumped; how the eye turned and what it looked at; which act was begun, or none; where they were headed; what they did about people. The body and the eye are asked once a second, since ten ticks a second say the same thing ten times; every act that was begun is asked about, and the tenths of a second in which one could have been and was not, one in ten, counting ten times. Left out is the time when nobody was there: once no hand has touched anything for ninety seconds, until one does again; and standing still while a page lies over the world to be read. The village marks it in the file as it happens.

**The point as the first day left it.** The first file is learned from, from its first tick to its last. Then time passes (`leave`): what was only today is let go. After that nothing is learned any more. On the second day the point is asked and stays as it is.

*Why it must not go on learning.* A point that learns on the second day is soon right about whoever that day belongs to. On invented walkers whose second days had been given to the wrong points, T4 passed ten times out of ten when asked that way. (Found on 20 December 2026, before anybody real had played; section 17 of the owner's instruction left it open.)

**T3.** For each second day, the bits of all five questions together, over all moments, under each of the ten points. Named is the point with the fewest. Passed with five or more right, of ten; with n people, with at least n/2 right.

**T4.** For each person, over the moments of the second day at which something changed (another way to go, another turn of the eye or thing looked at, an act begun, a goal set, something done about a person): the mean of [bits of people in general − bits of the own point], each for *which* change it was, given that there was one. Passed if it is above nothing for nine or more of ten; with n people, for at least 0.9 n.

**T5.** When T3 has passed. Each friend is shown two echoes once, side by side, two minutes, in a village neither of the two people has walked in, at the same hour, from the same spot: one is of somebody they know well, the other of another of the ten, drawn by lot from those whom they know less well or not. Each echo plays by its person's point as the two days left it. Which stands left is drawn by a coin. They are asked which is the person they know. One answer a friend. Counted are the right ones, against a coin, exactly.

*The page `/which` asks something else, of two kinds.* (Put down on 20 December 2026, when the page got its second kind. Nobody had played yet.) It draws from above forty seconds of two echoes in the village without a screen. The whole test is in a link.

- **(a) Beside somebody invented.** Whoever can tell a real person's echo from an invented one's is right there without knowing whose it is: the gap of section 7 again. So it is a game. Its answers are counted without a bound, and all that may be said of them is: "A friend could tell my echo from an invented one's."
- **(b) Two real people.** Whoever opens such a link and has ten minutes of their own in that browser can put their own echo in the invented one's place. The seed, the hour and the starting place stay. The first one's walk stays to the last bit as it came. The order is drawn anew, and out comes a new link, in which one bit says that both are real. The next friend is told before answering that two real people walk, and after it that the other is somebody real, and not who. These answers are counted apart from those of (a), with the exact one-sided 95 % bound. Each friend needs a link of their own: several answers to one link are one test, seen several times.

How (b) differs from T5 as it is written above:

| | T5 | `/which`, (b) |
|---|---|---|
| how long | two minutes | forty seconds |
| where | a village neither of the two has walked in | the village of the link, where everybody plays their first day |
| who the other is | another of the ten, drawn by lot, whom the friend knows less well or not | whoever opened the link. The friend has the link from them, so they may know them as well, and be right by that |
| what the echoes are made of | two days of twenty minutes each, on a computer | whatever each of the two has played in that browser, from ten minutes on, with whatever device |
| which walks | as they come | thrown again until a walk is twelve metres long |
| how it looks | side by side in the village | two drawings from above |

**T5 as written is the one the paper counts**, and its thresholds stay as they are. The answers to (b) are reported beside it, for themselves, as exploratory. They are never added to it and never stand in for it. Where their bound lies above a half, what may be said is: "Friends could tell my echo from another real person's, in forty seconds seen from above." T5 itself has no page yet. It has to be made before the first friend is asked, and to do what is written here.

## 5. Luck, and the control

| | Passed at | By luck alone |
|---|---|---|
| T3 | 5 of 10 | 0.0037 at most (names handed out at random; exact, whatever the days pick). 4 of 10: 0.019; 3 of 10: 0.080 |
| T4 | 9 of 10 | 0.011 (ten coins) |
| T5 | 15 of 20, or 26 of 40, or 37 of 60 | 0.05 at most |

The owner's plan gives 0.0016 for T3. That is ten separate chances of one in ten; handing ten names round is another thing, and 0.0037 is right for it. The rule does not change.

**The control.** The same count with the second days handed round so that nobody has their own: the button beside the result, with the five orders 1 to 5, or the script with `--shuffle`. T3 must then come out near one of ten: three or more right in two of five different shuffles would mean that the test leaks (by luck alone that comes about once in twenty), and then neither T3 nor T4 is reported as passed, and the paper takes no number from that file (`fill.mjs`). T4 is *not* expected to fall to half under the shuffle: see section 7.

## 6. Who is left out, decided before their files are read

1. Less than ten minutes on either day that they played themselves.
2. The second day begins before the first has ended, or less than twelve hours after (the script refuses).
3. The same walk handed in twice (the script refuses).
4. Somebody else had the device in their hand for part of it, by their own word.
5. Another kind of device on the second day, or another village than the two.
6. A file that the script refuses to read. (What the page showed, or which network it ran, does not matter: both days are read again from what was recorded, with the network of section 3.)

Whoever is left out is replaced by the next person asked, until there are ten. How many were left out, and for which of these reasons, is reported. Nobody is left out for how they played: standing still for twenty minutes is play. Whoever asks to be erased is erased, and replaced if the counting has not been done.

The ten are counted once, together, when the last second day is in. If anybody looked earlier, that is told. The table does not count before, and how often it has counted goes into the file.

## 7. What T4 cannot show by itself

People in general were learned from invented walkers. Every real person may differ from *them* in the same ways. Then every point beats people in general, also the point of a stranger, and T4 passes although nothing in it is the person's own.

So a second number is reported beside T4, with the same rule: is the person's own point less surprised at changes than **the mean of the other nine people's points**? T4 is called passed if its own rule holds. It is called *theirs* only if this holds as well.

And one that needs no counting of names: are all ten points together less surprised by their own days than by one another's, when the days are handed round 20,000 times? It finds weaker likeness than T3 does. It decides nothing by itself.

## 8. How large an effect this can find

| If the chance for one person is | 0.3 | 0.4 | 0.5 | 0.6 | 0.7 | 0.8 | 0.9 | 0.95 |
|---|---|---|---|---|---|---|---|---|
| T3 passes, ten people | 0.15 | 0.37 | 0.62 | 0.83 | 0.95 | 0.99 | 1 | 1 |
| T4 passes, ten people | | | | 0.05 | 0.15 | 0.38 | 0.74 | 0.91 |
| T5 passes, 20 friends | | | | 0.13 | 0.42 | 0.80 | | |
| T5 passes, 40 friends | | | | 0.32 | 0.81 | 0.99 | | |

(`scripts/math/luck.ts`.) So ten people are enough to find a point that knows its person more often than not, and too few to find a weak likeness. **T4 is the hard one:** it fails six times in ten even where it is true of eight people in ten. That is a property of the rule. It stays as the owner set it, and the share itself is reported with its interval, whether it passes or not.

**More than ten.** The rule stays the one the script counts by: half of them right, whatever their number. With twenty that is ten right, which is as hard as five of ten where the likeness is middling (0.59 at 0.5), harder where it is weak (0.05 at 0.3) and surer where it is strong (0.98 at 0.7). But five right of twenty are already as far beyond luck as five of ten (0.0037), and at 0.3 that many come 76 times in 100. So beside the rule stands how rarely luck does as well, which the script prints, and twenty people can show a likeness that is too weak to pass: "better than luck, and fewer than half". If more than ten can be found, twenty is the number to aim for. The number is fixed before the first file is read.

**On invented walkers** (`scripts/study.ts`, 60 of them, kept apart from the training, two days in two villages, twelve minutes each): of ten drawn at random 8.0 are known again (95 %: 7.0 to 8.9), and 99 of 100 such groups pass T3. One minute of the first day already gives 6.0. At changes the own point beats people in general for 54 of 60, and the mean of the others' points for all 60; 74 of 100 groups of ten pass T4. A point that knows people as well as these walkers would pass T3 nearly always and T4 three times in four. But invented walkers were made by us to differ, and nothing follows from this about how much people do.

## 9. What would count as failure, and what then

- **T3 below 5:** "The point does not know its person." It is written down and published with the number. No skill is taught, no echo is shown as being like anybody.
- **T3 at 5 or more and the control leaks:** no result. The leak is looked for.
- **T3 passes and T4 fails:** "Ten people can be told apart; that the point foretells them better than people in general does was not shown."
- **T4 passes and the comparison with the other nine does not:** "It has learned what real people have in common. That it is theirs was not shown."
- **T5 not above a coin:** "A friend cannot tell." The word *echo* in the sense of somebody's likeness is then not used for it.

Departures from this plan are listed in the paper, each with its reason and with what the plan would have given.

## 10. Exploratory

Looked at, reported as such, and no claim rests on any of it: which of the five questions tells people apart; how many minutes of the first day are enough (the point after 1, 3, 6, 12 and 20); mouse against touchpad; the point that goes on learning on the second day; the half without a last dimension and the learned half, each alone; how far people lie from people in general next to how far invented walkers do; what friends say on the page `/which` when two real people walk there (section 4); and whether, of two echoes, the person's own is the nearer to their second day in nine plain facts of a walk (`packages/sim/scripts/alike.ts`), as it was for invented walkers 65 times in 100.

## 11. The files

They stay on the owner's computer, in the browser the table stands in, under any name but the person's own. What is kept for the paper is `human.json`, as the table saves it: numbers, no name, no movement. Whoever types to a villager is asked there whether the timing of their typing may be kept as well; where they say yes it is in their file, and nothing in this plan looks at it. A movement record can name somebody as a fingerprint does (docs/paper/RELATED.md, 10), so the files are erased when the paper is done, or earlier if their person says so, and no file or point is ever published.
