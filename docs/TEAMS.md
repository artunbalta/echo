# Forenod for a whole team

For whoever looks after a team's computers. The short version is on the site at `/connect/team`.

Nobody has rolled Forenod out this way yet. The file below follows the Claude Code documentation as it was on 19 December 2026. Try it on one computer first.

## What you need

- A team on Forenod with a size that holds its people (`/app/team`, `/app/billing`): up to 10, 25 or 75. Nobody counts chairs: growing past a size cuts nobody off, and whoever runs the team is told.
- Claude Code 2.1.352 or newer, on macOS or Linux. Forenod's program doesn't exist for Windows yet.
- The repository `forenod/plugins` has to be public. Until it is, the plugin can't be fetched.
- A way to put one file on each computer, or the Owner role in Claude's organisation settings.

## 1. The file

[`infra/managed/claude-code.managed-settings.json`](../infra/managed/claude-code.managed-settings.json):

```json
{
  "extraKnownMarketplaces": {
    "forenod": { "source": { "source": "github", "repo": "forenod/plugins" }, "autoUpdate": true }
  },
  "enabledPlugins": { "forenod@forenod": true }
}
```

It does two things: it tells Claude Code where the plugin lives, and it switches it on. Claude Code fetches it the next time somebody starts a session. A person can't switch it off under `/plugin`. They can still stop Forenod at any time with `forenod pause`.

It sets no permission rules and hands nothing over.

## 2. Where it goes

| | Folder |
|---|---|
| macOS | `/Library/Application Support/ClaudeCode/` |
| Linux | `/etc/claude-code/` |

- No managed settings yet: save it there as `managed-settings.json`.
- You have them already: save it as `managed-settings.d/20-forenod.json` in the same folder. Files there are read in alphabetical order and put together.
- You manage settings through Claude's website: Organization settings, Claude Code, Managed settings. Add the same keys there.
- You use a device management profile: the domain on macOS is `com.anthropic.claudecode`.

Claude Code uses **one** of these places, the first that has anything in it: the website, then a device profile, then the file. If you already use the website or a profile, add the keys there; a file beside them is ignored, unless those settings say `"managedSourcesBehavior": "merge"` (Claude Code 2.1.242 or newer).

Sessions that run in Claude's cloud only follow the website's settings, and Forenod doesn't work there yet.

## 3. On each computer

The plugin calls a program, and the program has to know whose it is.

1. Install the program for everybody: `npm i -g forenod`. Whatever installs your other tools can do this.
2. Each person signs in once: `forenod login`. A page opens, they let their computer in.

Without the program, Claude Code asks as it always did. The plugin says once, at the start of a session, what is missing.

## 4. See that it worked

- In Claude Code, `/status` names the managed settings it uses.
- `/plugin` shows Forenod switched on.
- `forenod doctor` in a terminal checks the rest and says what to do.

## What the team decides, and what it doesn't

On `/app/team` an admin can choose which kinds of action may be handed over at all, or switch on "Only watch" for everybody. Inside that, each person decides alone.

Admins see which actions were handed over, and by whom. They see totals once three people are active. They see one person's decisions only if that person has allowed it, and then the kind and how it went, never the command.

## Before anybody pays

Two commands show on your own computers whether this is worth anything to you. Neither sends anything.

**How much happens without asking.** `forenod lookback --team` counts what one person's agent did in the last 30 days without asking them, and prints one line that holds only counts. Whoever collects the lines adds them up on a computer of their own: `forenod lookback --team <line> <line> …`. The page says how many things were done, and how many of them reached other people (pushed, sent, published, merged). It shows the total and nobody's own count, but whoever is given a line can read that person's counts from it, and the command says so under the line. Today it can read the history of Claude Code and of no other agent.

**Would an echo have known your seniors?** `forenod learn github --test` learns from the older reviews of whoever runs it and guesses the newer ones. It shows the score beside what people in general ask for, or says that there are too few to say. With `--group` it prints a line that can be added to others' (`forenod learn --add <line> …`), and only by those who each said yes to that. The total is of three people or more and names nobody. How it is worked out: [MODEL.md](MODEL.md#would-it-have-known-you).

## An echo, lent to the team

Somebody whose judgement is asked for all day can lend their echo, at `/app/echo`. The agents of the people they name may then ask it which way they would go at a fork. What it is sure of it answers, and what it doesn't know becomes a question to its owner.

