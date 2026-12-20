# Launch kit

> **Türkçe not.** Bu dosya yayına hazır metinler. Hiçbiri gönderilmedi. İki hikâye var: önce **köy** (gir, yürü, bırak, o yürüsün), sonra **iş** (ajanın sana sormadan önce yankına sorsun). Önde köy durur. İkisini aynı gönderide anlatma. Sırayla git: önce "Before the first post", sonra günler. `[...]` olan yerler boş bırakıldı, çünkü o sayıyı ancak pilot verir. Doldurmadan paylaşma, uydurma sayı yazma. Metinler senin ağzından; cümleyi kendine göre değiştirebilirsin, ama şu dört şeyi ekleme: gelmemiş sonuç, "devrim" gibi büyük laf, uzun tire, başkasının sözü. Mektuplar ve gönderiler İngilizce; Türkçe okuyanlara site ve mektup zaten Türkçe gider.

Everything here is ready to paste. Nothing has been posted or sent.

Words in `[brackets]` are blanks. A blank that waits for the pilot is filled on the day after day 30, from `npm run pilot`, whichever way it went.

---

## Before the first post

- [ ] `forenod.com` answers, and a stranger has walked in the village on their own phone for ten minutes, without help, while you said nothing.
- [ ] The village is open for longer than a look: `ECHO_OPEN=1`, or links of the form `/in/<code>` ([RUNBOOK.md](RUNBOOK.md), “The village”).
- [ ] If you invite people to come together: the room server answers, and two browsers have met in one room.
- [ ] The ten people have been counted ([paper/ANALYSIS-PLAN.md](paper/ANALYSIS-PLAN.md)). Until then every post about the network says “invented walkers”.
- [ ] The program is on npm and works on a Mac that has never seen it ([RELEASE.md](RELEASE.md)).
- [ ] `forenod/plugins` and `forenod/transparency` exist on GitHub, and yesterday's root is in the second one.
- [ ] `FORENOD_INVITE_ONLY=1` is set on the live site ([RUNBOOK.md](RUNBOOK.md), "Letting people in").
- [ ] [PREREGISTRATION.md](PREREGISTRATION.md) is public with a timestamp, before day 1.
- [ ] Every link below opens, with its `?ref=`. The numbers at `/app/health` show where people came from.

| Where the link goes | Use |
|---|---|
| The X profile | `forenod.com/?ref=x` |
| The film, the thread | `forenod.com/parcel/84dcee5ffffffff?ref=x-film` |
| Show HN, the village | `forenod.com/parcel/84dcee5ffffffff?ref=hn` |
| A post about the pilot | `forenod.com/?ref=x-pilot` |
| A poll | `forenod.com/play?ref=x-poll` |
| Show HN, the agent | `forenod.com/connect?ref=hn-agent` |
| An MCP directory | `forenod.com/connect?ref=mcp` |
| The plugin page | `forenod.com/connect?ref=plugin` |

---

## The village first

It is what people can do within a minute, without an account, and see with their own eyes. So it goes out first, and the work side waits until somebody asks what it is for.

### The film

Twenty-four seconds, no sound, in `film/` after `npm run film:walk`: `walk-tall-en.mp4` for phones, `walk-wide-en.mp4` for the rest, and both in Turkish. Nothing in it is animated by hand. An invented walker walks, the network of the site guesses each step, they let go, and it goes on. It says so in the corner; leave that in.

> Walk. Ten times a second it guesses where you will go.
>
> Then let go, and it goes on the way you would.
>
> No sign-up: [link]

Reply to your own post:

> What is real in this: the network is the one on the site. The walker is invented. Whether it can tell real people apart, I don't know yet. I am asking ten friends, two days each, and I wrote down beforehand what would count as a no: [link to the analysis plan]

### A thread, if one post is too little

> We made a village that guesses your next move before you make it. Walk in, no sign-up. [link] [film]

