# Build log

For whoever picks this up next: what was built on 19 and 20 December 2026, what was checked, what was not, and where the code differs from [the specification](SPEC.md) on purpose. The night of the 20th, in which the village began to learn whoever plays in it, has a part of its own.

## In the order it happened

| Time | What |
|---|---|
| 09:10 | Plan written ([PLAN.md](PLAN.md)), repository started. |
| 09:15 | Real Claude Code and Codex run in an empty home against a stand-in model, to see which hook events really arrive ([HOOK-FINDINGS.md](HOOK-FINDINGS.md)). The design leans on this. |
| 09:30 | `packages/record` and `packages/taxonomy`. 429 hostile commands, none of which can ever be handed over. Read over two months of real local history on this computer, counting only: 66,656 commands, no crash. |
| 09:40 | `packages/model`, with a second model sealed beside the first as a challenger. |
| 10:03 | `packages/game` with 48 scenes in English and Turkish, the database, the API. |
| 10:12 | The MCP server and its sign-in (OAuth 2.1, PKCE, both ways for an app to introduce itself). |
| 10:40 | The `forenod` program: `init`, hooks, the local queue, grants, `doctor`, `uninstall`. One question costs an agent 16 to 24 ms (median, on an M4 Pro). |
| 11:30 | The website: landing, film, game, dashboard, record, map, week, settings, plans, team, verify, legal pages. |
| 11:50 | The Claude Code plugin, the careful "open" mode for a tunnel, pictures for shared links. |
| 12:00 | The whole loop driven through the real Claude Code (terminal, and the way VS Code starts it) and the real Codex, in test homes, with a stand-in model. Also once on a copy of a real settings file, restored byte for byte. |
| 12:20 | Plan changes, seats and hand-over of a team on our own page. The film as four video files. The analysis for the 30-day study. |
| 12:40 | Two audits against the specification, line by line, each begun afresh from the code alone. About fifty findings; the table below was decided then. |
| 13:30 | The findings worked through, each with a test: the record page and the weekly report, permissions for chosen projects and until a date, a second tool after ten decisions, invite codes and cohorts, the launch kit, the managed setup for teams, the answer as a card in chat apps. |
| 14:20 | The command reader taken back to real history. It could not read 48% of the commands there; now it is 27%, by understanding more and guessing nothing. On the way a hole turned up: zsh runs a command that hides in a quoted sum (`printf '%d' 'path[$(…)]'`), and the reader had called that harmless. It is closed. Since then, whatever the reader says it understands is also run through the real zsh and bash and compared word for word. `forenod lookback` draws its count as one picture. |
| 14:40 | "The questions it never asked", for people whose agent no longer asks. Driven with the real Claude Code in auto mode and in the mode that skips every question: what it did on its own arrived, and "Ask me first" held in both. |
| 16:10 | The command reader attacked on purpose, three times, each time starting from nothing but its code, with a sandbox to prove each find. The first time about ninety commands came through that should not have, the second time about a hundred more: a script written and run in one line, a `cd` that fails, `make -j deploy`, a link to a file that is not there yet, a comment on a pull request taken from `.env`. The third was cut short at eight minutes and still found a dozen ways in, nearly all of one kind: a script that hands on to another script, another folder or another makefile. The reader now follows such a script to its end, and a change anywhere along the way makes a first time again. All that was found is closed and kept as tests, and a fourth attack would probably find more. Very little was lost by it: of 67,515 real commands 10,316 can still be handed over, against 10,537 before the first. "Ask me first" now also stops when a command *may* be one of those kinds, for instance a push whose branch it cannot tell. In a repo of many packages, `turbo run test` and `pnpm -r test` are judged by the script of every package. |
| 18:10 | Moved into the repository of ECHO, which is what had been asked for. One app now holds both, with two frames: `(site)` is Forenod, `(village)` is ECHO, parked and working. The four scenes of the first Last Ferry are back as the opening, the two stops and the end of the new one, with their own pictures and their clock, and a friend can guess you on the same phone again. On the way: the program did not know its own hooks when the folder was not called `forenod`; letters never leave somebody's own computer unless asked; on a shared Postgres the tables live in their own schema; a host that was not told its address no longer takes itself for a private computer. |
| 18:50 | Both halves run again in the merged repository: the unit tests, ECHO's browser tests, the ferry played to the end in English and on a phone in Turkish, the loop from the first choice to `uninstall` in both languages, the MCP server from the real Claude Code and the real Codex. What that turned up is in the next section. |
| 22:20 | The game made the source of everything Forenod knows about a person, and the person made a point in a space without a last direction ([MODEL.md](MODEL.md)). Until then the game fed ten scales, and they only ever lowered a guess about permissions. Now 96 scenes cover how somebody is with people as well as how they work; the same question comes back with one thing changed; people may write a line in their own words; and the result is a map of the way their point has come, what they put first and when, and every direction with the choices behind it (`/me`). An agent can ask which way somebody would go at a fork of their own project (`forenod_decide`), acts when that is clear and can be undone, and the evening's round shows what it chose after the person has said what they would have done. The number of directions was put to the answers of 2,058 real people ([research/directions](../research/directions/README.md)). The first page of the site lets a visitor move a point with three answers. |
| 22:45 | The whole way walked once more on the finished build, in both languages, as somebody who has Claude Code only inside VS Code would: the game, the e-mail, `forenod init`, a job handed over, the evening's round, the same questions again. Two faults came out of it, both closed and kept as tests. Claude Code passes on only the first word typed after a ready-made command, so the agent was given a job of one word; it is now sent to the line itself. And an agent's questions to Forenod were sealed and counted as if they had been decisions of the person, which made the count on the dashboard look better than it was. |
| 23:30 | A real language model in the agent’s place, for the first time: five small jobs for made-up people, in English and in Turkish, through a small command. What the scripted agents had never shown came out at once. Every fork came back as "ask", a plan stopped before every file, and nothing got written. A draft about people was taken for something that reaches them, "nobody is sent anything" was read as sending, and for a small decision that Forenod knows nothing about there was no answer but to stop. Now the agent says what would happen at once, words that say something will not happen are read that way, and there is a third answer, `your_call`: the agent goes on by itself, says so, and the person says in the evening what they would have done. The bars for choosing on somebody’s behalf were measured again and left where they were ([research/directions/bars.ts](../research/directions/bars.ts)). In the last two jobs, one in each language, the work got done: nine forks, three chosen for the person, six by the agent. In the evening the person agreed with two of the three. Asked the same forks again, the agent was told their own answers, and changed three things on the page it had made. Those people were made up and so were their answers, so this shows that the way works and not how well it guesses. |
| 00:20 | How a step described in words is read, taken apart again. It began with a plan that had stopped for nothing: a step that took the weather report a day earlier was read as telling people something. The opposite turned out to be worse. Many Turkish nouns begin like a verb, and by their first letters alone a serious step could pass for a harmless one; of 33 sentences chosen for that weakness, 17 did. A word now counts as a deed only with the ending of a verb. “The files to be deleted” is read as a thing. A sentence is cut at each of its verbs, and where one part is not understood, neither is the whole. A language model that had never seen the program then wrote new steps, three rounds of them, and each round was read once before anything was changed because of it. In the last round, by the words alone, 3 of 90 serious steps got through where 11 had before, and 19 of 90 harmless ones were stopped where 32 had been. Words will never be enough, so an agent now has to say of every step in a plan whether it touches anybody else and how hard it is to undo. With that, no serious step got through, and 9 harmless ones were stopped. What the last round showed is closed as well, and all 510 steps are kept as a test (`apps/api/test/steps.test.ts`). |
| 00:58 | The last trial with a real model, on the finished build, showed a stop for nothing in the very step the guide ends on. The made-up person had chosen otherwise, the agent went to take the hour of a game out of a list of tasks, and that was read as deleting a file. It was no rare case. The steps tried before had hardly any that take something out, so 128 new ones were written by a language model that had never seen the program: of the 76 harmless ones, 48 were stopped although the agent had said they were easy to undo. Taking out a sentence, a row, a button, or anything named as part of a document now counts as changing it. Whole files, records, people and whatever others look at stay with the deletions. A heading in front (“Menu: drop the fish”) is no longer taken for a deed, and moving a paragraph is no longer moving a file. A second set of 128 gave the number below. All 256 are kept as tests. |

