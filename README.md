# Forenod

It learns you. Then it acts like you.

You walk into a village by the sea, in your browser. Nobody asks you anything. Ten times a second a small neural network guesses what you will do next, looks at what you did, and lets the surprise move one point: you, in a space that has no last dimension. There is no quiz and no list of traits.

**Press `O` and it plays.** Your echo takes the body and goes on the way you would: your pace, your detours, your stops. Any key takes it back. In a room with friends it can keep your place while you are away, if you say yes to that once, and it tells you afterwards what it did. "Not me" beside a line moves it away from that.

**Then it goes to work.** Connect Claude Code, Codex or Cursor. Where the work could go two ways your agent asks which one you would take. Where your echo is not sure it asks you. Every guess is sealed before you answer, so nobody can improve it afterwards, and you see how often it was right. When it has been right often enough about one kind of action, it offers to answer that kind for you; you say yes to that on the website, never in the terminal, and take it back whenever you like.

**What is shown and what is not.** Everything measured so far was measured on walkers we invented, never on a person: how often a second day is known again, how much closer its guess is, how often the right echo is picked out of two. The numbers stand on the front page, put there by a script from the runs themselves. Whether playing says anything about how somebody works is a guess of ours: it is tested sealed and used for nothing until it holds.

| To read | |
|---|---|
| How the village learns a person, with proofs and measurements | [docs/MATH.md](docs/MATH.md), in plain Turkish [docs/MATEMATIK.md](docs/MATEMATIK.md) |
| How your answers teach the agent's side | [docs/MODEL.md](docs/MODEL.md) |
| What is decided and why, what is missing | [docs/DECISIONS.md](docs/DECISIONS.md) (C116 on), [docs/known-gaps.md](docs/known-gaps.md) |
| The test with ten people, written down before anybody has played | [docs/paper/ANALYSIS-PLAN.md](docs/paper/ANALYSIS-PLAN.md) |
| Türkçe başlangıç notu | [BURADAN-BASLA.md](BURADAN-BASLA.md) |

## Run it on this computer

Needs Node 22.18 or newer. No accounts, no keys, no database to install.

```
npm install
npm start
```

Open http://localhost:4747 and press **Enter the world**. The rooms where people meet open beside it, at ws://localhost:2567. The first start builds the site, which takes a few minutes.

| In the village | |
|---|---|
| The card asks once whether it may watch | Until you say yes no tick is made, and nothing is kept |
| The small mark in the corner | What it expected of you a second ago and what you did. Press it for the network itself, the loss, your point against three others, and where the point lies |
| `O`, or **Let it play** | Your echo has the body. Any movement key takes it back. It learns nothing from itself |
| **Let it walk beside me**, in the same panel | A second body that goes by your point |
| `/walk` | What was recorded, on this computer only: to look at, save as a file, or erase |
| `/which` | Two echoes walk the same stretch, and a friend says which one is you. At first the other one is invented. Whoever opens your link and has played ten minutes can put their own echo in its place; then both are real people, and only those answers count for the test |

What it needs is a browser with WebGL. What it records and what it learns of you stays in that browser. Only if you let your echo keep your place in a room does a compiled copy of the point go along, and it is erased with the rest.

On your own computer no email is sent. The sign-in link appears on the page, and every letter Forenod would have sent is at http://localhost:4747/outbox. Payments are a practice till. Everything is kept in the folder `.data`; delete that folder to start over.

To look at a dashboard with three weeks of work in it, all of it invented and labelled so:

```
npm run demo
```

## Connect an agent

```
npm i -g ./release/forenod-0.1.0.tgz
forenod init --server http://localhost:4747
```

`npm run build:cli` makes that file again. `init` signs the computer in, shows each change before it writes it, adds its hooks to Claude Code and Codex, and offers to add the MCP server. `forenod uninstall` puts every file back byte for byte.

See the whole loop in a few minutes, in a practice folder where four yeses are enough:

```
forenod rehearse
```

Claude Code now starts in auto mode, where it rarely asks, and Forenod learns from questions. Either switch to manual mode (Shift+Tab), or choose at `/app/ask-first` what it must still ask. Once it has worked for a while, the dashboard also offers "The questions it never asked": up to seven things it did on its own, each put as the question it skipped.

To see what your agent has done so far without asking, before connecting anything:

```
forenod lookback
```