> It starts by guessing what people in general would do. Then it looks at what you did, and moves a little towards you. Standing still counts too.

> It keeps no list of what you are like. There is one point, and it moves.

> Press O and it walks for you. Take your body back the moment it is not you.

> What I don't know yet: whether it can tell real people apart. It has only been tried on invented ones. What you did stays in your browser. If you want to help, save your walk from forenod.com/walk and send me the file.

### Which one is me?

Ten minutes in, the panel gives a link. Post yours, with nothing else:

> One of these two learned from me. Which one? [your link from the panel]

Whoever knows you opens it and says which. They can put their own echo in the place of the invented one, and then somebody who knows them can be asked. This is the only post that brings people by itself, so answer everybody who guesses.

### Show HN, the village

Hacker News asks for your own words: “Please don't put generated text in HN posts. Write your text yourself” ([guidelines](https://news.ycombinator.com/newsguidelines.html)). So there is no text here, only the facts in an order. It must work without a sign-up, you must be there to answer, and you must not ask anybody to vote ([rules](https://news.ycombinator.com/showhn.html)). A Tuesday, Wednesday or Thursday, around 14:00 in London.

**Title** (68 characters): `Show HN: A 3D village that guesses your next move before you make it`

1. What it is, in one sentence.
2. What to try: walk for five minutes, since the corner gives no number before that. Then press O.
3. What the corner says: how much less your next second surprises it than it would if you were anybody. Its idea of “anybody” was learned from walkers I invented.
4. How it works: one network that stands still while you play, and one point of your own that moves. It runs in your browser, and what you did stays there.
5. What is weak. [The numbers from the ten people, whichever way they went. The numbers on invented walkers are in [BUILD-LOG.md](BUILD-LOG.md), “What was measured”: say “invented” in the same sentence.]
6. Why you made it.
7. One question: when it walked for you, was that you?

---

## X

### The profile

Rename @echoknows to @forenod. The followers stay. Take @echoknows again with a second account straight away, so that nobody else can answer to the old name.

**Name:** Forenod

**Bio:**

> I don't know you yet.
> I guess your next move, then I look. Walk in.

**Link:** `forenod.com/?ref=x`

**Pinned post:** the film. From day 31, the result of the pilot.

### Day 1 of the pilot

> For the next 30 days, a program will guess every decision I make when my coding agent asks for permission.
>
> It seals each guess before I answer. I don't get to see how it's doing until the last day.
>
> What I expect, and how I'll count it, is public from today: [link to the preregistration]

Reply to your own post:

> "Sealed" means: the guess and a random salt go through SHA-256, and only the result is written down. After I answer, the guess and the salt are shown. Anybody can check that they match.
>
> Once a day, one hash for the whole record is published here: [link to the transparency repository]

### While it runs

Never a number about how well it guesses. You don't know it, and that is the point. Counts of questions are fine.

> Day [7]. My agent has asked me [n] questions this week. The same [k] kinds of question, over and over.
>
> I still don't know how many of my answers were guessed.

> Things my agent asked permission for today: [run the tests, run the tests, edit one file, run the tests].
>
> I said yes [n] times out of [m].

### The result, after day 30

Choose the one that is true. Both are good posts.

**If knowing me helped (H1 supported):**

> I let a program guess every decision I made for 30 days. It sealed each guess before I answered.
>
> It was right in [x] of [n].
>
> Something that only saw the situation, and not me, was right in [y].
>
> Here is every guess, and the proof that none was added later: [link]

**If it did not:**

> I let a program guess every decision I made for 30 days. It sealed each guess before I answered.
>
> It was right in [x] of [n]. Something that only saw the situation, and not me, was right in [y].
>
> So knowing me did not help enough to be sure. I said before day 1 that I would post this either way. Here is everything: [link]

Reply, in both cases:

> How to check it without trusting me: download the record, open forenod.com/verify, drop the file there. It is checked on your own computer. Nothing is uploaded.

