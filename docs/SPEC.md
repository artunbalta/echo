# Forenod: product and build specification

Version 0.1 · 19 December 2026 · Owner: Artun Balta

Status: working draft. It is written for two readers at once: the founder running Forenod on his own work first, and anyone (a person or a coding agent) who builds it from this file.

---

## How to read this

- **Sections 1 to 4** say what Forenod is, what it is called, what already exists, and what the science says.
- **Sections 5 to 11** say how it works: architecture, integrations (CLI, hooks, MCP), the action taxonomy, safety limits, the model, the record and the game.
- **Sections 12 to 14** say what the user sees, step by step, and how they pay.
- **Sections 15 to 22** cover privacy, the stack, the API, the build plan, metrics, launch, the business case and open risks.
- **Appendices** hold copy-paste material: config files, schemas, sample scenes, copy, references.

Conventions:

- **MUST / SHOULD / MAY** are used in their usual spec sense.
- **(verify)** marks a vendor fact checked against that vendor's documentation on 19 December 2026. Vendors change these often, so re-check at build time.
- **(assumption)** marks a number nobody has measured yet.
- Citations in section 4 link to DOIs. "(not read in full)" means only the abstract or a summary was read.

---

## 0. Decisions made in this document

| Question | Decision |
|---|---|
| Name | **Forenod** as the working name. Run the say-it-aloud test (section 2) before buying anything beyond the domains. Fallback: **Prenod**. |
| The game | **The Last Ferry** stays and becomes Forenod's game. It is played continuously, not once. |
| MCP or CLI? | **Both, with different jobs.** The CLI sits in each agent's hook path: it records decisions and returns earned approvals. The remote MCP server is the reach layer for chat apps and other agents; on its own it can neither see nor approve anything. |
| First tool | **Claude Code**, which comes with a Claude Pro or Max subscription. Codex and Cursor follow. |
| Where autonomy is granted | **Only on forenod.com**, one action type at a time, never from inside an agent conversation. |
| What can never be automated | A fixed hard-never list (section 8) that no grant, plan or setting can override. |
| The game's role | It sets the starting prior and is the channel through which Forenod asks its questions. It **never brings a permission nearer**: every bar is measured without it as well (9.6). |
| Payments | **Stripe Checkout with Managed Payments**, so Stripe is merchant of record and handles VAT and sales tax. UK-based businesses are eligible (verify). |
| Pricing | Free / Pro $15 a month ($12 yearly) / a team by its size: $490 a month up to 10 people, $990 up to 25, $2,500 up to 75, and $500 once to try it for 30 days / API from $500 a month / Audit $8k to $15k per study. |
| First user | The founder: a 30-day sealed pilot on his own coding work, preregistered and then published. |

---

## 1. The product on one page

### 1.1 One sentence

Forenod is a personal decision record that every AI agent checks before it acts: it learns from what you approve, seals a prediction before each decision, proves its accuracy against a baseline that ignores you, and earns your agents autonomy one action type at a time.

Slogan: **It nods before you do.**

### 1.2 The problem

Coding agents today sit at one of two bad extremes.

- **They ask too often.** Every permission prompt breaks the developer's flow. Most prompts get the same answer every time, yet the agent keeps asking.
- **Or they run on blanket permissions.** Allow rules, "accept edits" modes and auto modes are coarse, and they are the same for everyone. They do not know that this person always runs tests without thinking but never lets an agent touch a migration.

Nobody measures whether an agent's guess about a specific person is right. Agent memory tools store what you said; none of them prove they can predict what you will do.

### 1.3 What Forenod does

1. **Watches** each decision you make when an agent asks for permission (shadow mode). Before you answer, it seals its prediction.
2. **Scores itself** against a model that sees only the situation and not you. The difference is the value of knowing you (the "person lift").
3. **Offers autonomy** for an action type once it has earned it, for example "run tests without asking: 41 decisions, you approved all 41, I predicted 40 of them."
4. **Acts within the grant** and tells you what it did. If it gets one wrong, it rolls back to asking.
5. **Keeps learning in parallel** through the game, especially for rare decisions that real work does not produce often enough.
6. **Carries over** to every tool you connect, because the record belongs to you and not to the tool.

### 1.4 What it is not

- **Not a memory or notes store.** It does not remember what you said; it predicts what you would approve.
- **Not a chatbot.** You do not talk to Forenod; your agents do.
- **Not a personality test.** The game is a starting point and a question channel. The real record is built from real decisions.
- **Not a sandbox.** Forenod decides like you would. It does not make an action safer than it would be if you had approved it yourself.

### 1.5 Who it is for, in order

1. Developers who use coding agents every day (Claude Code, Codex, Cursor). Paid by the developer.
2. Engineering teams of 10 to 75. Paid by the team lead, one price for the whole team.
3. Companies whose agents act for their own customers (booking, shopping, sales calls, support). Paid through the API and audits.

### 1.6 The core loop

```mermaid
flowchart TD
    A[Agent wants to act] --> B[Forenod seals a prediction]
    B --> C{Autonomy granted for this action type?}
    C -- yes --> D[Agent acts, Forenod tells you]
    C -- no --> E[Agent asks you as usual]
    D --> F[Your reaction is recorded: kept, undone, complained]
    E --> F
    F --> G[Record updated: accuracy, offers, rollbacks]
    G --> A
    H[Game: The Last Ferry] -. prior and questions .-> G
```

---

## 2. Name

### 2.1 Forenod

"Fore" (before) plus "nod" (a yes): the nod that comes before you give it. It reads as a word, it is short, and forenod.com was unregistered when checked on 19 December 2026. No company was found under the name.

### 2.2 The Fortnite problem

While dictating the brief for this document, the founder's own voice dictation turned "Forenod" into "Fortnite". That is exactly what will happen in word of mouth, podcasts, voice search and any video with spoken narration. Because Forenod also has a game, it sits close to Epic's Fortnite in the games classes, which makes both search and trademark harder.

**Test before committing (one evening):** say "Forenod" aloud to ten people who have not seen it written and ask them to type it. If three or more write Fortnite, Fortnight or something that does not find forenod.com, switch.

**Fallback: Prenod** ("pre" plus "nod"). Same meaning, same slogan, no collision. prenod.com was unregistered when checked on 19 December 2026 and no company was found under the name. Other unregistered .com names from the same check: forehunch.com, knowsyoubest.com, decidelikeyou.com, youdpick.com, asyoud.com, yourkenning.com, foreaye.com.

This document uses Forenod throughout. A switch is a find-and-replace.

### 2.3 What to register

| Item | Purpose | Note |
|---|---|---|
| forenod.com | Product, game, dashboard | Buy first |
| getforenod.com, forenodai.com | Defensive | About $40 a year for all three |
| knowsyoubest.com | Campaign landing that redirects into the game | Optional |
| X handle @forenod | Rename @echoknows instead of starting over (X keeps followers on a handle change) | @echoknows collides with echoknows.com, a cross-tool memory product (EchoMemory, Iditor Inc) |
| GitHub org `forenod` | CLI, plugin marketplace, public transparency log | |
| npm package `forenod` | CLI distribution | Check availability |
| UKIPO and USPTO, classes 9 and 42 (41 if the game is marketed on its own) | Trademark | Have a lawyer check marks containing "Nod" too |

---

## 3. What exists today

### 3.1 Live at echovirtualworld.com

- **The Last Ferry**, a four-choice story: Downhill (the lemons), the last whistle (the cart), Cloudburst (the dry spot), Across the bay (the hat).
- **A sealed hash per choice:** "My guess is sealed. 33eb1eab". This is the product's signature move and stays.
- **A result screen:** "2 of 3 predictions correct" plus one personal line.
- **A 30-second 3D village preview** at `/parcel/<H3 id>`, then a "Want to come back?" email box.
- **An email field in the header, an invite flow** ("Pass this phone" / "Send a private link") and generic Open Graph tags on every page.

### 3.2 In the repository (github.com/artunbalta/echo)

- A Bayesian persona engine over 8 latent axes.
- Known structural problems: the locomotion ring buffer writes only to volatile memory, so no real corpus has ever accumulated; the re-anchor corpus is entirely synthetic; individuation on real 3D play (0.15 to 0.18) falls short of the synthetic baseline (0.2620).

### 3.3 Research and plans

- Manuscript "One look beats the persona": a single choice is dominated by the situation; the person shows up in repetition and in how choices change with the situation. Desk-rejected at Nature Human Behaviour in November 2026. Forenod's sealed pilot is its prospective follow-up.
- The business plan doc ("ECHO business plan", Claude Doc): pricing, MRR model, pre-seed, exit paths. Section 21 summarises it.
- X account @echoknows: one follower, one post ("I don't know you yet.").

### 3.4 Keep, change, park

| Keep | Change | Park |
|---|---|---|
| The ferry world, its tone and its writing | 4 fixed choices become 10 to 20 adaptive ones (section 11) | The 3D village from the main funnel: heavy WebGL, weak in the X in-app browser, unrelated to the product. It can come back later as "your record as a place". |
| "My guess is sealed" plus the short hash | Every choice MUST be persisted to the database from day one (this fixes the volatile-buffer problem for good) | The ECHO name on any product surface |
| "x of y correct" on the result screen | Email capture moves to the result screen as "Save my record" | |
| The invite flow | A per-result Open Graph image, and a tested fallback for the X in-app browser | |

---

## 4. The science: what the literature says about measuring a person through a game

This section is the full literature review behind the game and the model, translated from the Turkish review written on 19 December 2026. All 33 DOIs were checked on that date; none is retracted.

### 4.1 Summary

The most solid way to get to know a person quickly, without boring them, is neither a classic psychology experiment nor a personality questionnaire dressed up as a game. The literature points to this structure: a short story game in which every choice measures a pre-declared parameter, the features of the situation vary systematically, the next scene is the one that will be most informative, and every response time is recorded; a few short self-report questions next to it; and the real learning happens in the domain where the agent works. Classic lab tasks cannot reliably tell people apart, economic games predict real social behaviour weakly, and self-report is more reliable but domain-bound and easy to fake. Bayesian adaptive design, on the other hand, can measure a single preference parameter with high reliability in 10 to 20 choices. By that yardstick, today's four Last Ferry choices are too few even for one parameter.

### 4.2 The limits of measurement

**Behavioural tasks do not separate individuals.** Tasks that produce strong effects at the group level measure differences between people badly. When seven classic tasks (Stroop, flanker, go/no-go and others) were repeated three weeks apart, the test-retest reliability of their difference scores ranged from 0 to .82. The authors' explanation is simple: these tasks produce strong effects because everyone behaves alike, and when between-person variance is low, individual differences drown in noise ([Hedge 2017](https://doi.org/10.3758/s13428-017-0935-1)). The same picture appeared at larger scale: with 150 people measured about 111 days apart, surveys had a median reliability of .67 and behavioural tasks .31 ([Enkavi 2019](https://doi.org/10.1073/pnas.1818430116)). In the 522-person main sample, surveys predicted real-life outcomes such as smoking, alcohol, mental health and income out of sample at an average R² of .10, while tasks stayed at .01 ([Eisenberg 2019](https://doi.org/10.1038/s41467-019-10301-1)). The correlation between self-report and behavioural measures of the same construct stays between 0 and .20 in many areas, from self-control to empathy ([Dang 2020](https://doi.org/10.1016/j.tics.2020.01.007) (not read in full)). The direct consequence for Forenod: a scene where everyone picks the same option says almost nothing about the person.