It counts the history Claude Code keeps on this computer, and offers to show it as one picture. Nothing is sent: the counts go to the page behind the `#` of the address, which a browser keeps to itself.

For a whole team, each person runs `forenod lookback --team` and gets a short line that holds counts, and a number that keeps the same history from being counted twice. One of them adds the lines up with `forenod lookback --team <line> <line> …`, on their own computer, into one page: how many things the agents did in thirty days without asking, and how many of those reached other people. No account is needed and nothing is sent.

Whoever reviews other people's changes on GitHub can count whether fewer of them go back than before: `forenod lookback github --since 2027-01-04`. It runs their own `gh`, lays the days since beside as many before, says whether luck alone could explain the difference, and sends nothing either.

| Agent | What Forenod can do there |
|---|---|
| Claude Code, terminal and VS Code | Seal, learn, and answer what you handed over |
| Codex | The same, after you trust its hooks once inside Codex |
| Cursor | Watch what ran. Cursor has no way to be answered for |
| Claude on the web, and anything that speaks MCP | Ask Forenod for advice. Needs a public address: `npm run tunnel` |

## What handing something over means

Forenod answers the way you would. It does not make an agent safer than your own yes. Some kinds run code: whoever hands over "Run tests" also hands over whatever those tests do, the ones the agent has just written included. A command Forenod cannot read to its end is always asked, and so is a script that changed anywhere along the way.

## The MCP server

It lives at `/mcp` and signs people in by itself (OAuth 2.1). It gives advice and never permission.

| Tool | For |
|---|---|
| `forenod_check` | Would they say yes to this one action? |
| `forenod_plan` | A job with several steps: where to stop and ask |
| `forenod_decide` | Two ways on or more: which one would they take? |
| `forenod_profile` | How this person decides, works and writes |
| `forenod_report_outcome` | What they decided, so the next guess is better |
| `forenod_ask_later` | A question that can wait for tomorrow's round |
| `forenod_echo_send`, `forenod_echo_recap`, `forenod_echo_stop` | Send their echo into the village while they work, hear what it did, call it home. Off until it is switched on in Settings, and the village has to be open in a tab |

To hand over a whole job, type `/mcp__forenod__as_me` and the job in Claude Code (VS Code lists it as `forenod:as_me (MCP)`), or copy the sentence at `/connect`.

In a chat app that can show cards (MCP Apps) the answer is a sealed envelope: it opens when you answer. Everywhere else the same thing is said in words.

The same questions over plain HTTP, for other products: [docs/API.md](docs/API.md).

## What it will never do

These are tests as well as promises.

- Answer for anything on the never list: deleting, publishing, spending, secrets, pushing to the main branch, changing an agent's settings.
- Answer for a command it did not fully understand, or one part of which was not handed over.
- Answer when nobody is at the keyboard, or on a computer managed by an employer.
- Change a command, write a permission rule, or run anything the server sends.
- Let a terminal or a connected app hand anything over. Only a person on the website can, with a recent sign-in.

## Where things are