### The share card

The game makes this picture at the end. The line under it:

> Forenod called [11] of [16] of my choices. Can it call yours?
>
> forenod.com/play?ref=x-card

For developers, when both numbers exist:

> It called [a] of [b] of my choices in a game about a ferry.
> It called [c] of [d] of my answers to Claude Code.
>
> I am easier to guess [at work / on a ferry].

### The black picture

It needs no pilot and no result, so it can go out on any day. Run `forenod lookback`, say yes to the picture, save it, and fill the blanks from what it says that morning.

> In [d] days my coding agent did [n] things.
> It asked me [k] times.
>
> Each speck is one thing it did. The white ones are the times it asked.

Reply to your own post:

> `npx forenod lookback` counts yours, on your own computer. Nothing is sent.

Say how it was counted if somebody asks: only Claude Code, only the sessions still on this computer, and only questions about permission. A question like "which colour do you want?" is not one of them. If most of it ran in auto mode, say that too, because there an agent rarely asks.

### Polls with a sealed guess

Once or twice a week. The post is one scene from the game as a poll. Forenod's guess of the split is sealed inside the same post, so it cannot be changed after people vote.

1. `npm run poll` lists the scenes that fit in a post.
2. `npm run poll -- storm.table` seals the guess and prints the post. The answers go into the poll. Post it as it is, for 24 hours.
3. When the poll has closed, take the percentages from it: `npm run poll -- open storm.table 41 59` prints the reply.

A scene is sealed once. Running it again shows the same seal, because a second try could be used to choose the luckier guess. The salt is kept in `.data/polls`; don't share that folder before the poll closes.

How anybody can check it, word for word:

```
printf '%s' 'Forenod, 2027-01-12, storm.table: ...' | shasum -a 256
```

The letters and numbers that come out must be the ones in the post. On Linux the command is `sha256sum`.

What the guess is: what Forenod expects from people it knows nothing about. It is a starting point written by hand, and these polls are partly how it gets better. Say so if somebody asks. Voters on X are not a sample of anybody.

---

## Show HN, the agent

The second one, at least a month after the village, and only with the result of the pilot in it. If you do one of the two, do the village. The same rules hold: your own words, at the keyboard for four hours, nobody asked to vote. What follows is the facts in your voice; say them anew.

**Title** (80 characters at most):

> Show HN: Forenod guesses your answer to your coding agent, and seals it first

**URL:** `https://forenod.com/connect?ref=hn-agent`

**First comment:**

> Hi HN, I'm [name]. Claude Code asks me for permission all day, and I noticed I give the same answers all day. Switching permissions off means I stop looking. Allow rules are exact strings, and I never keep them up to date.
>
> So I built something that sits beside the agent and guesses my answer. It seals the guess before I answer: a SHA-256 of the guess and a salt goes into an append-only record, and the guess is opened after I have answered. Nobody can improve a guess afterwards, me included.
>
> When it has been right often enough about one kind of action (at least 30 answers on at least three different days, no refusal among the last ten, nine of ten sealed guesses right), it offers to answer that one kind for me. I have to accept that on the website. The program in the terminal cannot accept it, because the agent can use the terminal. One "that was wrong" takes the permission back at once.
>
> Some things are never handed over, however often I say yes: deleting files, rewriting history, pushing to main, publishing, deploying, secrets, messages to other people, money, and commands it cannot fully read. The front page has a box where you can try to get a command past it. I would like to know if you manage.
>
> What runs where: the hooks and the reading of commands are local. The server gets the kind of action and a command with the private parts taken out, such as `git commit -m <str>`. It never gets your files, your changes or your prompts.
>
> Every day one Merkle root over all records is published: [link to the transparency repository]. You can download your own record and check it in your browser. Nothing is uploaded.
>
> What I don't know yet: whether knowing a person beats knowing the situation. Most people say yes to `npm test`, so being right there proves nothing. I'm running a preregistered 30 days on myself to find out: [link]. [One sentence with the result, if it is there.]
>
> It works with Claude Code and Codex. In Cursor it can only watch. There is a village on the front page if you want to see something guess you without installing anything. Whether how you play says anything about how you decide at work, nobody knows; it is being counted, and it changes nothing until it has been shown.