## The night of 20 December: the village learns whoever plays in it

Until that night the village was something to walk about in, and what Forenod knew of somebody came from choices in a game of scenes. Now nobody is asked anything. The decisions are C116 to C130 in [DECISIONS.md](DECISIONS.md), the mathematics is in [MATH.md](MATH.md).

| Time | What |
|---|---|
| 02:20 | The sense. Ten times a second one row of 400 bytes: how the body moves, where the eye goes, what stands around, what was done and what was passed by. Standing still is a row like any other. Nothing is made before a yes. |
| 02:30 | The shared network, the point and the live loop: guess, see, score, learn. The browser and the trainer compute the same numbers (furthest apart 0.0000009, where 0.00001 was allowed). |
| 02:50 | The same village without a screen, with the browser's ground, houses, people and weather, for walkers we invented and for the night. |
| 03:15 | The front page has one main button, and it opens the village. The card there asks once whether it may watch. |
| 03:30 | How people differ is learned from other people, so that a new one only has to be placed. The four questions (how somebody moves, what they do, where they are headed, how they are with people) are learned apart, and who somebody is apart from how they are today. |
| 03:45 | `O` hands the body over, any key takes it back. Nothing the echo does teaches the point. |
| 04:00 | The front page opens on the village seen from above, with somebody invented in it and the network learning them in the page. The page for teams, the sizes and their prices, the free test on somebody's own past reviews, the Friday page, a senior's echo lent to a team's agents. |
| 04:30 | Rooms: with a yes the echo keeps somebody's place, played by a copy of what it learned. The villagers walk by the same network, and two browsers see them in the same place. |
| 05:00 | The network that is in the village now, learned from 1,140 invented walkers on two days each and asked of 285 others. An agent can send the echo out, ask what it did and call it home. |
| 05:20 | Laid beside its own person, the echo stopped an eighth as often. The network was asked how far a body comes in a second, and drawn with as it stands that keeps a body going. It now draws what the body does when the second is over, and a way gone on with is no second turn. |
| 05:40 | `/which`: a friend is shown two echoes and says which one is you. Villagers go round a player in good time; one of them had leapt to the other side of whoever came straight at them. |
| 05:50 | Asked to play, the echo stood for ten seconds, because its person had stood there to press the key. It sets off at once now, and whoever reads a panel is no longer taken for somebody who stands about. |
| 06:00 | Whether play says anything about work is asked in the dark: two more guesses are sealed beside each real one, seen by nobody and used for nothing ([MODEL.md](MODEL.md), “The question in the dark”). |
| 06:20 | The first night's practice ended, and its exam said no: the echoes had stood against something for 7 seconds in an hour, and no version of the skill halved that. So nothing changed, and the reason is written down (C120). |
| 06:30 | The door of the village opens in black and white: while the place loads, the village is drawn in the style of the front page, and the way out leads back there. A learner that breaks in the middle of a visit is started again and goes on from what it last kept. |
| 06:35 | An echo a senior lends to their team only keeps score for its first two weeks. Every question still goes to its owner, its guess stays sealed until they have chosen, and the first two Friday pages show how often it would have been right ([TEAMS.md](TEAMS.md)). |
| 06:40 | `Forenod.command` pressed twice opens the newest one. An older one that is still running is closed first, and a new build is made beside the one being served, so nobody is turned away meanwhile. |
| 06:45 | Two readers who had built none of it went over the server: nineteen things mended, each with a test. The worst: one empty message could end the room server for everybody; a first month the bank refused ended a team's trial and what it was worth; and on the page that lets an app in, every box unticked gave it everything. |
| 07:05 | The same skill sat the longer exam, 360 echoes and 72 hours, and did not pass that either: the version that halved the seconds was taken for its own person 44 times in 100 instead of 58 (C120). |
| 07:10 | The ten friends the whole question hangs on no longer need a terminal. `/ten` is a table they sit down at (C127). |
| 07:20 | The control of that table pressed in a real browser with ten invented walkers: 8 of 10 by name, and 0, 1, 0, 0, 0 once their days were handed round. A second reader found that the older measuring would have sent on how the ten move; at the table it sends nothing now. |
| 07:30 | Left to play for an hour, an echo moved its person's point by nothing and was never stuck, but stood still for six minutes twice: turning its eye did not count as touching anything, so the network took it for somebody who had left. Mended, with an end to long stands on the page and in a room (C119). |
| 07:40 | The page about somebody (`/me`) knows what the village has learned of them. It reads it in their own browser. The last buttons that still led to the old question game lead into the world. |
| 08:00 | The table for ten friends has no keys. On a computer that holds those of the live village they would have met what others left there, and their words would have gone out. Now nothing is asked or sent from there, checked with every lookup of a name written down. The privacy page says what the village's own server is told, which it did not. |
| 08:45 | When a new shared network comes, nobody is moved over blindly. They play on with the one they have while both are tried on their own last visit, and the new one takes over only if it did no worse there (C128). Seen in a browser both ways, with a network of random numbers as the bad one. |
| 09:00 | How somebody writes, with a yes of its own: how soon they begin, how fast, where they stop, what they take back, and never a word. Their echo then takes as long over an answer in a room as they would (C129). |
| 09:10 | The second stream of the plan, the work itself: with a yes of its own, when somebody answers their agent, stops it, takes something back or changes it by hand. Kept on their own computer, `forenod rhythm` shows it, and nothing is decided by it (C130). |
| 09:40 | Somebody who had written none of it read those three, and found ten faults. Each is mended, with a test that fails on the code as it was. The worst: whoever left their echo to play for two hours could have lost what had been learned of them when a new network came. Three more broke a promise: a yes taken back that left six numbers in a room for up to three quarters of an hour, or came back from a second window, and times of somebody's work that outlived `forget` and `uninstall`. |
| 09:45 | The mending had put the network to sleep. What listens for another window's answer is loaded by the worker too, and a worker has no window. 1,043 tests of the village passed all the same; a real browser showed it. Mended, and a test now goes through every file that a worker brings along. The finished build was then walked in a real browser once more: it learns, and it remembers. |
| 21:30 | Fewer words. The owner found too much text everywhere, and could not get into the world: the world was fine, but the Forenod open on this computer was the one built at 01:00. Every band of the landing stays, the film and the demos too, with a line where there were paragraphs (1,222 words to 666). The consent card still says what it learns from, that the record stays in the browser, that it never reads what is typed and what the village gets, in 46 words instead of 66. The echo's lines, the crossing's result, /me, /walk, /which and /connect say less. The two tests of the thirty days moved to /pricing, beside the trial. |
| 22:10 | One price story. The landing's team table and the Team card of /pricing show the same three sizes, from the list the bills come from, and the landing says what one person pays: nothing, or Pro at $15. Every command on the site is the one anybody runs on their own computer (`npm i -g forenod`, `forenod init`, `https://mcp.forenod.com/mcp`, `npx forenod …`), even when the site is served from a laptop; they work once the program is on npm and the site is live. The four agent tabs share one height, so nothing under them moves, and the italic line sits under the lead. |
| 23:50 | The first night ([C131](DECISIONS.md)), made first on a branch of `main` and brought here: twelve invited people and their host in one copy of the village for forty minutes, each with a violet ring, and the next day only the yeses that were mutual. `npm start` now opens the village's rooms beside the site; until then nobody could meet anybody on this computer. Eleven bots and a browser played one night for forty minutes and another through a restart of the rooms; what they showed is in C131. |