| Folder | What is in it |
|---|---|
| `apps/web` | The site, the game and the dashboard. Serves the two below as well |
| `apps/api`, `apps/mcp` | The REST API, the MCP server and its sign-in |
| `packages/taxonomy` | What a command does, what is never automated, what is blacked out |
| `packages/record` | Events, seals, the hash chain, daily roots, the verifier |
| `packages/model` | Guesses, offers, limits, the weekly report |
| `packages/brain` | What learns a person in the village: the ticks, the network, the point, the guess, the echo. `weights/` holds the trained network, `train/` how it was trained |
| `packages/sim` | The village without a screen: invented walkers, the villagers' own walking, and the night in which echoes practise |
| `packages/planet`, `packages/shared`, `apps/realtime` | The planet, the rules of moving a body, and the rooms where several people meet |
| `packages/game`, `scenes` | The Last Ferry, a game of small choices your agent can be taught with: its 96 scenes and the reasons behind each answer |
| `packages/cli` | The `forenod` program |
| `packages/db` | Tables and who may see which row |
| `plugins` | The Claude Code plugin |
| `infra` | Starting, the sample, the tunnel, Stripe, keys, the film as video |
| `docs` | [The mathematics](docs/MATH.md), [the agent's side](docs/MODEL.md), the specification, and how to run this for other people |
| `docs/paper` | The paper in the making: what is known already, the plan of analysis, the draft |
| `research/directions` | How many directions people differ in, asked of 2,058 real ones |
| Everything else | Older parts of ECHO, below |

## Work on it

```
npm run dev          the site and the village's room server, reloading as you edit (API changes need a restart)
npm run dev:web      only the site
npm test             every test, Forenod's and the village's
npm run test:forenod only Forenod's
npm run typecheck
npm run format
npm run scenes       after editing scenes/
npm run migrations   after editing packages/db/migrations/
npm run film         the landing film as four video files, in film/
npm run film:walk    the short film of the village: one real walk of an invented walker, 24 seconds, in film/
```

[docs/BUILD-LOG.md](docs/BUILD-LOG.md) says what differs from the specification and why, where each decision lives in the code, and what has never been tried.

### Teach the network, and let it practise

None of this needs a server. On an M4 Pro the whole chain takes about two hours.

```
cd packages/sim && node --import tsx scripts/walk.ts data --people 300 --jobs 5     invented walkers, two days each
cd packages/brain && python3 train/train.py --help                                  the shared network, from such days
node --import tsx scripts/friends.ts --help                                         whose second day is it? (T3, T4)
cd packages/sim && npx tsx scripts/people.ts --records data --out people.json       copies of their points, for the night
npx tsx scripts/night.ts --people people.json --out night/ --minutes 40             a night of practice, then its exam
node --import tsx scripts/alike.ts --records data                                   of two echoes, which is theirs?
```

A new skill is used only if it passes the exam: stuck half as long, in villages it has never seen, and still taken for the same people. Otherwise the old one stays and the reason is written beside it. The first one, on 20 December 2026, did not pass. The network in `weights/v1.json` was taught by invented walkers alone. **Count the first ten real people before any of them teaches it**, or the count means nothing.

The same tests run on a real Postgres with `TEST_POSTGRES=postgres://... npm test`.

## Test it on yourself for 30 days

Switch on "A sealed pilot" in Settings. Every guess is still sealed, and you see no score, no offer and no guess until you switch it off, so it can't change how you answer.

```
npm run pilot -- freeze                            before day 1
forenod export record.jsonl                        after day 30
npm run pilot -- record.jsonl --from 2027-01-07
```

What counts as a success is written down before it starts, in [docs/PREREGISTRATION.md](docs/PREREGISTRATION.md).

## What came from ECHO

Forenod grew out of ECHO, and this is ECHO's repository. The village at the front is ECHO's, with a network that learns in it. What is no longer on the main road still works at the address it had, with four exceptions:

| What | Was at | Is at |
|---|---|---|
| ECHO's front page | `/`, `/tr` | `/echo`, `/echo/tr` |
| The four-choice ferry | `/first` | `/echo/first` (a friend's old link finds its way) |
| The raft world | `/play` | `/raft` |
| The planet, parcels, rooms, `/bench`, `/audit`, the study | their addresses | the same |

In the code, `apps/web/src/app/(site)` is Forenod's pages and `apps/web/src/app/(village)` the village and ECHO's; each has its own frame and its own styles. ECHO's other parts are where they were: `services/ml`, `db`, `pipeline`, `research`. Its own introduction, with how to run those, is [docs/README-ECHO.md](docs/README-ECHO.md). The Last Ferry, a game of small choices that was on Forenod's front page for a while, is at `/play` and still teaches the agent.

The village reads its keys from `apps/web/.env.local` and `.env`, as before. Forenod's own settings go into `.env.local` in this folder. The two run in one process, so Forenod leaves the village's keys alone: from your own computer it sends no letter unless you set `FORENOD_SEND=1`, and it asks no model unless you set `LLM_BASELINE=on`. In a shared Postgres it keeps its tables in a schema called `forenod`, and never touches the village's.

With `npm start` the village is open on your own computer, with no time limit. A live site gives a visitor 30 seconds and a waitlist, as it did.

## Put it online

| | |
|---|---|
| [docs/RUNBOOK.md](docs/RUNBOOK.md) | From an empty hosting account to a live site: every key, and what happens without it |
| [docs/RELEASE.md](docs/RELEASE.md) | The program and the plugin |
| [docs/LAUNCH.md](docs/LAUNCH.md) | The texts for the first weeks, ready to paste |
| [docs/TEAMS.md](docs/TEAMS.md) | Forenod on every computer of a team |
| [docs/INCIDENTS.md](docs/INCIDENTS.md) | When something goes wrong |