**Answers to have ready:**

- *Why not just use auto mode?* Auto mode decides what is safe for anybody. This learns what you in particular want to be asked about. You can use both: keep auto mode, and choose on the dashboard what it must still ask.
- *What stops a prompt injection from using my permissions?* Permissions are for narrow kinds of action. A changed script counts as a new one and is asked again. Commands it can't fully read are always asked. The list of things it never does can't be edited by anybody, you included.
- *Why does it need a server?* So that the guess is sealed somewhere you and I can't rewrite. What you allowed is kept on your computer and works offline.
- *Is it open source?* The program on your computer and the plugin are MIT. The server isn't open yet.
- *How do you make money?* The village is free. So are one tool, 300 sealed guesses a month and one kind of action handed over; more than that is $15 a month. Teams pay, from $490 a month for up to ten people: their agents ask the echo of the one person everything goes back to.
- *How often is it right?* Give the number from your own sealed record with the number for the situation alone beside it. Never one without the other.

---

## MCP directories

Forenod's MCP server gives advice and never permission. Say that in the first line everywhere.

**Short description** (under 100 characters):

> Ask what this person would say before you act. It advises and never approves.

**Long description:**

> Forenod learns which actions a person approves and which they turn down. Through MCP, any agent can ask before it acts: "Would they say yes to this?" It gets back a likelihood, the reason, and whether to stop and ask. It can plan a job with several steps and mark where to ask. Every guess is sealed before the answer, so the person can check afterwards how often it was right. It never approves anything on somebody's behalf.

**Tools:**

| Tool | For |
|---|---|
| `forenod_check` | Would they say yes to this one action? |
| `forenod_plan` | A job with several steps: where to stop and ask |
| `forenod_decide` | Two ways on or more: which one would they take? |
| `forenod_profile` | How this person likes to work |
| `forenod_report_outcome` | What they said in the end |
| `forenod_ask_later` | A question for the person, when it can wait |
| `forenod_echo_send`, `forenod_echo_recap`, `forenod_echo_stop` | Send their echo for a walk in the village, hear what it did, call it back. Off until the person switches it on |

**Address:** `https://mcp.forenod.com/mcp` (Streamable HTTP, sign-in with OAuth)

### The official registry