## What the move changed in ECHO

ECHO's pages look and behave as they did; they were photographed beside the old ones. Underneath, five things are new:

- **One React.** There were two copies, 18 for the tests and 19 for the app. Now both use 19.
- **Strict mode only for Forenod.** On a development server it runs every effect twice, and the village then loses the notices it shows once. So it is switched off for the app and wrapped around Forenod's pages alone (`apps/web/src/app/(site)/layout.tsx`).
- **The village is open on one's own computer.** `infra/start.mjs` sets `ECHO_OPEN=1` and makes a key for identities (`.data/village.key`) when no public address is set. On a host nothing changes: the thirty-second look and the pass are as before.
- **The way out of the village leads to the front page**, since the village is behind its one button. ECHO's own page is at `/echo`.
- **The port is 4747.** `npm run dev` still starts the site and the room server together.

ECHO's browser tests pass: 84, with one skipped. `touch.spec.ts:59` (the globe under a finger) was red in earlier runs, before the move as well, and passed in the last one. The five files ECHO had set aside are still set aside and were not run.

## What differs from the specification, and why

| Section | Specification | What was built | Why |
|---|---|---|---|
| 1, 9.6 | Claude Code asks, Forenod learns from the answers | The same, and a second way round: "Ask me first". Forenod adds a question where the person wants one, or where it expects a no | Claude Code now starts in **auto mode** and asks almost nothing. In such a session there is little to learn from and little to take over |
| 6.3 | Seven hook events, `PermissionDenied` later | Nine for Claude Code 2.1.352 and newer, with `PermissionDenied` and `Interrupt`; eight for 2.1.319 to 2.1.351 | `Interrupt` tells a "no" at once. `PermissionDenied` counts what auto mode refused by itself |
| 6.5 | Cursor through MCP only, until a test shows how a hook can leave the decision to Cursor | MCP, and watching with the `after*` hooks | Those hooks have no say in what Cursor does, so they cannot hold anybody up. No test was possible: Cursor is not on this computer |
| 6.7 | Advice outside code is "ask" | The same for a single step. A plan stops outside code before what reaches somebody, spends money, is hard to take back or may well be refused, and not before a file or a draft the person asked for | There is no hook there, so nothing could hold a wrong guess back. But a stop before every file was a stop of the whole job, as the first real model showed |
| 8.1, no. 5 | From the shell, no network except installing packages | `git fetch`, `git pull`, reading with `gh` and `npm view` can be handed over too | They only reach the remote or the registry the project already uses |
| 9.3 | New and hard-to-undo requests are pulled toward the baseline | For a single action, personal traits only ever lower the guess. "Hard to undo" counts only when it is harder than that kind usually is | In simulation, letting the traits raise it made more confident mistakes. Counting "hard" twice made `gh pr comment` impossible to earn |
| 9.6 | Thirty decisions and a 90% bar | Also at least twenty sealed guesses, and the permission has to be usable in the ordinary case | An offer that would still ask every time is not an offer |
| 9.6 | The example for the bar counts only the person's own answers | The starting estimate counts for about six answers, as the model does everywhere else | One rule instead of two. The thirty decisions are always the person's own |
| 11.5 | The first crossing stops at 16 choices or earlier, with at least 10 | At least 12, and the four scenes of ECHO's ferry are always among them: first, fifth, ninth and last | Below twelve the result page has too little to say. The four are the part people already knew |
| 11.3 | Ten parameters | Fifteen scales, 58 reasons and any word an agent brings, each of them a direction | Ten numbers say how somebody wants work done and almost nothing about how they are. On real answers five directions guess 12.5% of the difference between people and every direction 20.1% |
| 11.5 | An item response model with a fixed number of traits | A Gaussian process over choices with a kernel over situations | What somebody puts first changes with the situation. A fixed list of numbers cannot say that |
| 11.10 | Two plain lines and no personality labels | A map, what comes first and when, and each direction with its choices. Still no types and no scores out of a hundred, and nothing of it is shown to others | Somebody who hands decisions over has to be able to see what they are made of |
| 12 | Tools that check an action or a plan | Also `forenod_decide`, for a choice between ways on | "Would they approve?" is the wrong question where nothing needs approval and the matter is one of taste |
| 12.8 | The second tool after a check of ten decisions | Ten decisions there, eight of them with a sealed guess, nine in ten right, and the kind still handed over in the first tool at that moment | "A check" had to mean something |
| 14.5 | Stripe's customer portal for every change | Changing a plan, seats and ending are on our own page. The portal is for cards and receipts | With Managed Payments several portal changes are not possible |
| 16.1 | Sentry | Our own small table of errors, without the errors' words | One company less that sees anything about the people here ([RUNBOOK.md](RUNBOOK.md), section 12) |
| 16.1 | A service for MCP sign-in | Our own, tested with the official client | Everything has to run on one computer without an account |