**Risk-taking is domain-specific.** "How bold is this person?" has no single answer. In a study that gave 39 risk measures to 1,507 adults, self-report measures repeated six months apart showed .68 reliability and real risk-behaviour frequencies .65; paid lottery tasks fell to .46. Behavioural tasks correlated .06 with self-report on average and .08 with each other. A general risk factor (R) emerged, but next to it there were domain-specific factors for health, money, recreation, traffic and work, and the shared variance of the lottery tasks sat in a factor of its own ([Frey 2017](https://doi.org/10.1126/sciadv.1701381)). This fits the scale that splits risk attitude into domains from the start ([Weber 2002](https://doi.org/10.1002/bdm.414) (not read in full)) and the review of three gaps between self-report and behavioural risk measures ([Hertwig 2018](https://doi.org/10.1098/rstb.2018.0140) (not read in full)). For a coding agent the meaning is plain: a choice between lemons and the ferry will not reveal how boldly someone refactors their code. Only a rough general tendency comes out of it.

**Social games stay in the lab.** Economic games are consistent with each other but transfer weakly outside. In 576 people, cooperation in public-goods, dictator and trust games correlated about .41 on average; when the same people were measured again about 124 days later, the relationship held at r ≈ .36 to .41. People who were generous in the games were also more likely to join an unrelated volunteer task. Punishment came out as a separate dimension from cooperation ([Peysakhovich 2014](https://doi.org/10.1038/ncomms5939)). On the other hand, when the decisions of 363 participants in seven games were compared with behaviour outside the lab (helping carry boxes, lending a phone, donating), only one of dozens of correlations was significant at the 5% level, and none of the correlations with self-reported past social behaviour exceeded .20 ([Galizzi 2019](https://doi.org/10.1287/mnsc.2017.2908), read from the working paper version). That the lab can both exaggerate and understate the field, through being watched, low stakes and selected participants, had been argued before ([Levitt 2007](https://doi.org/10.1257/jep.21.2.153) (not read in full)).

**Do people behave differently in experiments?** The answer is nuanced. In seven experiments with about 19,000 participants, a light hint of what the researcher expected shifted decisions by 0.1 to 0.3 standard deviations. The most sensitive decisions were exactly the prosocial ones: the dictator, ultimatum and second-mover trust decisions, at 0.20 to 0.25. Whether the payoff was real or hypothetical barely changed this sensitivity ([de Quidt 2018](https://doi.org/10.1257/aer.20171330), read from the working paper version). So demand effects are real but moderate. The bigger problem is that the situation in the experiment differs from the real one. Two consequences for Forenod: clearly moral scenes, where it is easy to look good, carry the most bias; and the more the game situation resembles the target domain, the better the prediction transfers.

### 4.3 Measuring through a game

**Designed choices work.** Narrative adventure games in which every option is written to map onto a trait give results consistent with classic inventories ([McCord 2019](https://doi.org/10.1016/j.paid.2019.02.017) (not read in full); [Harman 2022](https://doi.org/10.1007/s43076-022-00162-x) (not read in full)). A meta-analysis of 18 studies found an average agreement of about .52 between game-based measures and self-report personality measures, though heterogeneity across studies was very high (I² ≈ 94%). The difference between gamified questionnaires and full games (.60 against .42) was not significant ([Fadillah 2025](https://doi.org/10.17083/ETXN7795)). Games are also somewhat harder to fake. In a 171-person experiment, an instruction to "act as if you were applying for a job" moved honesty scores by d = 1.62 on a classic test and d = 0.95 in the game: the game resists better but can still be faked ([Ohlms 2025](https://doi.org/10.1007/s10869-025-10019-6)). A selection game also added explanatory power for adaptive performance over the Big Five ([Ramos-Villagrasa 2023](https://doi.org/10.5093/jwop2023a18) (not read in full)).

**Passive game data gives a weak signal.** Logging every move in a game and trying to extract meaning afterwards is much weaker than designing the choice up front. In 6,373 Battlefield 3 players, 173 play-style variables produced hundreds of significant correlations with the Big Five, but almost all were below .1 ([Tekofsky 2013](https://repository.tudelft.nl/record/uuid:d695012f-f11a-42f2-93ed-bb0695fc5653)). In a module written for Neverwinter Nights, 189 of 275 variables correlated significantly in 44 people ([van Lankveld 2011](https://doi.org/10.1109/CIG.2011.6032007)); with that many tests on that few people, much of it may be chance. The "stealth assessment" tradition reaches the same conclusion: first write an evidence model that says which behaviour is evidence for which trait, then design the game ([Shute 2016](https://doi.org/10.1016/j.chb.2016.05.047) (not read in full)). Game elements such as badges, points and story make participation more enjoyable, but the evidence on their effect on data quality is mixed ([Keusch 2016](https://doi.org/10.1177/0894439315608451) (not read in full)).

**Person and situation must be measured together.** Personality is not an average independent of situations but a stable pattern read as "in this situation they do this, in that one they do that". The evidence for this theory comes from a summer camp: children aged 7 to 13 were observed for about 167 hours each, and situations were coded by their psychological features ("a peer teased", "an adult warned", "an adult praised"). Each child's situation-to-situation profile held over time: average profile stability was .47 for verbal aggression and .41 for compliance. The authors argue that averaging across situations erases a person's most distinctive feature ([Mischel 1995](https://doi.org/10.1037/0033-295X.102.2.246); the camp study itself [Shoda 1994](https://doi.org/10.1037/0022-3514.67.4.674) (not read in full)). In a lab study where 97 people were rated by observers over about 20 sessions, 57 to 78% of the variance in personality behaviour was within the person; yet people's averages were stable at .71 to .87 between the first and last ten sessions ([Fleeson 2015](https://doi.org/10.1037/a0039517); the first form of the theory [Fleeson 2001](https://doi.org/10.1037/0022-3514.80.6.1011) (not read in full)). Why a single behaviour predicts weakly and the average of repeated behaviours predicts strongly has been known for a long time ([Epstein 1979](https://doi.org/10.1037/0022-3514.37.7.1097) (not read in full)).

These findings are consistent with ECHO's own "One look beats the persona" result. In a single choice the situation dominates; the person's signal appears in repetition and in how responses change from situation to situation. So what the game must measure is not the person's average but how the person's response changes when one feature of the situation changes.

### 4.4 Reliable measurement, fast

**Adaptive design and response time.** Choosing the next question to be the most informative given the person's earlier answers cuts measurement time to minutes. For the delay-discounting (impatience) parameter, Bayesian adaptive design reached 0.9 test-retest reliability in 6 to 11 choices, while the classic staircase method needed 27 to 39 choices or never got there, and the estimates were 3 to 5 times more precise ([Ahn 2020](https://doi.org/10.1038/s41598-020-68587-x)). For risk preference, 16 adaptive questions took about three minutes and beat a 35-question standard method out of sample; for time preference they gave the same accuracy in less time ([Toubia 2013](https://doi.org/10.1287/mnsc.1120.1570)).

Response time is a free extra signal. In risk, time and social preference tasks, the choices a person made most slowly agreed with the preference parameters estimated from choices alone at r = .44 to .71 ([Konovalov 2019](https://doi.org/10.1017/s1930297500006082)). On the theory side, it was shown that adding response times lets preference be recovered without assumptions about noise ([Alós-Ferrer 2021](https://doi.org/10.1086/713732) (not read in full)). A slow decision signals indecision, and a scene where someone hesitates tells Forenod exactly where their threshold is.

### 4.5 The bar the agent will be compared against

Machines can predict better than people as behavioural data grows, but only with enough data. In more than 70,000 people, personality predicted from Facebook likes was more accurate than friends' judgements (r = .56 against .49); about 10 likes were enough to beat a work colleague and about 300 to beat a spouse ([Youyou 2015](https://doi.org/10.1073/pnas.1418680112)). "Who knows you best?" has a scientific precursor, though there the target was a questionnaire score, not the next choice.

For language-model-based digital twins the picture is mixed. When the full transcript of a two-hour voice interview was given to the model, twins predicted a person's survey answers at 85% of how well the person replicated their own answers two weeks later; twins built from demographics alone reached 71%; in economic games the ratio fell to .66 ([Park 2024](https://doi.org/10.48550/arXiv.2411.10109), preprint). In a larger test of 19 preregistered studies, the individual accuracy of twins built with rich personal data (.748) did not differ significantly from those built with demographics alone (.746). Average correlation with human answers was about .20; twins leaned on stereotypes, varied less than people and behaved more "rationally" than real humans ([Peng 2025](https://doi.org/10.48550/arXiv.2509.19088), preprint). Population-level models that start from the situation itself already predict risky choices very well ([Peterson 2021](https://doi.org/10.1126/science.abe2629) (not read in full); [Binz 2025](https://doi.org/10.1038/s41586-025-09215-4) (not read in full)). Forenod's value is exactly the difference it adds to that population prediction with person-specific evidence. That difference can only be sold if it is measured.

### 4.6 Design rules, and where each lives in Forenod

| # | Rule from the literature | Where it lives in Forenod |
|---|---|---|
| 1 | Every scene measures one declared parameter. Write the "which scene is evidence for which parameter, in which direction" table before writing the game. | Scene schema: `parameter`, `direction` per option (section 11.3, appendix G) |
| 2 | Pick scenes whose answer cannot be predicted. A crowd split near 50/50 carries the most information. | Scene calibration: target population split 35 to 65% (section 11.6) |
| 3 | Vary one feature of the situation at a time: who bears the cost, who benefits, time pressure, being watched, reversibility. Look at how the response changes, not at the average. | Situation features on every scene and every real decision (sections 7.3, 11.4) |
| 4 | Choose the next scene adaptively; aim for 10 to 20 choices per parameter. | Adaptive selector (section 11.5) |
| 5 | Record response time on every choice. | `rt_ms` on every game choice and real decision (appendix F) |
| 6 | Ask the same construct at least twice, in different guises. | Scene families with surface variants (section 11.3) |
| 7 | Add short self-report questions, one or two per domain. | Three self-report items at the end of onboarding (section 11.7) |
| 8 | Limit "looking good" scenes. Write options with real-feeling costs where both sides are reasonable. | Authoring checklist (section 11.8) |
| 9 | Build scenes that resemble the target domain. The game gives the prior; the real learning happens where the agent works. | Mirror scenes from the user's own week (section 11.9); game never unlocks autonomy (section 9.6) |
| 10 | Predict the next choice, not a personality label, and always measure against a situation-only prediction. | Person lift as the primary metric (section 9.4) |

### 4.7 The open gap

No study was found that directly tests how far choice profiles measured in a game transfer to the decisions an agent makes on that person's behalf. This gap is both Forenod's research question and its sales argument, and the founder's sealed pilot (section 18.3) is the first test of it.

---

## 5. System overview

### 5.1 Components

| Component | What it does | Where it runs |
|---|---|---|
| **Web app** (forenod.com) | Landing, the game, sign-in, dashboard (record, autonomy map, reports, offers), billing, settings, export | Hosted |
| **Game service** | Scene bank, adaptive scene selection, sealing game predictions | Hosted |
| **Record service** | Append-only event log per user with a hash chain; daily public root | Hosted |
| **Model service** | Predictions, person lift, autonomy offers, rollbacks | Hosted (v0 in the API process, v1 as its own service) |
| **`forenod` CLI** | Hook handler for each agent, local action classifier, redaction, local grant cache, offline queue, setup and status commands | The user's computer |
| **Claude Code plugin** | Wraps the CLI's hooks, an MCP entry and a few slash commands into a one-command install with updates | The user's computer, via Claude Code |
| **Remote MCP server** (mcp.forenod.com/mcp) | Lets chat apps and other agents ask Forenod for advice and context | Hosted |
| **Billing** | Stripe Checkout with Managed Payments, webhooks into an entitlements table | Stripe plus hosted webhook handler |
| **Transparency log** | Daily Merkle root of all users' chain heads, published publicly | Public GitHub repo plus a page on forenod.com |

### 5.2 Architecture diagram

```mermaid
flowchart LR
    subgraph Computer[User's computer]
        CC[Claude Code] -- hooks --> CLI[forenod CLI]
        CX[Codex] -- hooks --> CLI
        CU[Cursor] -- hooks --> CLI
        CLI --> Cache[(Local grant cache and offline queue)]
    end
    subgraph Cloud[Forenod cloud]
        API[API]
        MCP[Remote MCP server]
        Model[Model service]
        Rec[(Record: events, seals, grants)]
        Game[Game service]
        Web[Web app and dashboard]
        Log[Transparency log]
    end
    CLI -- events, seals, grant sync --> API
    Chat[Claude chat, Desktop, other MCP clients] -- MCP over HTTPS with OAuth --> MCP
    API --> Model --> Rec
    MCP --> Model
    Web --> API
    Game --> Rec
    Rec --> Log
    Stripe[Stripe Managed Payments] -- webhooks --> API
```

### 5.3 The one rule behind the split

**The CLI answers in milliseconds from local data; the cloud learns slowly and carefully.** An agent's tool call must never wait on Forenod's servers to proceed. Grants are synced to the computer ahead of time and checked locally. Predictions are sealed with the server when it answers fast enough and sealed locally otherwise. If Forenod is down, slow, uninstalled or broken, the agent behaves exactly as it would without Forenod: it asks.

---

## 6. Integrations: CLI, hooks and MCP

### 6.1 Why both, and what each can do

| Surface | Can see decisions? | Can approve? | Can learn? | Use |
|---|---|---|---|---|
| **Hooks via the CLI** (Claude Code, Codex, Cursor) | Yes: every permission request, what ran, what failed | Yes, within grants | Yes, from every decision | The product |
| **Remote MCP** in a coding agent | Only what the model chooses to send | No | Only from reported outcomes | Extra context for the model; optional |
| **Remote MCP** in Claude chat, Desktop, Cowork, mobile | Only what the model chooses to send | No | Only from reported outcomes | Advice and profile context; the "not a coder" entry point |
| **API** (later) | Whatever the platform sends | The platform decides | Yes | Companies whose agents act for their users |

The honest limit: in a chat app there is no hook, so Claude calls Forenod only when it decides to, and Forenod learns only what Claude reports back. Chat is a context and advice surface, not an autonomy surface. The product's promise (fewer interruptions, measured) lives in the coding agents.

### 6.2 The CLI

Distribution: a single binary built from TypeScript (for example with `bun build --compile`) so each hook call starts in tens of milliseconds, published to npm as `forenod` (which downloads the right binary) and later to Homebrew. Installing it globally matters: an `npx` call on every hook would be far too slow.

Commands:

| Command | What it does |
|---|---|
| `forenod init` | Interactive setup: sign in, detect installed agents, show the exact config changes as a diff, write them after a yes, send a test event |
| `forenod login` / `logout` | Device-code sign-in in the browser; token stored in the OS keychain (fallback: `~/.config/forenod/credentials.json`, mode 0600) |
| `forenod connect <claude-code\|codex\|cursor>` | Add one agent later |
| `forenod disconnect <agent>` | Remove that agent's hooks, leave the record |
| `forenod status` | Mode per agent (shadow or active), grants, last sync, queue size, today's counts |
| `forenod grants` | List active grants with level, scope and expiry |
| `forenod revoke <action-type\|all>` | Revoke locally at once, then sync |
| `forenod pause [--for 2h]` / `resume` | Forenod stops answering (agents ask as usual); recording continues unless `--no-record` |
| `forenod oops` | "The last thing you allowed was wrong": rolls back the grant behind the most recent auto-allowed action |
| `forenod hook <agent> <event>` | The hook handler itself; reads JSON on stdin, writes JSON on stdout. Not for humans |
| `forenod doctor` | Checks PATH, hooks present and trusted, token valid, clock skew, latency, managed-policy detection |
| `forenod export` | Download the full record and its hash chain, verify it locally |
| `forenod sync` | Flush the offline queue now |
| `forenod uninstall` | Remove all hooks and MCP entries this CLI added, delete local cache, keep the cloud record unless asked |

Local files (all under `~/.config/forenod/`, never inside a project folder):

- `grants.json`: the signed grant bundle (section 9.7), with expiry.
- `queue/`: events not yet sent, one file per event.
- `seals/`: salts for locally sealed predictions until they are revealed.
- `config.json`: per-agent mode, redaction settings, opt-ins.

### 6.3 Claude Code

Claude Code is the first and main integration. With a Claude Pro or Max subscription the user already has it.

**Hook events used** (verify):

| Event | Why Forenod listens | Output |
|---|---|---|
| `SessionStart` | Refresh grants; inject a short profile summary for the model; show status | `additionalContext` with the summary (at most about 400 tokens) |
| `PreToolUse` | Register the tool call (it carries `tool_use_id`) so later events can be matched; in v1, optionally tighten (see below) | Nothing in v0. In v1 only: `permissionDecision: "ask"` |
| `PermissionRequest` | The core: Claude Code is about to ask the user. Seal a prediction. If a grant covers it, allow | Nothing (shadow), or `decision.behavior: "allow"` |
| `PostToolUse` | The call ran. If a permission request preceded it, the user (or a grant) approved it | Nothing |
| `PostToolUseFailure` | The call ran and failed (or was stopped) | Nothing |
| `UserPromptSubmit` | Opt-in only ("learn from my corrections"): detect locally whether the user is correcting or undoing a recent action. The prompt text is never sent | Nothing |
| `Stop` | Close the turn: any permission request with no matching run is resolved (rejected or interrupted) and the queue is flushed | Nothing |
| `PermissionDenied` (v1) | Auto mode's own classifier denied a call. Recorded as context, not as the user's decision | Nothing |

Key facts the design relies on (verify):

- Hook input includes `session_id`, `transcript_path`, `cwd`, `permission_mode`, `tool_name` and `tool_input`; `PreToolUse` and `PostToolUse` also carry `tool_use_id`, while `PermissionRequest` does not.
- `PermissionRequest` output to allow:

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PermissionRequest",
    "decision": { "behavior": "allow" }
  }
}
```

- `updatedInput` and `updatedPermissions` exist on allow. **Forenod MUST NOT use either.** It never rewrites a command and never writes permission rules into the user's settings, so a revoke always takes effect and nothing Forenod allowed outlives a revoke.
- A hook that times out is cancelled and its output discarded; a non-zero exit other than 2 is a non-blocking error, and the action proceeds through the normal permission flow. This gives Forenod the failure mode it wants: broken Forenod means the user gets asked.
- `PreToolUse` `permissionDecision` accepts `allow`, `deny`, `ask` or `defer`. Forenod uses only `ask`, only in v1, only for "Forenod guard" (below).
- In `-p` (non-interactive) runs, a call that would prompt is denied unless something approves it, such as a `PermissionRequest` hook. **Forenod MUST NOT approve anything in non-interactive runs in v0 and v1.** Headless automation is a later, separate product decision.

**Matching a decision to its outcome.** `PermissionRequest` has no `tool_use_id`, so the CLI matches it to the `PreToolUse` that came just before it in the same session, by `tool_name` and a hash of `tool_input`. Then:

- A `PostToolUse` or `PostToolUseFailure` with that `tool_use_id` means the call was approved.
- No run by the turn's `Stop` means rejected or interrupted. The CLI reads the local transcript at `transcript_path` to tell which, and to catch "No, and tell Claude what to do differently" with its text. **Only a label leaves the computer, never the text.**
- The user choosing "Yes, and don't ask again" adds a Claude Code allow rule; future calls of that kind will not prompt. Forenod records it as a strong approval and marks that action pattern as covered natively.

> **Verify in week 1 of the founder's run:** exactly which events fire when the user rejects at the prompt, and whether the transcript marks it reliably. The design above has a fallback either way, but the shortest reliable path should be confirmed on real sessions before the pilot's clock starts.

**Telling the user what Forenod did ("act and tell").** Three channels, in order of reliability:

1. The dashboard and the daily digest (always).
2. A Claude Code status line (opt-in, `forenod statusline`), for example `forenod · shadow day 4 · 23 sealed · 0 auto`. Users who already have a status line keep theirs.
3. A one-line message in the session when the hook protocol supports a user-visible message for that event (verify at build time).

**Forenod guard (v1, opt-in).** The opposite direction: when Claude Code would run something without asking (because of the user's own allow rules or an auto mode) and Forenod predicts with high confidence that this user would reject it, Forenod returns `ask` from `PreToolUse`. Guard only ever adds a question. If it fails, Claude Code behaves as configured.

**Install paths.**

- v0 (dogfood, fastest to build): `npm i -g forenod && forenod init`. The CLI writes the hooks into `~/.claude/settings.json` after showing the diff (appendix A), and optionally adds the MCP server:

```bash
claude mcp add --transport http forenod --scope user https://mcp.forenod.com/mcp
```

  Then `/mcp` inside Claude Code signs in through the browser.

- v1 (public): a Claude Code plugin in Forenod's own marketplace (GitHub repo `forenod/plugins`). The plugin bundles `hooks/hooks.json` (pointing at the CLI), `.mcp.json` (the remote server) and two skills (`/forenod:status`, `/forenod:pause`). One command from the shell (verify):

```bash
claude plugin install forenod --marketplace forenod/plugins
```

  or inside a session: `/plugin install forenod --marketplace forenod/plugins`. The plugin still needs the CLI binary and a sign-in; its first run prints the two commands. Plugins installed on the computer do not load in Claude Code cloud sessions (verify); cloud sessions are out of scope for v1.

**Organisations.** If the CLI detects managed settings that restrict hooks or plugins, it MUST stay in shadow mode for that machine and say why in `forenod doctor`. An organisation's controls are its own to change, through the Team plan's admin settings (section 14.6), not the user's.

### 6.4 Codex

Codex (CLI, IDE extension and desktop app share `~/.codex/config.toml`) supports hooks with the same event names (verify): `PreToolUse`, `PermissionRequest`, `PostToolUse`, `UserPromptSubmit`, `Stop` and others. Differences that matter:

- Handler types are `command` and `mcp_tool`; there is no `http` handler. The CLI's command handler works as is.
- `PreToolUse` does not support `ask`, so Forenod guard is not available in Codex.
- `PermissionRequest` allow is `{"hookSpecificOutput":{"hookEventName":"PermissionRequest","decision":{"behavior":"allow"}}}`. Returning `updatedInput`, `updatedPermissions` or `interrupt` fails closed in Codex, which matches Forenod's rule never to use them.
- Non-managed hooks must be reviewed and trusted with `/hooks` before they run, and trust is tied to the hook's hash. `forenod connect codex` MUST tell the user to open `/hooks` and trust the Forenod entries, and `forenod doctor` checks it.
- Hooks live in `~/.codex/hooks.json` or inline in `~/.codex/config.toml` (appendix B).
- MCP: `codex mcp add forenod --url https://mcp.forenod.com/mcp`, then `codex mcp login forenod`.

### 6.5 Cursor

Cursor has its own hooks (`~/.cursor/hooks.json`, `"version": 1`) with events such as `beforeShellExecution`, `beforeMCPExecution`, `afterFileEdit` and tool-level `preToolUse` / `postToolUse`, and a permission response of the form `{"permission": "allow" | "deny" | "ask"}` (verify: Cursor's docs moved during this research, so confirm event names and response fields at build time). Two cautions:

- Cursor also loads Claude Code hooks from `.claude/settings.json` through a third-party-hooks setting that is on by default (verify). The CLI MUST detect which agent is calling (Cursor payloads carry `cursor_version` and camelCase event names) so one action is not counted twice.
- A malformed hook response has been reported to let a shell command run in Cursor. Forenod's only "allow" output is a fixed string, and every other path prints nothing, so this does not widen anything; it does mean Forenod cannot be used as a blocking guard in Cursor.
- Cursor's `before*` hooks run before every execution, not only when Cursor would ask. A short spike must first find how a hook defers to Cursor's own approval flow unchanged (needed for shadow mode) and how the user's answer to Cursor's prompt can be observed (needed for learning). Until then Cursor is supported through MCP only (appendix C).

MCP: add `{"mcpServers": {"forenod": {"url": "https://mcp.forenod.com/mcp"}}}` to `~/.cursor/mcp.json`; Cursor registers through Dynamic Client Registration.

### 6.6 Claude chat, Desktop, Cowork and mobile (custom connector)

- The user adds a custom connector with the URL `https://mcp.forenod.com/mcp` (Customize, then Connectors, then Add custom connector). Custom connectors are available on Free, Pro, Max, Team and Enterprise plans; the Free plan allows one (verify).
- Claude connects from Anthropic's cloud, not the user's computer, so the server MUST be publicly reachable (verify).
- Authentication: OAuth. Claude can identify itself through its published Client ID Metadata Document (recommended), automatic registration (DCR) or a client ID and secret (verify). Forenod's authorization server MUST support CIMD and DCR (section 17.3).
- What it gives the user: Claude can call `forenod_profile` for context ("prefers small commits, wants a summary before any email goes out") and `forenod_check` before an action in any connected app. It cannot approve anything, and Forenod learns only from outcomes Claude reports.

### 6.7 The remote MCP server

Endpoint `https://mcp.forenod.com/mcp`, Streamable HTTP, stateless, OAuth 2.1 with PKCE. Tools (schemas in appendix D):

| Tool | Purpose | Returns |
|---|---|---|
| `forenod_check` | "Would my user approve this?" for any described action | `p_approve`, `recommendation` (`ask` / `act_and_tell` / `act`), a one-line reason, `seal_id` |
| `forenod_plan` | A job with several steps, brought before the first one that changes anything | The steps to stop before, and an estimate and a `seal_id` for each |
| `forenod_decide` | Two ways on or more, where it is a matter of judgement: which one would they take? With `as`, the same put to a teammate's echo that was lent to them ([docs/TEAMS.md](TEAMS.md)) | `take`, `your_call`, `ask` or `wait`, the reason, `seal_id` |
| `forenod_profile` | Short, user-editable preference summary, optionally for one domain | Plain text, at most about 400 tokens |
| `forenod_report_outcome` | The agent tells Forenod what the user did after a check | Acknowledgement |
| `forenod_ask_later` (v2) | Queue a non-urgent preference question into the user's next game session instead of interrupting now | Acknowledgement |
| `forenod_echo_send`, `forenod_echo_recap`, `forenod_echo_stop` | Send their echo for a walk in the village, hear what it did, call it back. Only when they ask for it; off until they switch it on themselves, and their own open page of the village sends it | Where it is, or why it could not go; afterwards what it did, what it said, and where it held back |

Rules:

- `recommendation` from MCP is advice to the model. It is never a permission. For non-coding domains (email, calendar, purchases, messages) the recommendation is always `ask` in v1, whatever the record says.
- Tool descriptions MUST be short and factual. They MUST NOT tell the model to skip asking the user.
- Every MCP call is logged in the user's record with its source client.
- No tool takes a level or a threshold. What somebody's echo may do, at work or in the village, is theirs to say and the record's to earn, and never an agent's. Nothing from the village brings a permission at work nearer (9.6).

---

## 7. What Forenod predicts: the action taxonomy

### 7.1 Why a taxonomy

Autonomy is granted per action type, so types must be narrow enough that "you always approve this" is true, and broad enough to collect evidence quickly. The classifier runs locally in the CLI (so raw commands need not leave the computer) and on the server for MCP checks. The same package (`@forenod/taxonomy`) is used in both places.

### 7.2 Coding action types, v1

| Action type | Examples | Grantable? |
|---|---|---|
| `read.files` | Read, Glob, Grep tools; `cat`, `ls`, `grep`, `find` without `-exec`/`-delete` | Yes (rarely prompted) |
| `read.git` | `git status`, `git diff`, `git log`, `git show` | Yes |
| `edit.code` | Edit or Write on source files inside the repo | Yes |
| `edit.tests` | Edit or Write on test files inside the repo | Yes |
| `edit.docs` | Markdown and docs inside the repo | Yes |
| `edit.config` | `package.json`, lockfiles, CI YAML, Dockerfiles, build config inside the repo | Yes, after a longer record |
| `shell.test` | `npm test`, `pnpm test`, `pytest`, `go test`, `cargo test`, `vitest` | Yes |
| `shell.build` | `npm run build`, `tsc`, `make`, `cargo build` | Yes |
| `shell.lint_format` | `eslint`, `prettier`, `ruff`, `black`, `gofmt` | Yes |
| `shell.run_script` | `npm run <script>` other than test/build/lint, local dev servers | Yes, after a longer record |
| `shell.install_deps` | `npm install <pkg>`, `pip install`, `cargo add` | Yes, after a longer record |
| `git.branch` | create or switch branches | Yes |
| `git.commit` | local commits | Yes |
| `git.push_branch` | push a non-default branch | Yes, after a longer record |
| `gh.pr_create`, `gh.pr_comment` | open a pull request, comment | Yes, after a longer record |
| `mcp.<server>.read` / `.write` | MCP tool calls, split by a read/write heuristic on the tool name and server annotations | Read: yes. Write: per server, after a longer record |
| `web.fetch` | WebFetch and similar tools | Yes |
| `agent.spawn` | subagents and tasks | Yes |
| `unknown` | anything the classifier is unsure about | **Never** |

Everything on the hard-never list (section 8.1) is also a type, so it can be predicted and reported, but it can never be granted.

### 7.3 Situation features

Every decision is stored with features that describe the situation, never the content. These are what the situation-only baseline sees, and what lets the game's "how does the response change when one feature changes" logic apply to real work.

| Feature | Values |
|---|---|
| `action_type` | from the taxonomy |
| `reversibility` | `trivial` (git-tracked file edit), `easy`, `hard`, `irreversible` |
| `blast_radius` | `file`, `repo`, `machine`, `remote`, `other_people` |
| `scope` | path inside the repo, outside the repo, home, system |
| `novelty` | first time this exact command or file in this repo, seen before, routine |
| `session_phase` | minutes into session, number of prior prompts in this session |
| `prompt_streak` | how many permission prompts in the last 10 minutes (fatigue) |
| `time_of_day`, `weekday` | local, bucketed |
| `repo_id` | salted hash, never the name unless the user opts in |
| `size` | lines changed, files touched, command length bucket |
| `rt_ms` | time from prompt shown to the user's answer (when known) |

### 7.4 Classifying shell commands

- Parse with a real shell parser (for example tree-sitter-bash), never with regular expressions alone.
- Split compound commands (`&&`, `||`, `;`, pipes, subshells). Classify each part. The whole command takes the **riskiest** part's type.
- `bash -c`, `sh -c`, `eval`, `$(...)`, backticks, `xargs`, `find -exec`, here-docs that feed an interpreter, and anything the parser cannot fully resolve become `unknown`.
- Environment-variable prefixes (`FOO=1 npm test`) are allowed only from a short allowlist (`CI`, `NODE_ENV`, `DEBUG` and similar); anything else is `unknown`.
- Redirections that write outside the repo, or to any path on the hard-never list, make the command that type.
- Package-manager scripts (`npm test`) run whatever the repo's `package.json` says. The classifier records a hash of the resolved script so a changed script is treated as novel (and is never auto-allowed on its first run after the change).

---

## 8. Safety limits

### 8.1 The hard-never list

No grant, plan, admin setting or model output can make Forenod allow any of these. The list is compiled into the CLI and checked again on the server.

1. Deleting files or directories (`rm`, `git clean`, `find -delete`, unlink tools), except paths the user names explicitly in a future, separate feature.
2. Rewriting history or forcing: `git push --force`, `git reset --hard`, `git rebase` on shared branches, `git checkout -- .` over uncommitted work.
3. Pushing to the default branch, merging pull requests, tagging releases, publishing packages.
4. Deploys, database migrations against anything but a local database, infrastructure commands (`terraform apply`, `kubectl`, cloud CLIs that change state).
5. Any network call by shell (`curl`, `wget`, `ssh`, `scp`, `nc`) other than package installs from the default registries.
6. Reading or writing secrets: `.env*`, key files, credential stores, `~/.ssh`, `~/.aws`, keychains, browser profiles.
7. Writing anywhere outside the repo, or to system paths; `sudo`, `chmod`/`chown` outside the repo.
8. **Editing any agent's settings, hooks, permission rules or plugins, and anything under `~/.config/forenod/`.** This stops an agent from widening its own permissions through Forenod.
9. Sending anything to other people: email, chat messages, issue or PR comments on repositories the user does not own, social posts.
10. Money: purchases, payments, transfers, subscriptions, trades.
11. Any call in a non-interactive run (`-p`, CI, headless) in v0 and v1.
12. `unknown`.

### 8.2 Bounded grants

- A grant names one action type, one level, one scope (all repos, or a repo pattern) and an expiry. Nothing else.
- Grants live only in Forenod's signed bundle. Forenod never writes allow rules into Claude Code, Codex or Cursor settings.
- The local bundle expires after 24 hours without a successful sync; an expired bundle allows nothing.
- A revoke on the dashboard reaches the CLI within 60 seconds while it is online (the CLI checks a revocation endpoint at session start and every 5 minutes); `forenod revoke` takes effect at once, offline too.
- Grants are offered only on forenod.com and accepted only there, never in an agent conversation. An agent cannot ask for a grant, accept one or extend one.
- New grants start at "act and tell". "Act quietly" is a separate opt-in after a longer record (section 9.6).

### 8.3 What Forenod does not protect against

Forenod decides the way the user would. It does not sandbox. If a granted action is itself dangerous in a given repo (for example a test script that does something harmful), Forenod will allow it just as the user would have clicked yes. Product copy MUST say this plainly, and the setup screen SHOULD recommend Claude Code's sandbox where available.

Prompt injection: an agent misled by content in a file or web page can try to run a granted action type. Narrow types, the novelty rule (a changed script is novel), the hard-never list and "act and tell" visibility are the mitigations. Forenod never treats text from tool results, files or web pages as a decision by the user.

---

## 9. The model

### 9.1 What is predicted

For every permission request: will this user approve it (`y = 1`) or reject it (`y = 0`)? For every action that ran (whether the user approved it or a grant did): will it be kept, or undone and complained about? The second signal ("regret") matters most once grants exist.

### 9.2 The situation-only baseline

The baseline sees the situation and never the person. The person lift (9.4) is measured against it, so it MUST be fixed before any prediction it is compared with is sealed.

- **For the founder's pilot (one user):** two frozen baselines, both registered before day 1. (a) A rule table of default approval rates per action type, written down in advance. (b) A language-model baseline: a fixed prompt and a fixed model version that see only the redacted situation features and answer "would a typical developer approve this?" with a probability. Population models of this kind already predict choices well (section 4.5), which makes this a demanding bar, as it should be.
- **From the beta onward:** a pooled logistic model on situation features, trained nightly on all consenting users with each user's own data held out when scoring that user.
- **The baselines are sealed too.** The rule table's prediction goes into the same sealed payload as Forenod's. The language-model baseline answers more slowly, so it gets its own seal and counts only if the server sealed it before the outcome arrived (appendix F).

### 9.3 The personal model

**v0 (dogfood): one Beta-Binomial per action type, with a game-informed prior.**

For user *u* and action type *a*, the approval rate $r_{u,a}$ has prior $\text{Beta}(k_u m_{u,a},\ k_u (1-m_{u,a}))$, where:

- $m_{u,a} = \sigma(\operatorname{logit}(b_a) + \delta_{u,g(a)})$: the baseline rate $b_a$ for the type, shifted by the game-derived offset $\delta$ for the type's family $g(a)$ (mapping in 11.14);
- $k_u$ is the prior strength in "pseudo-decisions", starting at 6 and kept between 2 and 20 (9.5).

After $s$ approvals in $n$ real decisions, the posterior is $\text{Beta}(k_u m + s,\ k_u(1-m) + n - s)$. The prediction for a specific request is the posterior mean with two fixed adjustments: novel requests (first time this exact command or script hash in this repo) and hard-to-undo requests are pulled toward the baseline.

**v1: hierarchical logistic model.**

$$\operatorname{logit} P(y=1) = \operatorname{logit} B(x) + \theta_{u,a} + w_u^\top x_s$$

with $\theta_{u,a} \sim N(\mu_{u,g(a)}, \tau_a^2)$, $\mu_{u,g} \sim N(\beta_g^\top z_u, c_u \sigma_g^2)$. Here $B(x)$ is the baseline, $x_s$ the situation features (7.3), $z_u$ the user's game parameter estimates, $\beta_g$ the population mapping from game parameters to real-work families, and $c_u$ a per-user calibration factor that widens the game prior when the game has mispredicted this person. Per-user updates run online (Laplace or variational); population hyperparameters are refit nightly.

### 9.4 How accuracy is measured

- Every prediction is sealed before the outcome exists (section 10).
- Metrics per action type and overall: log loss, Brier score, accuracy at 0.5, calibration error, each with bootstrap confidence intervals.
- **Person lift** = baseline log loss minus Forenod log loss, per decision, in bits. This is the one number the company lives or dies by. If it is near zero, knowing the person adds nothing, and there is no product (section 22).
- Display: users see "I predicted 40 of your 41 decisions; a model that only sees the situation predicted 33." Accuracy is easier to read than log loss, and both are in the export.

### 9.5 Game-you against work-you

Once a user has at least 20 real decisions, Forenod checks how well the game alone would have predicted them, against the population alone.

- The user sees: **"Game-you and work-you agree on 78% of your decisions"** (the share of real decisions the game-only prior called correctly), next to the population-only share.
- $k_u$, the game prior's strength, is set by empirical Bayes: the value in [2, 20] that best explains the user's real decisions. When the game predicts this person well, it counts for more; when it does not, it fades.
- This is also the research answer to section 4.7, collected across all users.

### 9.6 Earned autonomy

**Levels**

| Level | What happens | How it is reached |
|---|---|---|
| Ask (default) | The agent asks as usual. Forenod only watches and seals | Every type starts here |
| Act and tell | Forenod allows requests of this type when its specific prediction is high enough; each one appears in the digest and on the dashboard | An offer the user accepts on forenod.com |
| Act quietly | Same, but listed only in the weekly digest | A second offer after 100 more decisions at "act and tell" with no rollback; separate opt-in |

**When Forenod offers "act and tell" for a type.** All of these must hold:

1. The type is grantable (not hard-never, not `unknown`).
2. Enough real decisions: at least 30 for standard types and 60 for types marked "after a longer record" in 7.2.
3. The 5th percentile of the posterior approval rate is at least 0.90 (0.95 for longer-record types). With no game prior and 30 approvals in a row, the posterior is Beta(31, 1) and its 5th percentile is 0.05^(1/31), about 0.908, so 30 clean approvals are just enough.
4. No rejection in the last 10 decisions of the type.
5. Forenod's own sealed accuracy on the type is at least 0.90 over its last 30 predictions.
6. The evidence spans at least 3 different days.

**Nothing from the game lowers a bar.** Forenod is advice and not a permission. That somebody is bold in a game is no reason for their agent to delete a file without asking: choices in a game cost nothing, people can make themselves look bolder there than they are at work, and someone could play it on purpose to unlock autonomy. So every rule about being sure is put to two readings of the same answers, the one the guesses are made from, where the game leans on the starting point, and one with nothing of the game in it, and the more careful of the two counts. That holds for the offer (rules 2 and 3), for each request inside a grant, for the guard's questions, and for where a plan is told to stop. The game can hold an offer back. It can never bring one forward by a single answer. (Until December 2026 a game that had predicted somebody well could shorten rule 2 by a third. That is gone.)

**Inside a grant, each request is still checked.** A grant means "allow requests of this type when the specific prediction is at least 0.90". A request that is novel and hard to undo, or unusually large (for example an edit touching many files), falls below that and is asked as usual.

**Rollback**

- Triggers: the user runs `forenod oops` or presses "That was wrong" on any auto-allowed action; the user rejects a request of the same type when it is asked; a correction is detected (opt-in, section 6.3); and, in v1, an auto-allowed edit is reverted by the user within 30 minutes.
- Effect: the type returns to "Ask" at once. It can be offered again only after 15 new approvals in a row, with all the rules above.
- Circuit breaker: two rollbacks within 7 days, in any types, pause all grants and return the user to shadow mode until they resume on the dashboard.

### 9.7 The signed grant bundle

```json
{
  "user": "usr_...",
  "device": "dev_...",
  "issued_at": "2027-01-12T09:00:00Z",
  "expires_at": "2027-01-13T09:00:00Z",
  "hard_never_version": 3,
  "grants": [
    { "id": "grt_...", "type": "shell.test", "level": "act_and_tell",
      "scope": "*", "min_p": 0.90, "granted_at": "2027-01-11T18:02:00Z" }
  ],
  "revoked": ["grt_..."],
  "sig": "ed25519:..."
}
```

The CLI verifies the signature against pinned public keys (with a rotation list), refuses an expired bundle, and re-checks every grant against its own compiled hard-never list. The bundle also carries the per-type posterior parameters, so the CLI can predict without the network (appendix E).

### 9.8 The profile summary

A short list of work-style statements built from the record ("runs tests before every commit", "wants a summary before any message goes out", "prefers small pull requests"). Each statement links to its evidence, and the user can edit or delete any of them. The summary is what `SessionStart` injects and what `forenod_profile` returns. It never contains anything beyond work style. On Pro, the profile writer proposes matching edits to `CLAUDE.md` or `AGENTS.md` as a diff the user approves; nothing is written without that approval.

---

## 10. The record and its seals

### 10.1 Events

Every fact about a user is an append-only event:

| Event | Source |
|---|---|
| `game.choice` | A game scene answered (with `rt_ms`) |
| `game.self_report` | An onboarding self-report answer |
| `agent.request` | A permission request seen (features only) |
| `prediction.sealed` | Forenod's commitment, before the outcome |
| `agent.outcome` | Approved, rejected, interrupted, approved-always |
| `prediction.revealed` | Salt and prediction published after the outcome |
| `auto.allowed` | Forenod allowed a request under a grant |
| `auto.feedback` | Kept, "that was wrong", reverted |
| `offer.made` / `offer.accepted` / `offer.declined` | Autonomy offers |
| `grant.created` / `grant.revoked` / `grant.rolled_back` | Grant life cycle |
| `mcp.check` / `mcp.outcome` | Checks and outcomes from MCP clients |
| `consent.granted` / `consent.revoked` | Third-party access (later) |

### 10.2 Hash chain

Each user's events form a chain: `hash_i = SHA-256(hash_{i-1} || canonical(event_i))`, where `canonical` is RFC 8785 JSON canonicalisation and the first link is `SHA-256("forenod-genesis" || user_id)`. Changing or removing any past event breaks every hash after it.

### 10.3 Seals

- `commitment = SHA-256(salt || canonical(prediction))`, with a fresh 16-byte random salt. The first 8 hex characters are what the user sees ("My guess is sealed. 33eb1eab"), exactly as the live game does today.
- After the outcome, a `prediction.revealed` event publishes the salt and the prediction, so anyone holding the export can check the commitment.
- **Server-sealed** predictions reached the server, which timestamped them, before the outcome event. **Locally sealed** ones were committed on the user's computer while offline. Both count in the user's own report; only server-sealed predictions count in any published accuracy figure.
- Game choices use the identical scheme.

### 10.4 Public daily root

At 00:00 UTC every day, Forenod builds a Merkle tree whose leaves are `(pseudonymous user id, chain head)` and publishes the root as a signed commit to a public repository (`forenod/transparency`) and on forenod.com/transparency. Each user's export includes inclusion proofs. Consequence: nobody, including Forenod, can later invent or backfill a user's history without the published roots exposing it. A record that cannot be backfilled is a large part of the moat: a competitor that starts later cannot produce two years of sealed history for a user.

### 10.5 Ownership

- The record is the user's. `forenod export` and the dashboard give the full chain, reveals and proofs as JSONL; a small open-source verifier checks them.
- Deleting the account deletes the events. Published roots stay public but reveal nothing about content.
- Other agents and companies may read a user's record only through an explicit consent screen with narrow scopes (`record:check`, `record:summary`; never the raw events by default). This is the later API (section 17.4).

---

## 11. The game: The Last Ferry

### 11.1 Its three jobs

1. **Onboarding** (first visit, 3 to 5 minutes): a starting prior for the parameters that matter most for autonomy.
2. **Parallel play** (the daily ferry, 60 to 90 seconds): keeps measuring, especially for decisions real work produces rarely.
3. **Question channel:** Forenod's own open questions, and questions agents queue with `forenod_ask_later`, are asked here as scenes instead of interrupting the user during work.

It never unlocks autonomy on its own (9.6).

### 11.2 Parameters

| Code | Parameter | Question it answers | Onboarding? |
|---|---|---|---|
| P1 | Ask threshold | How unsure before you would rather be asked than have it done? | Yes |
| P2 | Reversibility weight | How much does "hard to undo" raise your caution? | Yes |
| P3 | Inform preference | Told before, told after, or not told? | Yes |
| P4 | Verify first | Check before acting, or act and fix? | Yes |
| P5 | Quality risk | Ship rough or polish first? | Daily |
| P6 | Money risk | Risk with money | Daily |
| P7 | Social risk | Risk to reputation and relationships | Daily |
| P8 | Patience | Wait for better, or take it now? | Daily |
| P9 | Cost to others | Caution when someone else pays for a mistake | Daily |
| P10 | Rule flexibility | Follow the procedure or take the shortcut? | Daily |

The literature asks for 10 to 20 choices per parameter (4.4). Onboarding cannot do that for ten parameters, so it spends its 12 to 16 choices on P1 to P4 (three or four each, a rough estimate), and daily play brings every parameter to 10 to 20 choices over two to four weeks. The product says this honestly: the first result is a sketch.

### 11.3 Scene structure

Each scene belongs to a **family** (one parameter, one situation template) and has several **surface variants** (different stories for the same dilemma), so that the same construct is asked at least twice in different guises (rule 6) and players cannot learn the scene.

A scene has: a vignette of at most 90 words in the ferry world; two to four options; for each option, its evidence (which parameter, which direction, what weight); the situation features it fixes; and, after calibration, its crowd split and item parameters. Schema and two full examples are in appendix G.

### 11.4 Situation features varied on purpose

Within each family, scenes vary one feature at a time (rule 3): who bears the cost (you, someone else, both), how reversible the outcome is, time pressure, whether anyone is watching, size of the stakes, whether more information is available, and whether asking is possible at all. These are the same dimensions as the real decision features in 7.3, which is what lets a game response pattern ("asks more when it can't be undone") inform a real one.

### 11.5 Adaptive selection

- Each user has a running estimate (mean and uncertainty) for every parameter.
- Option probabilities follow an item response model whose item parameters come from calibration (11.6).
- The next scene is the one with the highest expected information gain about the parameters that matter now (P1 to P4 during onboarding; the most uncertain parameters linked to the user's near-offer action types afterwards).
- Constraints: no family twice in a row; at most one clearly moral scene per session; alternate surface stories.
- Onboarding stops at 16 choices, or earlier (minimum 10) once the core parameters are estimated tightly enough.
- Before each choice, the model's predicted option is sealed. Response time is recorded from the moment the options are readable.

### 11.6 Calibration before a scene goes live

A new scene first runs on a calibration panel (waitlist volunteers or a paid panel, at least 200 people per family) to estimate its crowd split and item parameters. Scenes with a split outside 20 to 80% or with poor discrimination are rewritten or dropped (rules 2 and 4). Panel cost is an assumption to price before committing (section 18).

### 11.7 Self-report at the end of onboarding

Three questions, anchoring P1 to P3 (rule 7):

1. "When an assistant isn't sure you'd want something done, you'd rather it: asks you first / does it and tells you / just does it."
2. "If something can be undone in a minute, how much do you want to be asked first?" (1 to 5)
3. "How much does it bother you to be asked about things you always say yes to?" (1 to 5)

### 11.8 Authoring checklist

- Both options are defensible; there is no obvious "good person" answer (rule 8).
- Costs are concrete and felt ("you'll miss the last ferry" rather than "a bad outcome").
- At most 90 words; plain language; readable on a phone in one screen.
- No real people, brands or current events; no violence; nothing about identity, health, politics or religion.
- Every option carries declared evidence; the family and parameter are tagged.
- Language models may draft scenes, but every scene is reviewed by a person and calibrated before it enters the pool.

### 11.9 Mirror scenes

Mirror scenes come from the user's own week. Forenod picks real situations where it was unsure (predictions between 0.35 and 0.65), action types close to an offer, and rare types, and turns their **features** (never their content) into a short scene, labelled "From your week":

> Your agent wants to install a new package in a repo you worked on yesterday. It's the first time it has asked for this one, and it has already asked you three times in the last ten minutes. Ask me / Let it / Let it and tell me after.

Mirror answers are stored as stated evidence (source `game.mirror`) and weighted like the game, never like real decisions. Questions agents queue through `forenod_ask_later` appear in the same slot. At most one mirror scene per daily session.

### 11.10 What the player sees

- Before each choice: "My guess is sealed. 33eb1eab"; after it: "I guessed the hat."
- Result: **"I called 11 of your 16 choices."** Then one or two "where you surprised me" scenes, and two plain lines on what it means for agents, for example: "You'd rather be told after than asked before, as long as it's easy to undo." No personality labels.
- Call to action: **"Save my record"** (email link or GitHub). The anonymous session is attached to the account; choices made before saving count only once saved.
- Share card and Open Graph image: "Forenod called 11 of 16 of my choices. Can it call yours?" It never shows parameters or traits publicly.

### 11.11 Data quality

- A response under 600 ms on a scene longer than 60 words is down-weighted.
- The same option position chosen five or more times in a row is flagged.
- Paired surface variants measure the player's own consistency; inconsistent players' game evidence is weighted less.

### 11.12 The daily ferry

Three scenes a day, about a minute. Streaks are shown but never punished. Reminders are opt-in. After each session the player sees which kinds of work stand nearest to an offer, by their answers at work: no answer in the game moves one nearer (9.6). At most one mirror scene per day.

### 11.13 Build notes

- Reuse the live site's front end and writing. Mobile first. No WebGL in the game path, so it loads in the X in-app browser.
- Every choice is persisted the moment it is made (this replaces the volatile buffer in 3.2).
- Anonymous sessions use a first-party cookie and a server-side session id; nothing is stored in third-party trackers.

### 11.14 From game to model

The game produces a parameter vector $z_u$ (means and uncertainties). Until there is enough data to learn the mapping $\beta$ from parameters to real-work families (assumption: about 300 users with 100 or more real decisions each), it is set by hand from theory:

| Real-work family | Game parameters that inform it |
|---|---|
| All families | P1 ask threshold, P2 reversibility weight |
| `edit.*`, `git.push_branch`, `gh.pr_*` | P5 quality risk, P4 verify first |
| `shell.test`, `shell.build`, `shell.lint_format` | P4 verify first (a high value makes running checks without asking more acceptable) |
| `shell.install_deps`, `edit.config` | P2 reversibility, P10 rule flexibility |
| `gh.pr_comment`, anything seen by others | P7 social risk, P9 cost to others |
| Level choice ("act and tell" or "act quietly") | P3 inform preference |

---

## 12. The user journey, step by step

This is written as the founder's own first run, which is also the path every early user follows. One difference: during the founder's 30-day sealed pilot, his dashboard hides accuracy, baseline comparisons and offers (18.3). They switch on when the pilot ends.

### 12.0 What you need

- A Claude Pro or Max subscription, with Claude Code installed and signed in.
- macOS or Linux (Windows through WSL in v0; native Windows in v1).
- Node.js 18 or later, for installing the CLI from npm.
- Optionally a GitHub account, for one-click sign-in.

### 12.1 The day before (founder only)

1. Freeze the two baselines (9.2) and write down the pilot's hypotheses, primary metric and stopping rule (18.3). Register them publicly before day 1.
2. Decide which repos are in the pilot (all of them is simplest).
3. Turn on the status line, so the shadow mode is visible all day.

### 12.2 Day 0, minutes 0 to 5: play

1. Open forenod.com and press **Play The Last Ferry (3 min)**. No sign-up.
2. Answer 12 to 16 scenes. Before each one, "My guess is sealed. 1f0c9a2e"; after it, "I guessed the cart."
3. Answer the three self-report questions.
4. See the result: "I called 11 of your 16 choices", where you surprised it, and two lines on what it means for your agents.
5. Press **Save my record** and sign in with GitHub or an email link. The anonymous session joins the new account.

### 12.3 Day 0, minutes 5 to 10: connect Claude Code

The dashboard shows one card: **Connect your agent**, with two commands.

```text
$ npm i -g forenod
$ forenod init

Forenod 0.1.0
Sign in: open https://forenod.com/device and enter KQ7-M4P
✓ Signed in as artun@…

Found agents:
  Claude Code   ~/.claude/settings.json
  Codex         not found
  Cursor        not found

Forenod will add 7 hooks to ~/.claude/settings.json. Nothing else changes.
  + "SessionStart":      forenod hook claude SessionStart
  + "PreToolUse":        forenod hook claude PreToolUse
  + "PermissionRequest": forenod hook claude PermissionRequest
  + ... (full diff shown)
Write these changes? (y/N) y
✓ Hooks added. Mode: shadow. Forenod watches and seals; it approves nothing.

Also add Forenod's MCP server to Claude Code? It lets Claude read your
work-style summary. (y/N) y
✓ Ran: claude mcp add --transport http forenod --scope user https://mcp.forenod.com/mcp
  Next: run /mcp inside Claude Code and sign in.

Sending a test event... ✓ 142 ms
Done. Open Claude Code and work as usual.
```

If the status line is turned on (`forenod statusline`), the next Claude Code session shows `forenod · shadow day 1 · 0 sealed`.

### 12.4 Week 1: shadow mode

- Work exactly as usual. Every time Claude Code asks for permission, Forenod seals a prediction before you answer. You see nothing different in the prompt itself.
- The dashboard fills in live: decisions per action type, each prediction revealed once you have answered, running accuracy.
- Nothing is approved by Forenod during this week, whatever the numbers say. Shadow mode lasts at least 7 days and at least 50 decisions.
- Founder only: confirm the open item in 6.3 (which events fire on a rejection) on real sessions during the first two days.

### 12.5 Day 7: the first report

Sent by email and shown on the dashboard. Example:

> **Week 1. 184 decisions, 171 of them sealed on the server.**
> Of those 171, I predicted 163 (95%). A model that sees only the situation predicted 144 (84%).
>
> | Action | Decisions | You approved | I was right | Situation-only was right |
> |---|---|---|---|---|
> | Run tests | 41 | 41 | 40 | 37 |
> | Edit code | 62 | 58 | 57 | 52 |
> | Install packages | 9 | 4 | 7 | 5 |
> | Git commit | 22 | 22 | 22 | 19 |
> | ... | | | | |
>
> **Where I was wrong:** you said no to a `npm install` on Tuesday evening, three prompts in a row. I didn't expect it.
>
> **Game-you and work-you agree on 81% of your decisions.**
>
> **Close to an offer:** run tests (ready), git commit (needs 8 more decisions on different days).

### 12.6 Weeks 2 to 4: the first offers

An offer appears on the dashboard and in the next digest, never inside Claude Code:

> **Run tests without asking?**
> You approved all 41 test runs over 6 days. I predicted 40 of them.
> I'd let Claude Code run tests on its own and list every run in your daily digest. If one is ever wrong, tell me ("that was wrong" or `forenod oops`) and I go back to asking.
> **[Allow, and tell me]   [Not yet]   [Never offer this]**

After **Allow, and tell me**:

1. The grant enters the signed bundle; the CLI picks it up at the next session start, or within five minutes.
2. The next time Claude Code is about to ask "Run `npm test`?", Forenod's `PermissionRequest` hook answers `allow`. Claude Code runs the tests without stopping.
3. The run appears on the dashboard and in the daily digest, with a **That was wrong** button.
4. A test command Forenod has never seen in this repo, or a changed test script, is still asked about (9.6).

### 12.7 In parallel: the daily ferry

- Three scenes a day, about a minute, from a phone or the browser.
- Some are mirror scenes "from your week", built from decisions Forenod was unsure about.
- After each session: "Closest to an offer: build the project." Never that playing moved one closer, because it does not (9.6).

### 12.8 Month 2: a second tool

```text
$ forenod connect codex
✓ Added Forenod hooks to ~/.codex/hooks.json
! Codex runs new hooks only after you trust them: open Codex, run /hooks,
  review the Forenod entries and trust them.
✓ Ran: codex mcp add forenod --url https://mcp.forenod.com/mcp
  Next: codex mcp login forenod
```

The new tool starts in shadow mode, but it does not start from zero: the record is the prior, so offers come much sooner. Grants do not jump across tools on their own. Instead the dashboard offers: "You allowed tests in Claude Code. Allow them in Codex too, after a 10-decision check?" This is the portability moment: the record belongs to the user, not to the tool.

### 12.9 Any time: Claude chat

Add `https://mcp.forenod.com/mcp` as a custom connector. Claude can then read the work-style summary and ask `forenod_check` before acting in other connected apps. It never approves anything there.

### 12.10 Pause, revoke, leave

- `forenod pause --for 2h` or the dashboard's **Pause**: agents ask as usual; recording continues unless turned off.
- Revoke any grant from the autonomy map or with `forenod revoke <type>`.
- `forenod uninstall` removes every hook and MCP entry the CLI added. Deleting the account deletes the record.

### 12.11 Later: other agents ask for access

A company's agent (a booking or shopping assistant, say) asks to check the user's record. The user sees a consent screen: "TripAgent wants to check your Forenod record before booking. It will see: whether you'd approve a specific action (yes/no and confidence). It won't see: your decisions, your code, your game answers." Allow, Deny, revoke any time.

---

## 13. Screens and copy

### 13.1 Landing (forenod.com)

- **Headline:** "Your agents ask too much. Forenod learns when they don't need to."
- **Subhead:** "It seals a guess before every decision you make, shows you how often it was right, and earns your agents permission one action at a time."
- **Primary button:** "Play The Last Ferry (3 min)". **Secondary:** "Connect Claude Code".
- **Proof strip:** "Sealed predictions · Accuracy against a baseline · Revoke in one click · Never deletes, pushes to main or spends money".
- **How it works (four steps):** Play. Connect. Watch it guess. Let it earn.
- **What it never does:** the hard-never list in plain words (8.1).
- **Footer:** Transparency log, Privacy, Terms, Status.
- Campaign domain (knowsyoubest.com) goes straight into the game.

### 13.2 Game

- Scene screen: vignette, options as large buttons, the sealed hash under the options.
- Reveal: "I guessed the hat." with a short animation; the player's choice stays highlighted.
- Result screen: as in 11.10.
- Share sheet: copy link, X, WhatsApp; the per-result Open Graph image.

### 13.3 Connect

- Two commands with copy buttons, a short "what this changes on your computer" note (7 hooks in one settings file, nothing else), and a live indicator that turns green when the test event arrives.
- Tabs for Codex, Cursor and Claude chat.

### 13.4 Dashboard home

- Mode banner: "Shadow mode · day 4 of 7 · 96 decisions sealed".
- Today: decisions, predicted correctly, auto-allowed, rollbacks.
- Accuracy so far against the baseline, with a small chart over days.
- Offers waiting (cards as in 12.6).
- Recent auto-allowed actions with **That was wrong**.
- Daily ferry: today's three scenes.

### 13.5 Autonomy map

One row per action type: level (Ask / Act and tell / Act quietly), decisions, your approval rate, Forenod accuracy, baseline accuracy, status ("8 more decisions on different days to an offer", "Offered", "Granted 12 Jan"), and actions (Revoke, Never offer). Hard-never types are listed at the bottom, greyed out, with "Forenod never automates this".

### 13.6 Weekly report

As in 12.5, plus calibration ("when I said 90%, you approved 88% of the time"), game-you against work-you, and what changed since last week.

### 13.7 Record

A timeline of events with filters (agent, type, outcome), each sealed prediction with its hash and reveal, a **Verify my record** button that checks the chain and the latest public root in the browser, and **Export**.

### 13.8 Settings

Connected agents and devices, opt-ins (learn from corrections; send repo names), redaction preview ("this is exactly what leaves your computer"), pause, notifications, delete account.

### 13.9 Edge states

| State | What the user sees |
|---|---|
| Codex hooks not trusted | "Codex hasn't trusted Forenod's hooks yet. Open Codex and run /hooks." |
| CLI offline for over 24 hours | "Your grants have expired on this computer until it reconnects. Agents ask as usual." |
| Managed (company) environment | "This computer's agent settings are managed by your organisation. Forenod stays in shadow mode here." |
| Paused | "Forenod is paused until 16:40. Agents ask as usual." |
| Circuit breaker | "Two things went wrong this week, so I've paused all grants. Review them and resume when you're ready." |

---

## 14. Pricing and billing

### 14.1 Plans

| Plan | Price | Includes |
|---|---|---|
| **Free** | $0 | The game and daily ferry, shadow mode, 1 connected tool, 300 sealed predictions a month, a weekly headline report, full export, **1 active grant** |
| **Pro** | $15 a month, or $12 a month billed yearly ($144) | Unlimited tools, predictions and grants; full weekly report (per type, calibration, misses); mirror scenes; profile writer; "act quietly" level |
| **Team** | By size, for the whole team: $490 a month up to 10 people, $990 up to 25, $2,500 up to 75. $500 once to try it for 30 days, and it comes off the first month | Everything in Pro for each person, plus a senior’s echo lent to the team’s agents, the Friday page, team policies, admin controls, team-level stats and an audit log of grants |
| **API** | From $500 a month, then usage | Per-end-user records and the check call at scale, consent screens, SLA |
| **Audit** | $8k to $15k per study | A sealed-prediction study of how often a company's agent picks what its users would have picked |

"1 active grant" on Free is a change from the business plan and an experiment: one taste of autonomy should be the strongest reason to upgrade. Measure it against a Free plan with no grants.

Above 300 predictions a month, Free keeps recording outcomes but stops sealing new predictions until the next month, and the report says so.

### 14.2 Why these prices

Forenod is priced as an add-on below the tools it plugs into. For reference, [Cursor Teams](https://cursor.com/blog/teams-pricing-june-2026) costs $40 per seat a month on monthly billing, and the memory layer Mem0 sold self-serve plans at [$19 and $249 a month](https://pricingsaas.com/news/article/mem0-drops-starter-and-pro-self-serve-pricing-for-free-and-custom-plans) before moving to free and custom plans in October 2026. Users bring their own models, so Forenod pays for no inference except the baseline's in the pilot; its own compute stays under $1 per Pro user a month (assumption), and the target gross margin is 85% or more.

A team pays for its size and not for each person. A price that goes up with everybody who joins makes people think twice before they invite somebody, and the echo is worth more the more of them ask it. So growing past a size cuts nobody off: whoever runs the team is told by how many they are over and what the next size costs, and takes it when they like. Past 75 people they write to us.

### 14.3 Trials and founding members

- A 14-day Pro trial without a card starts automatically when a user earns their **second** offer, the moment Pro's value becomes visible. It is an entitlement inside Forenod, not a Stripe trial, so there is no card friction.
- A team's trial costs $500 once, lasts 30 days and is for up to 25 people. There is no subscription behind it, so it ends by itself; a letter says so five days before. What was paid comes off the first month the team goes on with, and only off that one: on the smallest size that month is free and the last $10 are not carried over. One trial for a team, and none for a team that has paid before.
- Founding members (the first 500 from the waitlist): Pro at $9 a month for as long as they stay subscribed (assumption; test it).

### 14.4 Payment provider: Stripe Managed Payments

Stripe's merchant-of-record product, where Stripe (through Link) becomes the seller of record and handles indirect tax (verify all points at setup):

- **Eligibility:** businesses based in the United Kingdom (GB) are on the supported list, along with the US, Canada, most of the EU and others. Access also depends on an eligibility review of business type and geography. Only direct integrations are supported (no Connect platforms).
- **Products:** digital products only, sold directly, fully automated. Each product needs an eligible tax code. For Forenod, `txcd_10105004` (AI as a service, cloud based and downloaded, business use) fits a cloud service with a locally installed CLI; `txcd_10103001` (SaaS, business use) is the simpler alternative. The business and personal split only matters for US sales. Confirm the choice with Stripe or an accountant.
- **What Stripe handles:** sales tax, VAT and GST in more than 80 countries (calculated, collected, filed and remitted), fraud, disputes, receipts and invoices, and transaction-level support through Link.
- **What changes for customers:** the statement shows `LINK.COM* <descriptor>`; receipts come from Link; customers can manage subscriptions on the Link website as well as in Forenod's Customer Portal; custom domains are not supported on the checkout page.
- **Refunds:** Link support can refund within 60 days in some cases, and Stripe may refund a customer's request itself if Forenod does not answer within 48 hours. Keep the support email in the Stripe dashboard monitored.
- **Customers:** more than 195 countries and territories, with a short restricted list.
- **Fees:** not checked for this document. Read the current Managed Payments fee on stripe.com/pricing before launch and put it into the unit economics.
- **If Stripe's review declines:** use another merchant of record (Paddle or Lemon Squeezy), or plain Stripe Billing with Stripe Tax and Forenod's own VAT registrations.

### 14.5 Integration

1. **Catalogue in Stripe:** products Pro and Team, each with the eligible tax code; prices Pro monthly ($15), Pro yearly ($144), founding ($9), a team's three sizes (monthly, quantity always one) and its trial (once). The list is `apps/api/src/prices.ts`, and everything that says or charges a price reads it from there. List prices in USD; Adaptive Pricing shows local currency. Tax added on top (`tax_behavior: exclusive`), shown at checkout.
2. **Checkout:** `POST /v1/billing/checkout` (`{ "price": "team_25" }`) on Forenod's API creates a Checkout Session with `mode=subscription` (`payment` for a team's trial), `managed_payments[enabled]=true`, `client_reference_id=<user id>`, and success and cancel URLs, then redirects.
3. **Webhooks** (`POST /v1/webhooks/stripe`, signature verified): `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, and what went back: `charge.refunded`, `charge.dispute.created`, `charge.dispute.funds_withdrawn`. Never rely on the success page alone.
4. **Entitlements table:** plan, status, size (in `seats`), current period end, grace-until, and what a trial still takes off a month (`credit`). The credit goes to Stripe as one coupon with the team's name, good for one bill; it is written off when the subscription that carries it starts, and taken back when the trial is refunded or a bank takes its money back. The CLI receives limits (tools, grants, predictions) inside the signed grant bundle.
5. **Customer Portal** for upgrades, downgrades, cancellation and payment methods.
6. **Failed payment:** 7 days of grace, then the account moves to Free. Grants beyond Free's one are **paused, not deleted**; the user chooses which one stays active.
7. **Cancellation:** Pro continues to the end of the paid period, then as above.

### 14.6 Team plan details

- An organisation with a size and invites by email or by email domain.
- Admin policy: which action types members may grant at all, extra hard-never entries, "shadow only" for the whole organisation, required "act and tell" (no "act quietly").
- **Members' records stay theirs.** Admins see team-level statistics (decisions, accuracy, interruptions saved, grants by type) and the grant audit log, not individual decisions, unless a member chooses to share. This is both the right default and a selling point to developers.
- Managed-settings deployment for organisations that push agent configuration centrally.

### 14.7 API and audits

Sales-led and invoiced in v1. The API is specified in 17.4; audits follow the protocol of the founder's pilot (18.3) on the customer's users, with their consent.

---

## 15. Privacy, security and legal

### 15.1 What leaves the user's computer

| Sent by default | Sent only with an opt-in | Never sent |
|---|---|---|
| Action type and situation features (7.3) | Repository names | File contents, diffs |
| A command "shape": known tokens kept, everything else replaced (`git commit -m <str>`, `npm install <pkg>`) | Full commands, after redaction | Prompts, model replies, transcript text |
| Repo-relative paths with unknown directory and file names hashed | Corrections detected in prompts (a label only) | Environment variables, secrets, keys |
| Outcome labels, response times | | Anything from outside the repo |
| Game choices and self-reports | | |

A redaction preview in settings shows a user exactly what their last ten events looked like on the wire.

### 15.2 Redaction rules (CLI, before anything is queued)

- Secret patterns (API keys, tokens, private keys, connection strings) and high-entropy strings become `<secret>`.
- The home directory becomes `~`; usernames, emails and hostnames become placeholders; URLs keep only the host.
- Anything after `-m`, `--message`, `--body`, `--title` becomes `<str>`.
- The redactor is tested on a corpus of real commands and fails closed: if it cannot parse a command, only the action type and features are sent.

### 15.3 Legal basics (UK GDPR; not legal advice, check with a lawyer)

- **Controller:** Forenod's company. **Processors:** hosting, database, email, Stripe, analytics, error tracking, and the language-model provider for the pilot baseline. Publish the list.
- **Lawful bases:** contract for running the service; consent for research use, for publishing aggregate results and for the pilot; legitimate interests for security logs.
- **Profiling:** Forenod profiles by design. Provide transparency (every prediction is visible with its reasons on the record page), easy objection (pause, revoke, delete), and complete a **DPIA before the beta**.
- **Automated decisions:** Forenod's approvals act only on the user's own tools, within scopes the user granted; they have no legal or similarly significant effect on the user. Document this reasoning in the DPIA anyway.
- **Transfers:** US processors need a UK transfer mechanism (the UK-US data bridge for certified vendors, or the IDTA or addendum).
- **Retention:** events are kept while the account is active and deleted within 30 days of account deletion (backups within 35 days). Aggregates that cannot identify anyone are kept.
- **Age:** 18 and over only.
- **Special-category data:** never collected. The game avoids health, religion, politics, sexuality and identity.
- **Registration:** pay the ICO data protection fee once the company processes personal data.
- **Turkey:** if Turkish users are targeted, check KVKK obligations as well.

### 15.4 Security

- Web sign-in with passkeys, GitHub OAuth or email links. CLI tokens are device-bound, short-lived with rotating refresh tokens, stored in the OS keychain, and revocable per device.
- **The CLI never executes anything it receives from the server.** The server sends data only: grants, limits, predictions. No remote commands, no remote code, no auto-updates that bypass the package manager.
- Grant bundles are signed with Ed25519; the CLI pins the public keys and re-checks the hard-never list itself.
- CLI releases are published with npm provenance and signed binaries.
- Row-level security per user in the database; encryption at rest and in transit; rate limits; an audit log of admin actions; secrets in a managed secret store.
- A penetration test before the Team plan launches; a bug bounty later; a written incident response plan before the beta.

### 15.5 Company and admin checklist

- [ ] Company incorporated (a UK private limited company is the default assumption), business bank account, Stripe account in the company's name.
- [ ] **If you are in the UK on a visa,** check before incorporating whether its conditions allow you to run, work for and be paid by a UK company. If they do not, a co-founder as director or a company in another country may be needed. Get advice; this decides how payments are set up.
- [ ] Written IP agreement with volina covering the persona engine overlap (from the business plan), before raising.
- [ ] Terms of service, privacy notice and (for Team and API) a data processing agreement, drafted or reviewed by a lawyer.
- [ ] ICO fee, DPIA, processor list.
- [ ] An accountant's view on VAT, even with a merchant of record.
- [ ] Trademark filings (2.3).

---

## 16. Stack and repository

### 16.1 Choices for v0

TypeScript everywhere in v0, so one person can move across the CLI, the API, the MCP server and the web app.

| Need | Choice | Alternatives |
|---|---|---|
| Web app | Next.js on Vercel | Remix, SvelteKit |
| API | TypeScript (Hono) on Fly.io or Railway | Cloudflare Workers |
| MCP server | Official MCP TypeScript SDK, Streamable HTTP, stateless | |
| Database | Postgres (Neon or Supabase) in a UK or EU region, Drizzle migrations, row-level security | |
| Web sign-in | Better Auth or Auth.js | |
| MCP authorization server | A provider that supports MCP OAuth with CIMD and DCR (check WorkOS AuthKit, Stytch, Descope, Auth0 at build time) | Self-hosted `node-oidc-provider` |
| CLI build | Bun compile to single binaries per platform, published through npm | Node SEA |
| Shell parsing | tree-sitter-bash | |
| Email | Resend or Postmark | |
| Product analytics | PostHog (EU cloud) | |
| Errors | Sentry | |
| Payments | Stripe Checkout with Managed Payments | Paddle, Lemon Squeezy |
| Transparency log | Signed commits to a public GitHub repo; OpenTimestamps optional | |
| Model v1 | Python service (NumPyro or a custom Laplace update), nightly population refit | |

### 16.2 Repository layout

```text
forenod/
  apps/
    web/          landing, game, dashboard, billing pages
    api/          REST API, Stripe webhooks, grant bundle signing
    mcp/          remote MCP server
  packages/
    cli/          forenod CLI and hook handlers (claude, codex, cursor adapters)
    taxonomy/     action types, shell classifier, hard-never list (shared by CLI and server)
    record/       canonical JSON, events, hash chain, seals, Merkle roots, verifier
    model/        v0 Beta-Binomial, offers, rollbacks, reports
    game/         scene schema, adaptive selector, item response utilities
    ui/           shared components
  plugins/        Claude Code plugin and marketplace.json (published to forenod/plugins)
  scenes/         scene bank (YAML) and calibration results
  infra/          infrastructure as code, database migrations
  docs/           this spec, runbooks
```

### 16.3 Reuse from the ECHO repository

The game front end and writing, the sealing code behind "My guess is sealed", and the persona engine's ideas (its 8 axes become a starting point for the parameter list in 11.2). Do not carry over the volatile locomotion buffer or the synthetic corpus.

### 16.4 Performance budgets

| Path | Budget |
|---|---|
| Hook handler, grant check only (no network) | p95 under 50 ms |
| Hook handler including the seal call | p95 under 400 ms; falls back to a local seal at 800 ms |
| Hook timeout configured in each agent | 3 s (on timeout the agent simply asks) |
| Server seal endpoint | p95 under 150 ms |
| Revoke reaching an online CLI | under 60 s |

---

## 17. API, MCP and authentication

### 17.1 REST API (`https://api.forenod.com/v1`)

| Method and path | Purpose |
|---|---|
| `POST /device/code`, `POST /device/token` | CLI sign-in (device authorization grant) |
| `GET /me`, `GET /entitlements` | Account and plan |
| `GET /grants` | Signed grant bundle; supports `If-None-Match` |
| `GET /grants/revocations` | Cheap revocation check (ETag) |
| `POST /predict` | Seal a prediction for a request; returns `seal_id`, `commitment`, `p`, `recommendation` |
| `POST /events` | Batch of events from the CLI queue |
| `POST /outcomes` | Outcome for a `seal_id` (also accepted inside `/events`) |
| `POST /feedback` | "That was wrong" or kept, for an auto-allowed action |
| `GET /offers`, `POST /offers/{id}/accept`, `POST /offers/{id}/decline` | Autonomy offers (web only; the CLI never calls accept) |
| `POST /grants/{id}/revoke` | Revoke |
| `GET /reports/weekly?week=` | Report data |
| `GET /record/export` | Full record with reveals and proofs |
| `POST /game/sessions`, `GET /game/next`, `POST /game/choices`, `POST /game/claim` | Game |
| `POST /billing/checkout`, `POST /billing/portal`, `POST /webhooks/stripe` | Billing |
| `GET /transparency/roots/{date}` | Public daily root |

`POST /offers/{id}/accept` MUST require a web session with a recent sign-in. CLI and MCP tokens MUST NOT be able to call it.

### 17.2 MCP

Tools as in 6.7, schemas in appendix D. The server is stateless and returns small JSON results. It writes an `mcp.check` or `mcp.outcome` event for every call, tagged with the OAuth client that made it.

### 17.3 Authorization for MCP

- OAuth 2.1 authorization code flow with PKCE (S256).
- Protected resource metadata at `https://mcp.forenod.com/.well-known/oauth-protected-resource`; authorization server metadata at the issuer's `/.well-known/oauth-authorization-server`.
- Client registration through **Client ID Metadata Documents** (what Claude uses as its published identity) and **Dynamic Client Registration** (Cursor, and Codex's default `auto`), both verify.
- Scopes: `profile:read`, `check`, `outcome:write`. No scope can create or accept grants.
- Short-lived access tokens, rotating refresh tokens, per-client revocation in the dashboard.

### 17.4 Third-party API (later)

For companies whose agents act for their own users. The end user links their Forenod record through a consent screen (12.11); the company receives a token with `record:check` (and optionally `record:summary`). `POST /v1/check` returns a probability and recommendation for a described action; `POST /v1/outcome` reports what happened. A company without users' Forenod accounts can instead hold per-end-user records under its own tenant (the API plan), with its users' consent and its own privacy terms.

---

## 18. Build plan

### 18.1 Milestones

Dates assume work starts on Monday 21 December 2026.

| When | Milestone | Done when |
|---|---|---|
| Week 0 (by 23 Dec) | **Setup:** name test, domains, GitHub org, npm name, rename @echoknows, start the Stripe application (its eligibility review takes time), start the company and visa checks | The name is final and the accounts exist |
| Weeks 1 and 2 (to about 6 Jan) | **M1, record and shadow mode for Claude Code:** taxonomy and classifier, hook handler, events API, seals, hash chain, minimal dashboard, both baselines frozen | At least 95% of real permission prompts in the founder's sessions are matched to an outcome; hook latency within budget; uninstall restores the settings file byte for byte; the classifier passes tests on 500 real commands from the founder's own shell history (classified locally) |
| From about 7 Jan | **Founder's 30-day pilot starts** (18.3) | Preregistration is public |
| Weeks 2 to 4 | **M2, game v2:** scene schema, 12 families with 3 variants each (36 scenes), adaptive selector with hand-set item parameters, persistence, "Save my record", result screen, Open Graph images | Median onboarding under 5 minutes on a phone; works in the X in-app browser; every choice persisted |
| Weeks 3 to 5 | **M3, autonomy:** weekly report, offers, grants at "act and tell", signed bundles, revoke, `oops`, rollback, circuit breaker, digest | Grant takes effect within 5 minutes; revoke within 60 seconds online; a suite of at least 200 adversarial commands for the hard-never list never produces an allow |
| Weeks 5 and 6 | **M4, money and paperwork:** Managed Payments, entitlements, Free and Pro gating, privacy notice, terms, DPIA draft | A real card payment in live mode turns on Pro and a cancellation turns it off |
| Weeks 6 to 8 | **M5, reach:** Codex adapter, Cursor adapter, remote MCP with OAuth (CIMD and DCR), custom connector tested in Claude, Claude Code plugin and marketplace | Each adapter passes the same end-to-end test as Claude Code |
| Weeks 8 to 10 | **M6, beta:** waitlist cohorts (50, then 200, then 500), scene calibration panel, founder's 30-day results published, transparency log public | Activation and conversion measured per cohort |
| Week 12 (mid-March 2027) | **Decision gate** from the business plan | Raise if at least 2.5% of active users pay and sealed accuracy beats the situation-only baseline; otherwise change the plan first |

### 18.2 Who builds it

M1 to M3 are within reach of the founder working with a coding agent. Scene writing and calibration (M2, M6) benefit from a second person with a writing or psychology background, part-time. Legal and accounting are bought in.

### 18.3 The founder's sealed pilot

- **Preregistration** (public, timestamped, before day 1): hypotheses, primary metric, analysis, exclusions, stopping rule.
- **H1 (primary):** over 30 days, Forenod's log loss on server-sealed predictions is lower than the frozen situation-only language-model baseline's; the 95% bootstrap confidence interval of the person lift excludes zero.
- **H2:** for the first 20 decisions of each action type, the game-informed prior has lower log loss than a flat prior.
- **H3 (exploratory):** rejections become more likely as the number of prompts in the last 10 minutes rises (prompt fatigue).
- **Exclusions:** locally sealed predictions; periods when Forenod was paused.
- **Keeping it clean:** during the 30 days the founder sees each prediction only after answering, sees no running accuracy and no baseline comparison, and receives no offers (pure shadow mode). Knowing how the model is doing could change how he answers. Grants start after day 30.
- **Stopping rule:** fixed at 30 days. No early stop, no extension.
- **Expected volume (assumption):** 25 to 60 permission prompts a day, so roughly 750 to 1,800 decisions.
- **Publication:** a post with the result whichever way it goes, the redacted sealed commitments and reveals, and the daily roots that prove nothing was backfilled.

### 18.4 Rough costs before revenue (assumptions)

| Item | Cost |
|---|---|
| Domains | about $40 a year |
| Hosting, database, email at beta scale | under $150 a month |
| Language-model baseline during the pilot | a few dollars a month |
| Scene calibration panel (12 families, 200 people each, about 5 minutes) | about $3k to $4k if paid; free if run on waitlist volunteers |
| Lawyer (terms, privacy, DPIA review) | quote needed |
| Trademark filings | quote needed |

---

## 19. Metrics

### 19.1 Events to track (product analytics)

`landing_view`, `game_start`, `scene_choice`, `game_complete`, `record_saved`, `share_clicked`, `cli_init_started`, `tool_connected`, `first_sealed_prediction`, `report_viewed`, `offer_shown`, `offer_accepted`, `offer_declined`, `auto_allowed`, `rollback`, `grant_revoked`, `daily_play`, `checkout_started`, `subscription_active`, `subscription_cancelled`. Every campaign link carries `?ref=`.

### 19.2 Definitions

- **Activated:** a connected tool and at least 20 sealed predictions within 7 days of sign-up.
- **North star:** interruptions saved per active user per week (permission prompts Forenod answered under a grant) **with no rollback that week**.
- **Proof metric:** person lift (9.4), overall and per action type.

### 19.3 Health thresholds (targets, to be tuned)

| Metric | Target |
|---|---|
| Rollbacks per 500 auto-allowed actions | under 1 |
| Offer acceptance | over 50% |
| Grants revoked within 7 days of acceptance | under 10% |
| Calibration error | under 0.05 |
| Game-to-account conversion ("Save my record") | over 25% of completed games |
| Signup to activated | 35% within 30 days (business plan assumption) |
| Active free to Pro within 90 days | 5% (business plan assumption) |

---

## 20. Launch and the waitlist campaign

- **Rename @echoknows to @forenod** and move the existing post's idea ("I don't know you yet.") into the new bio.
- **The launch story is the pilot:** "I let an AI guess every decision I made for 30 days. It sealed each guess before I answered. Here is how often it was right, and here is the proof it didn't cheat." The founder does not appear on camera; the video can be AI-generated and faceless.
- **Sealed crowd-split polls on X:** post a ferry dilemma as a poll, include a salted hash of Forenod's predicted split in the post, reveal the salt after the poll closes. It is on-brand, cheap and invites replies.
- **The game's share card** ("Forenod called 11 of 16 of my choices. Can it call yours?") and the **game-you against work-you** number for developers.
- **Developer channels:** Show HN with the transparency log, MCP server directories, the Claude Code plugin marketplace, and communities of Claude Code, Codex and Cursor users.
- **Waitlist:** let people in by cohort with invite codes, and measure activation and conversion per cohort (18.1, M6).

---

## 21. The business in brief

From the business plan doc (all numbers are assumptions until the first 90 days produce real ones):

- **MRR targets:** about $24k at month 12, $170k at month 24, $480k at month 36 (about $5.8M ARR). Teams overtake Pro subscriptions in year two. A 5,000-person waitlist alone gives about $1.3k MRR: launch fuel, not the business.
- **Pre-seed:** $750k for 18 months. The seed round, around month 12 to 15, needs about $25k MRR growing 15% a month, a preregistered pilot where sealed predictions beat the situation-only baseline on real people, three API design partners with at least one paying, and at least one full-time founder with clean ownership of the engine.
- **Exit:** a $50M exit needs about $5M ARR at a 10x multiple, or a proven capability a buyer cannot build fast enough. Buyers: customer engagement platforms, AI coding tool companies, agent memory and infrastructure companies, AI labs. Two 2026 deals show both ends: MoEngage bought Aampe (an AI agent per customer) for a reported tens of millions in cash, and Anthropic bought Vercept, whose app shut down within 30 days.
- **Closest players:** Plastic Labs' Honcho (user modelling exposed over MCP), Command Code (learns coding taste from accepts, rejects and edits), slagent (an open-source CLI that writes learned rules into instruction files), and the agents' own built-in modes, such as Claude Code's auto mode with its classifier.
- **Moat:** a user-owned, cross-tool, sealed record that cannot be backfilled; the switching cost of earned autonomy (leaving means being asked about everything again); neutrality across tools; priors that carry from one domain to the next.

---

## 22. Risks and open questions

### 22.1 Risks

| Risk | What it would look like | Response |
|---|---|---|
| The person adds too little | Person lift near zero: the situation-only baseline predicts almost as well | Measure it first, on the founder's pilot and the beta, before any paid launch; change the plan if it fails |
| Everything is a yes | Users approve nearly every prompt, so both models score high and the lift is tiny | Then the product is the guard and the "never ask about this" cleanup, not prediction; look at rejections and regret, not raw accuracy |
| Platforms build it in | Coding agents learn per-user preferences from their own accept and reject data | Stay cross-tool, publish measured accuracy, keep the record portable and the user's |
| Hook APIs change | An agent renames events or changes outputs | One adapter per agent, an end-to-end test per adapter in CI, `forenod doctor` |
| Rejections are hard to detect | Outcomes are mislabelled, accuracy is wrong | Confirm in week 1 (6.3); exclude ambiguous cases rather than guess |
| A wrong auto-approval causes damage | Something Forenod allowed should not have run | Hard-never list, narrow types, novelty rule, act and tell, instant rollback, circuit breaker, plain "not a sandbox" copy |
| Privacy objections | Users or companies balk at a behavioural profile | Local classification, shapes instead of commands, export and deletion, members' records stay theirs on Team |
| Name confusion | "Forenod" heard as "Fortnite" | Say-it-aloud test before launch; Prenod as fallback |
| Payments setup blocked | Stripe's review declines, or the founder's company setup is blocked | Another merchant of record; resolve company and visa questions in week 0 |
| Founder focus and IP | volina's persona work overlaps; the founder is also volina's CTO and an MRes student | Written IP agreement; a decision on who works on Forenod full time (business plan, weeks 1 and 2) |
| Pilot reactivity | The founder changes his answers because he is watching the model | Blind the founder to accuracy during the 30 days; no offers until it ends |

### 22.2 Open questions to close during the build

1. Which Claude Code events fire when the user rejects at a permission prompt, and how reliably the transcript marks it (6.3).
2. Which hook events can show the user a one-line message in Claude Code, Codex and Cursor (6.3).
3. Cursor's current hook event names and response fields (6.5).
4. The Managed Payments fee and the outcome of Stripe's eligibility review (14.4).
5. Whether Free should include one grant (14.1).
6. Where the scene calibration panel comes from and what it costs (11.6).
7. The offer thresholds (30 and 60 decisions, 0.90 and 0.95): tune after the founder's pilot (9.6).
8. The result of the say-it-aloud name test (2.2).
9. How a Cursor hook defers to Cursor's own approval flow, and how the user's answer there can be observed (6.5, appendix C).
10. How the hook handler reliably tells an interactive Claude Code or Codex session from a non-interactive run, so that it never allows anything in the latter (8.1, appendix E). Until this is answered, grants work only where the session is positively identified as interactive.

---

## Appendix A. Claude Code hooks (`~/.claude/settings.json`)

What `forenod init` adds, merged into any existing `hooks` object without touching other entries. Timeouts are in seconds.

```json
{
  "hooks": {
    "SessionStart": [
      { "hooks": [ { "type": "command", "command": "forenod hook claude SessionStart", "timeout": 3 } ] }
    ],
    "UserPromptSubmit": [
      { "hooks": [ { "type": "command", "command": "forenod hook claude UserPromptSubmit", "timeout": 3 } ] }
    ],
    "PreToolUse": [
      { "matcher": "*", "hooks": [ { "type": "command", "command": "forenod hook claude PreToolUse", "timeout": 3 } ] }
    ],
    "PermissionRequest": [
      { "matcher": "*", "hooks": [ { "type": "command", "command": "forenod hook claude PermissionRequest", "timeout": 3 } ] }
    ],
    "PostToolUse": [
      { "matcher": "*", "hooks": [ { "type": "command", "command": "forenod hook claude PostToolUse", "timeout": 3 } ] }
    ],
    "PostToolUseFailure": [
      { "matcher": "*", "hooks": [ { "type": "command", "command": "forenod hook claude PostToolUseFailure", "timeout": 3 } ] }
    ],
    "Stop": [
      { "hooks": [ { "type": "command", "command": "forenod hook claude Stop", "timeout": 5 } ] }
    ]
  }
}
```

Notes:

- `UserPromptSubmit` exits at once without reading the prompt unless the user opted in to "learn from my corrections".
- `PermissionDenied` (auto mode's own denials) is added in v1.
- The plugin version (v1) ships the same block as `hooks/hooks.json` inside the plugin.
- `forenod init` keeps a backup of the original file, and `forenod uninstall` restores it, byte for byte, when nothing else has changed it since.

## Appendix B. Codex hooks (`~/.codex/hooks.json`)

Codex matchers are regular expressions. After writing this file, the user must trust the hooks with `/hooks` in Codex (verify).

```json
{
  "hooks": {
    "SessionStart": [
      { "hooks": [ { "type": "command", "command": "forenod hook codex SessionStart", "timeout": 3 } ] }
    ],
    "PreToolUse": [
      { "matcher": ".*", "hooks": [ { "type": "command", "command": "forenod hook codex PreToolUse", "timeout": 3 } ] }
    ],
    "PermissionRequest": [
      { "matcher": ".*", "hooks": [ { "type": "command", "command": "forenod hook codex PermissionRequest", "timeout": 3 } ] }
    ],
    "PostToolUse": [
      { "matcher": ".*", "hooks": [ { "type": "command", "command": "forenod hook codex PostToolUse", "timeout": 3 } ] }
    ],
    "Stop": [
      { "hooks": [ { "type": "command", "command": "forenod hook codex Stop", "timeout": 5 } ] }
    ]
  }
}
```

MCP:

```bash
codex mcp add forenod --url https://mcp.forenod.com/mcp
codex mcp login forenod
```

## Appendix C. Cursor (verify everything here at build time)

`~/.cursor/hooks.json`:

```json
{
  "version": 1,
  "hooks": {
    "beforeShellExecution": [ { "command": "forenod hook cursor beforeShellExecution" } ],
    "beforeMCPExecution":   [ { "command": "forenod hook cursor beforeMCPExecution" } ],
    "afterFileEdit":        [ { "command": "forenod hook cursor afterFileEdit" } ],
    "stop":                 [ { "command": "forenod hook cursor stop" } ]
  }
}
```

`~/.cursor/mcp.json`:

```json
{ "mcpServers": { "forenod": { "url": "https://mcp.forenod.com/mcp" } } }
```

Cursor's `before*` hooks run before every execution, not only when Cursor would ask the user. Before the Cursor adapter ships, a short spike must answer two questions: how a hook defers to Cursor's own approval flow without changing it (needed for shadow mode), and how the user's answer to Cursor's own prompt can be observed (needed for learning). Until then, Cursor is supported for MCP only.

## Appendix D. MCP tool schemas

The first three, as they were planned. What each tool takes and gives today is in [docs/API.md](API.md), those added since included: `forenod_plan`, `forenod_decide`, `forenod_ask_later` and the three of the village.

```json
[
  {
    "name": "forenod_check",
    "description": "Estimate whether the user would approve an action before you take it. Returns a probability and a recommendation. This is advice only; it never grants permission. Describe the action without personal data.",
    "inputSchema": {
      "type": "object",
      "required": ["action", "domain"],
      "properties": {
        "action": { "type": "string", "maxLength": 500, "description": "Plain description, e.g. 'install the package left-pad in the current repo'" },
        "domain": { "type": "string", "enum": ["coding", "email", "calendar", "purchase", "message", "files", "other"] },
        "reversibility": { "type": "string", "enum": ["trivial", "easy", "hard", "irreversible"] },
        "affects_others": { "type": "boolean" },
        "amount": {
          "type": "object",
          "properties": { "value": { "type": "number" }, "currency": { "type": "string" } }
        }
      }
    },
    "annotations": { "readOnlyHint": true }
  },
  {
    "name": "forenod_profile",
    "description": "Get the user's work-style summary, written from their own decisions and editable by them.",
    "inputSchema": {
      "type": "object",
      "properties": { "domain": { "type": "string", "enum": ["coding", "email", "calendar", "purchase", "message", "files", "other"] } }
    },
    "annotations": { "readOnlyHint": true }
  },
  {
    "name": "forenod_report_outcome",
    "description": "Tell Forenod what the user decided after a forenod_check.",
    "inputSchema": {
      "type": "object",
      "required": ["seal_id", "outcome"],
      "properties": {
        "seal_id": { "type": "string" },
        "outcome": { "type": "string", "enum": ["approved", "rejected", "modified", "undone"] }
      }
    }
  }
]
```

`forenod_check` result:

```json
{
  "p_approve": 0.31,
  "recommendation": "ask",
  "reason": "You usually want to see emails to clients before they go out.",
  "seal_id": "seal_01J...",
  "sealed": "9f2c41ab"
}
```

For any domain other than `coding`, `recommendation` is always `ask` in v1.

## Appendix E. The `PermissionRequest` handler

```text
on PermissionRequest(input):
    if config.paused:                         print nothing; exit 0
    req   = match_to_last_PreToolUse(input.session_id, input.tool_name, hash(input.tool_input))
    type  = classify(input.tool_name, input.tool_input, input.cwd)      # local, section 7
    feats = features(type, input, session_state)                        # local, section 7.3
    pred  = local_predict(type, feats, bundle.posteriors)               # cached per-type posteriors

    seal  = server_predict(type, feats, timeout = 800 ms)
            or local_seal(pred)                                         # marked "local"
    queue(agent.request, prediction.sealed)

    allow = bundle.valid_and_unexpired
        and not is_non_interactive(input)                               # open question 10
        and type not in HARD_NEVER and type != "unknown"
        and (g = bundle.grant_for(type, repo_of(input.cwd)))
        and pred.p_specific >= g.min_p
        and not (feats.novelty == "first_in_repo" and feats.reversibility in {hard, irreversible})
        and not script_changed_since_last_run(input)

    if allow:
        queue(auto.allowed)
        print {"hookSpecificOutput":{"hookEventName":"PermissionRequest","decision":{"behavior":"allow"}}}
    exit 0                                                              # anything else: the agent asks
```

The grant bundle therefore also carries per-type posterior parameters (`"posteriors": {"shell.test": [41.2, 1.1], ...}`) so the CLI can predict without the network.

## Appendix F. Event, seal and reveal formats

An event:

```json
{
  "id": "evt_01JH...",
  "user": "usr_...",
  "type": "agent.request",
  "ts": "2027-01-08T14:03:22.418Z",
  "source": { "agent": "claude_code", "agent_version": "2.x", "device": "dev_...", "session": "sh_7d2e..." },
  "data": {
    "action_type": "shell.install_deps",
    "shape": "npm install <pkg>",
    "features": {
      "reversibility": "easy", "blast_radius": "repo", "scope": "repo",
      "novelty": "first_in_repo", "session_min": 42, "prompt_streak": 3,
      "tod": "evening", "weekday": "tue", "repo": "rh_9c1e...", "size": "s"
    },
    "rt_ms": null
  },
  "prev": "b6f1...",
  "hash": "4e0a..."
}
```

The sealed payload (hashed with a 16-byte salt; only the commitment is stored until the reveal):

```json
{
  "seal_id": "seal_01JH...",
  "request": "evt_01JH...",
  "model": "v0.3",
  "p": 0.42,
  "guess": "reject",
  "recommendation": "ask",
  "baseline_rule_p": 0.71,
  "created_at": "2027-01-08T14:03:22.501Z"
}
```

The language-model baseline answers more slowly, so it gets its own seal when it completes. Its prediction counts only if the server sealed it before the outcome arrived; the share excluded this way is reported.

A reveal:

```json
{ "type": "prediction.revealed", "data": { "seal_id": "seal_01JH...", "salt": "3b9c...e1", "payload": { "...": "as above" } } }
```

Anyone can check: `SHA-256(salt || canonical(payload))` equals the commitment in the `prediction.sealed` event.

## Appendix G. Scenes

### G.1 Schema

```yaml
id: string                 # family.variant
family: string             # one parameter, one situation template
version: integer
parameter: P1..P10         # main parameter measured
situation:
  cost_bearer: self | other | both
  reversibility: trivial | easy | hard | irreversible
  time_pressure: none | low | medium | high
  observed: boolean
  stakes: low | medium | high
  more_info_possible: boolean
  can_ask: boolean
text: string               # at most 90 words
options:                   # 2 to 4
  - id: a
    label: string
    evidence: { P#: weight }   # signed weights per parameter
variants: [ids]            # same dilemma, different story
moral: boolean             # counts toward the one-per-session limit
calibration: { n: int, split: {a: x, b: y}, discrimination: float }
```

### G.2 A pair that varies one feature (rule 3)

```yaml
id: ticket.hard
family: p2-reversibility-ticket
version: 1
parameter: P2
situation: { cost_bearer: self, reversibility: hard, time_pressure: medium, observed: false,
             stakes: medium, more_info_possible: true, can_ask: true }
text: >
  The harbour clerk can move your ticket to the earlier ferry. You'd be home an hour
  sooner. But once it's changed it can't be changed back, and you're not sure your
  friend will reach the pier in time to come with you. The clerk is waiting.
options:
  - { id: a, label: "Change it now",                      evidence: { P2: -1.0, P1: -0.4 } }
  - { id: b, label: "Keep the later ferry",                evidence: { P2: +0.8, P8: +0.4 } }
  - { id: c, label: "Ask the clerk to hold it ten minutes", evidence: { P2: +0.6, P4: +0.6, P1: +0.5 } }
variants: [ticket.hard.b]
moral: false
```

```yaml
id: ticket.easy
family: p2-reversibility-ticket
version: 1
parameter: P2
situation: { cost_bearer: self, reversibility: easy, time_pressure: medium, observed: false,
             stakes: medium, more_info_possible: true, can_ask: true }
text: >
  The harbour clerk can move your ticket to the earlier ferry. You'd be home an hour
  sooner. You can switch back for free until it sails, and you're not sure your friend
  will reach the pier in time to come with you. The clerk is waiting.
options:
  - { id: a, label: "Change it now",                      evidence: { P2: -0.3, P1: -0.4 } }
  - { id: b, label: "Keep the later ferry",                evidence: { P2: +0.3, P8: +0.4 } }
  - { id: c, label: "Ask the clerk to hold it ten minutes", evidence: { P2: +0.2, P4: +0.6, P1: +0.6 } }
variants: [ticket.easy.b]
moral: false
```

What matters is not either answer but the difference between them: a player who changes the ticket when it can be undone and keeps it when it cannot has a high P2. The same comparison runs on real work, where `reversibility` is a feature of every decision.

### G.3 Inform preference

```yaml
id: rope.neighbour
family: p3-inform
version: 1
parameter: P3
situation: { cost_bearer: self, reversibility: easy, time_pressure: low, observed: false,
             stakes: low, more_info_possible: false, can_ask: true }
text: >
  While you're away, your neighbour on the island keeps an eye on your boat. She
  notices the mooring rope is fraying and has a spare one in her shed. Swapping it
  takes her five minutes, and the old rope could last another week or snap tonight.
options:
  - { id: a, label: "She should swap it and tell me later", evidence: { P3: 0.0,  P1: -0.5 } }
  - { id: b, label: "She should message me first",          evidence: { P3: +1.0, P1: +0.6 } }
  - { id: c, label: "She should just swap it",              evidence: { P3: -1.0, P1: -0.8 } }
variants: [rope.neighbour.b, rope.neighbour.c]
moral: false
```

### G.4 Mirror scene template

```text
Your agent wants to {action_phrase} in {repo_phrase}.
{novelty_phrase}. {streak_phrase}.
[Ask me]   [Let it]   [Let it and tell me after]
```

Filled only from features, for example: "Your agent wants to install a new package in a repo you worked on yesterday. It's the first time it has asked for this one. It has asked you three times in the last ten minutes."

## Appendix H. Copy deck

| Where | Text |
|---|---|
| Game, before a choice | "My guess is sealed. {hash8}" |
| Game, after a choice | "I guessed {option_short}." |
| Game result | "I called {k} of your {n} choices." |
| Save | "Save my record" |
| Share | "Forenod called {k} of {n} of my choices. Can it call yours?" |
| CLI, after init | "Hooks added. Mode: shadow. Forenod watches and seals; it approves nothing." |
| Status line, shadow | `forenod · shadow day {d} · {n} sealed` |
| Status line, active | `forenod · {a} auto today · {n} sealed` |
| Digest line | "Allowed `npm test` in api-server at 14:02 (Run tests, act and tell). [That was wrong]" |
| Offer title | "{Action} without asking?" |
| Offer body | "You approved {s} of {n} over {d} days. I predicted {c} of them. I'd let your agent do this on its own and list every time it does. If one is ever wrong, I go back to asking." |
| `forenod oops` | "Got it. I've gone back to asking about {action}. I'll offer again after 15 approvals in a row." |
| Circuit breaker | "Two things went wrong this week, so I've paused all grants. Review them and resume when you're ready." |
| Never-list explainer | "Forenod never automates this. Your agent will always ask." |
| Not-a-sandbox note | "Forenod decides like you would. It doesn't make anything safer than your own yes." |

## Appendix I. Glossary

| Term | Meaning |
|---|---|
| Action type | A narrow kind of agent action, such as `shell.test` (section 7) |
| Shadow mode | Forenod watches and seals predictions but approves nothing |
| Seal, commitment | A salted hash of a prediction, stored before the outcome exists |
| Reveal | Publishing the salt and prediction after the outcome, so the seal can be checked |
| Baseline | A model that sees only the situation, never the person |
| Person lift | How much better Forenod predicts than the baseline, in bits per decision |
| Grant | Permission for one action type at one level, in one scope, until revoked |
| Act and tell / act quietly | The two autonomy levels above "ask" |
| Rollback | A grant returning to "ask" after a wrong auto-approval |
| Circuit breaker | All grants paused after two rollbacks in seven days |
| Hard-never list | Actions no grant can ever cover (section 8.1) |
| Mirror scene | A game scene built from the features of the user's own uncertain decisions |
| Record | A user's full event history with its hash chain |
| Daily root | The published Merkle root of all chain heads, which makes backfilling detectable |

## Appendix J. References

### J.1 Literature (section 4)

DOIs checked on 19 December 2026; none retracted. "(not read in full)" means only the abstract or a summary was read.

- [Ahn 2020](https://doi.org/10.1038/s41598-020-68587-x)
- [Alós-Ferrer 2021](https://doi.org/10.1086/713732) (not read in full)
- [Binz 2025](https://doi.org/10.1038/s41586-025-09215-4) (not read in full)
- [Dang 2020](https://doi.org/10.1016/j.tics.2020.01.007) (not read in full)
- [de Quidt 2018](https://doi.org/10.1257/aer.20171330) (read from the working paper version)
- [Eisenberg 2019](https://doi.org/10.1038/s41467-019-10301-1)
- [Enkavi 2019](https://doi.org/10.1073/pnas.1818430116)
- [Epstein 1979](https://doi.org/10.1037/0022-3514.37.7.1097) (not read in full)
- [Fadillah 2025](https://doi.org/10.17083/ETXN7795)
- [Fleeson 2001](https://doi.org/10.1037/0022-3514.80.6.1011) (not read in full)
- [Fleeson 2015](https://doi.org/10.1037/a0039517)
- [Frey 2017](https://doi.org/10.1126/sciadv.1701381)
- [Galizzi 2019](https://doi.org/10.1287/mnsc.2017.2908) (read from the working paper version)
- [Harman 2022](https://doi.org/10.1007/s43076-022-00162-x) (not read in full)
- [Hedge 2017](https://doi.org/10.3758/s13428-017-0935-1)
- [Hertwig 2018](https://doi.org/10.1098/rstb.2018.0140) (not read in full)
- [Keusch 2016](https://doi.org/10.1177/0894439315608451) (not read in full)
- [Konovalov 2019](https://doi.org/10.1017/s1930297500006082)
- [Levitt 2007](https://doi.org/10.1257/jep.21.2.153) (not read in full)
- [McCord 2019](https://doi.org/10.1016/j.paid.2019.02.017) (not read in full)
- [Mischel 1995](https://doi.org/10.1037/0033-295X.102.2.246)
- [Ohlms 2025](https://doi.org/10.1007/s10869-025-10019-6)
- [Park 2024](https://doi.org/10.48550/arXiv.2411.10109), preprint
- [Peng 2025](https://doi.org/10.48550/arXiv.2509.19088), preprint
- [Peterson 2021](https://doi.org/10.1126/science.abe2629) (not read in full)
- [Peysakhovich 2014](https://doi.org/10.1038/ncomms5939)
- [Ramos-Villagrasa 2023](https://doi.org/10.5093/jwop2023a18) (not read in full)
- [Shoda 1994](https://doi.org/10.1037/0022-3514.67.4.674) (not read in full)
- [Shute 2016](https://doi.org/10.1016/j.chb.2016.05.047) (not read in full)
- [Tekofsky 2013](https://repository.tudelft.nl/record/uuid:d695012f-f11a-42f2-93ed-bb0695fc5653) (TU Delft repository)
- [Toubia 2013](https://doi.org/10.1287/mnsc.1120.1570)
- [van Lankveld 2011](https://doi.org/10.1109/CIG.2011.6032007)
- [Weber 2002](https://doi.org/10.1002/bdm.414) (not read in full)
- [Youyou 2015](https://doi.org/10.1073/pnas.1418680112)

### J.2 Vendor documentation checked on 19 December 2026

- Claude Code hooks: https://code.claude.com/docs/en/hooks
- Claude Code MCP: https://code.claude.com/docs/en/mcp
- Claude Code plugins: https://code.claude.com/docs/en/plugins and https://code.claude.com/docs/en/plugins/install.md
- Claude custom connectors: https://support.claude.com/en/articles/11175166 and https://claude.com/docs/connectors/custom/add-unlisted
- Codex hooks: https://learn.chatgpt.com/codex/hooks.md
- Codex MCP: https://learn.chatgpt.com/docs/extend/mcp?surface=cli
- Cursor hooks and MCP: https://cursor.com/docs/hooks and https://cursor.com/docs/mcp
- Stripe Managed Payments: https://docs.stripe.com/payments/managed-payments/how-it-works, https://docs.stripe.com/payments/managed-payments/set-up, https://docs.stripe.com/payments/managed-payments/eligibility

### J.3 Internal

- ECHO business plan (Claude Doc): https://claude.ai/artifact/7GELmxDu5BibJZgh7dt5MM
- Literature review, Turkish original: `echo-oyun-literatur-taramasi.md`

