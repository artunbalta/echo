# Forenod

It nods before you do.

A game that learns you, and an agent that acts like you.

**The Last Ferry** is a few minutes of small choices: who you help, what you say when somebody pushes in, whether you jump. Every choice moves your point a little, in a space that has no last direction and bends with the situation. The more you play, the better it knows you.

**Your agent then asks it.** Give an agent a job "the way I would do it". Where it could go more than one way it asks Forenod which one you would take. If that is clear and can be undone, it goes on. If it is not clear but small, it chooses by itself and says so. Where a lot hangs on it, or there is no way back, it asks you. In the evening the same decisions come back as a round of the game, and you say what you would have done.

**And it stops asking what you always answer the same.** Forenod seals a guess before each of your answers, so nobody can improve it afterwards, and shows you how often it was right. When it has been right often enough about one kind of action, it offers to answer that kind for you. You say yes to that on the website, never in the terminal, and take it back whenever you like.

How it knows you, how well, and where it stops: [docs/MODEL.md](docs/MODEL.md).

Türkçe başlangıç notu: [BURADAN-BASLA.md](BURADAN-BASLA.md)

## Run it on this computer

Needs Node 22.18 or newer. No accounts, no keys, no database to install.

```
npm install
npm start
```

Open http://localhost:4747. The first start builds the site and takes a few seconds longer.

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
| `forenod_ask_later` | A question that can wait for tomorrow's ferry |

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
| `packages/game`, `scenes` | The Last Ferry: the space a person is a point in, its 96 scenes, and the reasons behind each answer |
| `packages/cli` | The `forenod` program |
| `packages/db` | Tables and who may see which row |
| `plugins` | The Claude Code plugin |
| `infra` | Starting, the sample, the tunnel, Stripe, keys, the film as video |
| `docs` | [How it knows a person](docs/MODEL.md), the specification, the plan, and how to run this for other people |
| `research/directions` | How many directions people differ in, asked of 2,058 real ones |
| Everything else | The village of ECHO, below |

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
```

[docs/BUILD-LOG.md](docs/BUILD-LOG.md) says what differs from the specification and why, where each decision lives in the code, and what has never been tried.

The same tests run on a real Postgres with `TEST_POSTGRES=postgres://... npm test`.

## Test it on yourself for 30 days

Switch on "A sealed pilot" in Settings. Every guess is still sealed, and you see no score, no offer and no guess until you switch it off, so it can't change how you answer.

```
npm run pilot -- freeze                            before day 1
forenod export record.jsonl                        after day 30
npm run pilot -- record.jsonl --from 2027-01-07
```

What counts as a success is written down before it starts, in [docs/PREREGISTRATION.md](docs/PREREGISTRATION.md).

## The village of ECHO

Forenod grew out of ECHO, and this is ECHO's repository. The ferry, the two faces, the sealed envelopes and the look of the pages come from there; the game still opens, stops twice and ends with its four scenes. The rest of it is parked: nothing on Forenod's pages leads to it, and everything still works at the address it had, with four exceptions.

| What | Was at | Is at |
|---|---|---|
| ECHO's front page | `/`, `/tr` | `/echo`, `/echo/tr` |
| The four-choice ferry | `/first` | `/echo/first` (a friend's old link finds its way) |
| The raft world | `/play` | `/raft` |
| The village, parcels, rooms, `/bench`, `/audit`, the study | their addresses | the same |

In the code, `apps/web/src/app/(site)` is Forenod and `apps/web/src/app/(village)` is ECHO; each has its own frame and its own styles. ECHO's other parts are where they were: `packages/planet`, `packages/shared`, `apps/realtime`, `services/ml`, `db`, `pipeline`, `research`. Its own introduction, with how to run those, is [docs/README-ECHO.md](docs/README-ECHO.md).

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