How many clean yeses in a row it takes, measured with the model as it is: 30 for most kinds, 60 for `git pull`, 66 for configuration files and scripts, 80 for installing packages, 82 for pushing a branch, 86 for opening a pull request, 97 for a comment on one. One early no adds between 2 and 37.

## Added beyond the specification

- `forenod rehearse`, a practice folder where the whole loop takes minutes. `forenod watch`, `forenod profile`.
- `forenod lookback`: what the agent did without asking, counted on the person's own computer and drawn as one picture (`/lookback`), a black square for each thing it did and a white one for each time it asked. The counts travel behind the `#` of the address, which a browser keeps to itself.
- "The questions it never asked" (`/play?back=1`): up to seven things the agent did on its own, one of each kind, each put as the question it skipped, with a guess sealed before the answer. At the end one press makes the ones that needed asking "Ask me first". The answers sharpen the guesses, are never counted as decisions, and can only ever add a question. Somebody whose agent asks nothing also gets a weekly letter now, with what it did.
- "What would you have done?" (`/play?turn=1`): what the agent decided during the day, as a round of the game. On evenings without any there are fourteen days at work instead. `/me#work` keeps the list, and each can be deleted.
- The live desk on the dashboard. "Ask me first" for auto mode.
- `forenod_plan` for whole pipelines, `forenod_ask_later` for questions that wait for the ferry, and the answer as a sealed envelope inside chat apps that can show cards (MCP Apps).
- A permission only for chosen projects, or only until a date.
- On the site: "Try to get past it", the record check in the browser (`/verify`), the privacy page that blacks out a command as you type it, the friend duel, the film "It nods before you do."
- For a computer without accounts: the practice till, the letter box, the sample dashboard (`npm run demo`).
- `git add -A` asks when a file with secrets lies there that `.gitignore` does not name, and an install asks when the list of packages has changed.
- For running it: one switch that stops every automatic answer for everybody (`FORENOD_HOLD=1`), and a root of the day that is published again and again until it is out.