- **For the first two weeks it only keeps score.** Every question goes to its owner, the agent that asked is told nothing of what the echo would have said, and the guess stays sealed until the owner has chosen. So nothing changes in the team's work, and the first two Friday pages show how often it would have been right. Then it answers. Its owner can let it answer sooner, with the same yes once more, or send it back to keeping score at any moment.
- **Afterwards it is still checked.** The first ten it is sure of, those of the two weeks included, and then about one answer in five, picked by lot, go to its owner as well. They choose without knowing what it said.
- **It is theirs.** Only they can lend it. An admin can't do it for them, can't widen it and can't see the questions. They can keep it to some projects or some kinds of question, pause it or end it whenever they like, and it ends by itself when they leave.
- **It is never used to judge anybody**: not in reviews of people, not for pay, promotion or letting somebody go. Questions about people are refused. Put that into your own rules as well.
- **It allows nothing.** Nobody's agent may do more than before because an echo said so.
- It teaches itself from `forenod learn github`, from the game and from what they settle. Until it knows enough it says so, and the questions go to them.

## The Friday page

`/app/team/friday` counts each week: how many questions each echo was asked, how many it answered, how many of the checked answers were what its owner would have done, how many questions never reached the owner, and what it got wrong. For a week in which an echo only kept score it counts how many it would have answered, and how many of those would have been right. Beside it stands what the agents would have done alone. A letter with the same goes out on Friday afternoon to those who run the team and those who lend an echo.

Every number is counted from guesses that were sealed before the answer. Few answers are called few. Admins see what an echo got wrong only if its owner lets them, and who asked what is on the page for nobody.

## What a trial is held to

Two tests, set before it starts. If it misses either, don't go on with it.

1. **An echo agrees with its owner at least 10 points more often than an agent that knows your rules and not your people.** That agent is the one that asks: it has read the project and its rules, and says which way it would go by itself before it hears the echo. Both are on the Friday page, counted on the same questions.
2. **At least 20% fewer questions and changes sent back, from the day the echo begins to answer.** In its first two weeks it takes nothing off anybody, so those are days to compare with and not days to count. `/app/echo` shows its owner the day, and the command below with that day in it.
   - How many questions never reached their owner is on the Friday page, week by week.
   - How many changes went back can only be counted where the reviews are, by whoever gives them: `forenod lookback github --since <that day>`. It lays the days since beside as many before, and counts the first look at each change: sent back, or let through. It runs that person's own `gh`, asks only when they looked at a change and what they did with it, keeps nothing and sends nothing.

The count of changes says whether luck alone could explain the difference, and with fewer than 20 of them on either side it compares nothing. It doesn't say why fewer went back: other work, other people and a holiday change it too.

It is the softer of the two tests. With 50 changes on a side and nothing changed at all, luck alone shows a fifth fewer in 16 to 24 of 100 cases; with 200 on a side, in 2 to 8 (worked out for reviewers who sent back 45 and 30 of every 100 before). So read the line about luck and not only the number, and let everybody who reviews count theirs.

## Sizes

| | A month |
|---|---|
| Up to 10 people | $490 |
| Up to 25 people | $990 |
| Up to 75 people | $2,500 |
| 30 days to try it, with up to 25 people | $500 once, taken off the first month if you stay |

The price is for the size and not for each person. When the team is full, whoever runs it gets a letter, so they know before the next one is one too many, and another when that one has joined, invited or by the team's email address. Nobody is cut off in the meantime, up to 75 people. After the trial, a first month for up to 10 people costs nothing; the last $10 of the $500 are not carried over.

## If your rules are strict

Forenod reads the managed file. If it finds `allowManagedHooksOnly`, `disableAllHooks`, `allowManagedPermissionRulesOnly`, `strictKnownMarketplaces` or `blockedMarketplaces`, it only watches on that computer. It guesses and learns, and never answers. That is on purpose: a team that has set such rules wants to decide itself who answers.

It looks in the file, in a device profile on a Mac, and in the copy Claude Code keeps of the settings from the website. The last two have only been tried with files of our own, so if you use them, switch on "Only watch" on `/app/team` as well.

With `strictKnownMarketplaces`, the plugin can only be installed if the list has this entry: `{ "source": "github", "repo": "forenod/plugins" }`.

## Codex

Codex reads hooks for everybody on a computer from `/etc/codex/hooks.json`. The file is [`infra/managed/codex.hooks.json`](../infra/managed/codex.hooks.json). Codex trusts hooks from that place without asking each person.

We wrote it from the Codex documentation and have **not** tried it on a real Codex. `forenod` must be on everybody's `PATH`. If `/etc/codex/requirements.toml` mentions hooks or approvals, Forenod only watches, as above.

## Taking it back

1. Remove the two keys, or the file `20-forenod.json`. The plugin is off from the next session.
2. Each person, or your own tool: `forenod uninstall`, then `npm rm -g forenod`.