It is in preview, and other directories read from it, so do this one first. [The steps are here](https://modelcontextprotocol.io/registry/remote-servers). The entry is in [`infra/mcp-registry/server.json`](../infra/mcp-registry/server.json).

1. Install `mcp-publisher`.
2. Prove that the domain is yours, with a TXT record on `forenod.com` itself or a file at `/.well-known/mcp-registry-auth`. [How](https://modelcontextprotocol.io/registry/authentication). On a Mac, the key for this needs OpenSSL 3 from Homebrew.
3. In `infra/mcp-registry`: `mcp-publisher login dns --domain forenod.com --private-key ...`, then `mcp-publisher publish`.

### Claude's own directory

People on claude.ai and in Cowork find connectors at [claude.ai/directory](https://claude.ai/directory). Send the server in from [claude.ai/directory/manage](https://claude.ai/directory/manage). It needs a paid claude.ai plan and a review. Have a test account ready for the reviewer, with a few sealed guesses in it.

### Others

Glama, PulseMCP, Smithery and mcp.so each have their own form. Use the words above. Look at each one on the day: some of them already copy the official registry, and then there is nothing to send.

---

## The Claude Code plugin

People can install it the day `forenod/plugins` is public, without anybody's approval:

```
npm i -g forenod
forenod login
claude plugin install forenod --marketplace forenod/plugins
```

The same plugin can also be listed in Anthropic's directory, from [claude.ai/directory/manage](https://claude.ai/directory/manage). Before that, `claude plugin validate plugins/forenod --strict` must pass, and a Claude Code that has never seen Forenod must be able to install it.

**What it says about itself:**

> It nods before you do. Forenod seals a guess before every permission you answer, shows you how often it was right, and earns your agent permission one action at a time. It needs the forenod program.

**Say this in the form, without being asked:** the plugin calls a program that has to be installed separately; it adds eight hooks and no permission rules; it talks to `api.forenod.com` and `mcp.forenod.com`; if the program is missing, Claude Code asks as it always did.

---

## Letters

### The first letter to the list

Send it on day 1 of the pilot, once. Whoever signed up was told "we'll write when it's your turn, and not for anything else", so this letter has to be worth it, and there is no second one before their turn. It is not in the code: paste it into Resend as a broadcast, with an unsubscribe link.

**Subject:** I'm letting it guess me first

> Hi,
>
> You put your address on the list for Forenod. This isn't your turn yet. It is the one other letter you get from me.
>
> Today I start 30 days in which Forenod guesses every answer I give my coding agent. Each guess is sealed before I answer, and I won't see how it's doing until the last day. I wrote down what I expect before I started: [link].
>
> After that, people come in from this list, in the order they signed up: 50, then 200, then 500.
>
> Until then there is a village. You walk about, it guesses your next step, and after a while you can let it walk for you. No account: forenod.com/?ref=letter
>
> [name]
>
> PS. If you use Claude Code or Codex every day, reply and tell me the question you are most tired of answering. I read all of them.

### It's their turn

This one is in the code, in English and Turkish, with their own code in it. `npm run invite -- 50` writes it to the next fifty ([RUNBOOK.md](RUNBOOK.md)).

### A week after their turn

By hand, only to people who came in and stopped. Short.

**Subject:** Was it in the way?

> You connected your agent to Forenod last week, and it has been quiet since. What happened? One line is enough. If it was in the way, I'd like to know where.
>
> `forenod uninstall` puts everything back the way it was.

---

## An order of days

Day 0 is the day the site is up and a stranger has walked in it.

| Day | What |
|---|---|
| 0 | Rename the X account. New bio. The film, pinned. |
| 1 | The pilot starts (planned for 7 January 2027), and its post. The letter to the list. The preregistration is public. The first of the ten people plays. |
| 2 to 30 | “Which one is me?” once a week. A poll once or twice a week. One “while it runs” post a week. Nothing about how well it guesses. |
| 14 | The ten people are counted, whichever way it went. The first 50 from the list. Read what they say before doing anything else. |
| 16 | Show HN, the village, with the ten people's numbers in it. |
| 21 | MCP registry and directories. The plugin in Anthropic's directory. Both take days to be looked at. |
| 31 | `npm run pilot`. The result, whichever it is. Then 200 from the list. |
| 45 | 500 from the list, if the numbers at `/app/health` are where they should be. |
| 50 | Show HN, the agent, with the result of the pilot in it. |

Letters to teams go on beside this, ten on every working day, and they are what the money comes from. They are in the business plan, not here.

Wait with the next group when one of these is true: more than one rollback in 500 automatic answers, more than one permission in ten ended within its first week, or a fault at `/app/health` that you can't explain.

---

## Words

Say: guess, seal, ask, hand over, take back, record.

Don't say: AI-powered, revolutionary, seamless, autonomous, 10x, "knows you". It doesn't know anybody yet. That is the line.

Don't say either that playing shows how somebody decides at work, that it makes a permission come sooner, or that it works because the space has no last dimension. The first is being counted, the second is not so, and on invented walkers the third added nothing.

Never show how often it was right without how often the situation alone would have been.