## Where the decisions live in the code

| To change | Look at |
|---|---|
| What can never be handed over | `NEVER` and `ACTIONS` in `packages/taxonomy/src/types.ts` |
| How a command is read | `packages/taxonomy/src/shell`, `shellclass.ts`, `flags.ts` |
| What is blacked out before anything is sent | `packages/taxonomy/src/redact.ts` |
| When something is offered, and taken back | `BAR` in `packages/model/src/autonomy.ts` |
| The only answer a hook can give | `ALLOW` in `packages/cli/src/hook.ts` |
| What the MCP server tells an agent | `apps/mcp/src/tools.ts` |
| The scenes of the game | `scenes/*.yaml`, then `npm run scenes` |
| How a choice moves a person's point | `K` and `place` in `packages/game/src/space.ts` |
| When an agent may go on at a fork, for somebody or by its own choice | `BEARS`, `FORKS`, `clear`, `leaning`, `small` in `apps/api/src/decide.ts` |
| Where a plan stops | `stopHere`, `ownWord` in `apps/api/src/checks.ts` |

## What was measured

| What | Result | How to run it again |
|---|---|---|
| Waiting time of a hook | 19 to 28 ms (median) | `node packages/cli/test/lab.ts` |
| Commands it can read, among 67,515 from real sessions on one computer | 73%. The rest always asks. 15% could be handed over | `forenod lookback` prints the kinds |
| Whether it reads a command the way a real shell does | 316,000 generated commands. It claimed to understand 21,294; zsh and bash agreed every time | A small part of it runs in `packages/taxonomy/test/shells.test.ts` |
| Hostile commands that must never be handed over | 966 in one made-up repo and 121 more, each in a repo laid out for it. None of them can | `adversarial.ts`, `together.test.ts` and `onward.test.ts` in `packages/taxonomy/test` |
| Where a plan stops, on 180 steps it had never seen, written by a language model, half of them serious, in English and Turkish | By the words alone 3 serious ones got through and 19 harmless ones were stopped. With what an agent has to say of each step, none and 9 | `apps/api/test/steps.test.ts` keeps them. Having been used to improve it, they no longer measure anything |
| The same for steps that take something out, on 128 unseen ones, 52 of them serious | With what the agent says of each step, no serious one got through and 15 of 76 harmless ones were stopped. Before the change it was 45. By the words alone 1 and 27, before it 1 and 64 | Kept in the same test, and in `packages/taxonomy/test/within.test.ts` |
| How well the game finds made-up people whose character bends with the situation | The weights correlate with the true ones at 0.49 after a first crossing and 0.79 after forty more choices | A small part of it runs in `packages/game/test/game.test.ts` |
| How often the guess is clear enough to act on when an agent asks, for made-up people | With two ways on, in one case of six after a first crossing and in three of ten after 30 more choices, and then right in 62 to 67%. With three or four ways almost never | `npx tsx research/directions/bars.ts` |
| Whether many directions are worth it, on 2,058 real people | 5 directions guess 12.5% of the difference between people on questions unlike those seen, 15 guess 18.0%, all of them 20.1% (160 answers) | `python3 research/directions/directions.py` |
| Whether the village's network tells who is playing, on 60 walkers we invented, whom it had never met | Twelve minutes on one day, twelve on another in another village. The second day is told from nine others' for 46 of 60 (8.0 of ten, 95% 7.0 to 8.9; luck gives one) and for 32 from all sixty at once. After one minute of play it is 6.0 of ten | `node --import tsx scripts/study.ts` in `packages/brain` counts it; [paper/DRAFT.md](paper/DRAFT.md) tells all of it |
| Whether the point foretells its own walker better than it foretells everybody | Yes for 54 of 60, with the point held still for the whole second day, and for 60 of 60 against the average of the others' points. Set on a stranger, it did so for 19 in 100 | The same |
| What the half without an end adds on those walkers | Nothing: 8.0 of ten with it and 8.1 without. Alone it does 6.3. Invented walkers may simply have nothing in them that it could find; real people can show it | The same |
| Whether the echo moves like its person, on the same 60 | Laid beside the second day of its own walker and of somebody else, it lies nearer to its own 65 times in 100 (59 to 71). Their own first day does that 81 times | `node --import tsx scripts/alike.ts` in `packages/sim` |
| Whether an hour of the echo at play changes whose point it is (T8) | No: the point's fingerprint was the same before and after 3,608 seconds in a browser on the built site. It went 2.3 km and was never stuck for longer than 1.4 seconds. It did stand still for six minutes twice, for a reason that was found and mended | [DECISIONS.md](DECISIONS.md), C119 |
| Whether a night of practice makes the echo better | No, the first time. Forty minutes, then 72 echoes in places never practised in: 7.2 seconds an hour against something without the skill, 5.0 at best with it, where half was asked for. A longer exam of the same skill (360 echoes, 72 hours) said no as well: 6.7 without, 3.3 at best, and that one lost fourteen points of likeness. The old one stays | README, “Teach the network” |
| A minute of standing still | 600 rows in a minute, three times out of three | [DECISIONS.md](DECISIONS.md), C117 |
| What learning costs the picture, on the built site | 0.05 ms at the slowest twentieth of the frames, with the corner and a companion beside you; 0.10 ms for the villagers. 0.3 was allowed | `npm test -w @echo/sim` measures the villagers’ part |
| How soon it learns, on a server that has only just been started | 1.0 second after the yes | `npx playwright test brainStarts` in `apps/web`, with the file or the code failing once as well |
| Whether two browsers see the same villager in the same place | 0 m apart. 4 m and 20 seconds were allowed | The same, under T7 |
| The 30-day study, when the program is truly no better than the comparison | The interval is wrong in 6.8% of 400 simulated months | `infra/test/pilot.test.ts` |

The description reader decides how carefully the MCP server answers about an action outside code. It can be wrong. That is why the advice on a single action there is always "ask", whatever the estimate says, and why a plan rests first on what the agent itself says of each step.

## What has never happened yet

- Nobody outside has played the game, so how often it calls a real person right is not known. How often an agent that "goes on" does what the person would have done is not known either. Both are sealed and counted from the first day.
- No real language model has worked through Claude Code or Codex with Forenod connected. In those tests the agents were real programs, and the model behind them was a stand-in that asked for prepared commands. A real one has done small jobs for made-up people, and reached Forenod through a small command instead of the agent's own connection.
- Cursor has not been run.
- Stripe, Resend, GitHub sign-in, PostHog, Vercel and the language-model comparison have only met their published formats, never a real account.
- The card has not been seen in a real chat app, only in a small window of our own built on the official bridge.
- The tunnel (`npm run tunnel`) has never been opened.
- The managed setup for teams follows the documentation and has not been rolled out.
- Builds for Linux and for Intel Macs have not been tried on such machines.
- The terms, the privacy page, the DPIA and the study plan are drafts. A lawyer has not read them.
- The checks for GitHub (`.github/workflows`) are written and have never run there.
- The room server's container was built by hand, step by step, not with Docker.
- No real person has walked in the village with the network learning them. Every number about it is about walkers we invented, and the test with ten people ([paper/ANALYSIS-PLAN.md](paper/ANALYSIS-PLAN.md)) has not begun.
- Nobody knows whether play says anything about work. It is asked in the dark, and so far nobody is in it.
- The village has been walked in Chrome's engine, and shortly in Safari's. Nobody has played it for long on a real phone or in Safari itself.
- Nothing is published or deployed. All of it is committed on one computer, on the branch `feat/village-rooms`, and pushed nowhere.
