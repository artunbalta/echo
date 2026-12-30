# Data protection impact assessment

**Draft of 19 December 2026, for a lawyer to review; the desk (section 11) added on 29 December. It has to be finished before the first outside user.** It describes what the program does today. Open points are marked **[open]**.

## 1. Why this is needed

Forenod builds a profile of how a person decides, talks and treats others, from a game and from their answers at work, and uses it to answer some of their own agents' questions for them. That is systematic profiling, which calls for an assessment even though the effects are small.

## 2. What happens

| Step | What is used | Where |
|---|---|---|
| A person plays a short game | The choice in each scene, the time it took. A line in their own words if they choose to write one, at most 400 characters | Server |
| The choices are put together | Weights on reasons (helping, being on time, a way back …) and how these change with the situation. They are worked out afresh each time; the choices are what is stored | Server |
| Their agent asks which way they would go | The decision in the agent's words: title, situation, two to four ways on and the reasons for each, with secrets and addresses taken out. Their own answer in the evening | Server |
| They connect a computer | Its name, its operating system, and the version and permission mode of the coding tools on it, so that a person can tell their computers apart and see what is connected | Server |
| Their coding agent asks for permission | The command is read on their computer and turned into a kind of action, a shape with names and words removed, and a situation: can it be undone, how far it reaches, new or routine, time of day, size | Computer; only the result goes to the server |
| Forenod guesses | Their earlier yes and no for that kind, and the game | Server, or the computer when offline |
| The person answers | Yes or no, and how long it took | Server |
| After at least 30 such answers, over at least 7 days, with nearly no mistakes | An offer to answer this kind of question for them. They accept it on the site, after a recent sign-in, or they don't | Server |
| Other apps they connect ask what they would say | A short description written by that app. Only its kind is kept, unless the person chose to keep the words | Server |

**People:** adults who use AI agents, and members of teams that pay for them. **Not collected from a coding agent or in the game** (the desk is another matter, section 11)**:** code, files, conversations with agents, secrets, location, card numbers, special categories of data. The game stays away from health, belief, politics, sexuality and identity, and no direction is named after any of them. A person or an agent could still write about such things in their own words; the tools tell agents not to, and each entry can be deleted **[open: whether to look for them]**.

**How long:** as long as the account exists. Single lines and decisions can be deleted on `/me` at any time, and then count no more. A deleted account is gone from the service at once and from backups within 35 days. Guests who never sign in: 30 days. Letters: 90 days. Page counts: 13 months. The public log keeps one number a day for everybody together.

## 3. Who is responsible

Controller: the founder, a sole trader under the name Forenod. Name and address stand on the two legal pages, from `LEGAL_NAME` and `LEGAL_ADDRESS`; until both are set the pages call themselves a draft and nothing is sold. For the product used inside somebody else's product, a data processing agreement is needed **[open]**.

| Processor | For | Sees | Where |
|---|---|---|---|
| Hosting and database **[open: choose]** | Running the service | Everything above | UK or EU |
| Resend | Letters. Those of the morning wait there up to two weeks, for whoever asked for them | Address and letter: names, days and hours of what is ahead | US |
| Stripe | Selling and taking payment; under Managed Payments Stripe is the seller | Name, address, card | US, EU |
| GitHub | Signing in, if chosen | Account name and address | US |
| PostHog | Counting pages and presses, without content. Can be switched off by the person | Counts | EU |
| Anthropic | Only for people who switch on "Compare me with Claude" | Kind of action and situation, no name or words | US |

The same list is on the privacy page and shows which of them are in use. US companies need the UK–US data bridge or the standard terms: check each one before switching it on **[open]**.

## 4. Why we may

- **Contract:** the record, the guesses, the weekly letter, the plans.
- **Consent, taken back as easily as given:** letting another app ask, reminders, sending more than shapes, comparing with a language model, joining a study.
- **Legitimate interests:** sign-in security, limits against abuse, counting use. The person can switch the counting off.

## 5. Is it necessary, and is it too much?

The purpose is fewer interruptions without losing control. Less would not do it: without a person's own answers there is nothing to learn from. The game asks in scenes and not about the person's life. What we did to keep it small:

- Commands are read on the person's computer. Names, words, paths and secrets are removed before anything is sent. The privacy page lets anyone type a command and see what would leave.
- Every guess is visible to the person, with what it was based on. `/me` shows every direction they are known in and the choices behind it. Each line of the summary can be changed or removed.
- An agent gets the summary and an answer to its own question. It never gets the person's answers in the game, and the reason it is told names none of them.
- Export, pause, take back and delete are one press each.
- On a team, members' records stay theirs. An administrator sees which kinds of action each member handed over, and totals for the team once three members have been active in the last month. A member's single answers only if that member switches it on, and it can be switched off again.

## 6. Decisions made by a machine

Forenod's automatic yes acts on the person's own tools, for a kind of action they handed over themselves, and can be taken back at any time. It has no legal effect on them and nothing comparable to one. It is never used to judge a person, set a price or rank anyone, and it is not given to employers or sold. So we consider that the rules on solely automated decisions do not apply **[open: lawyer to confirm, also for teams]**.

## 7. What could go wrong

| Risk | How likely, how bad | What stands against it | What is left |
|---|---|---|---|
| A leak shows how somebody decides and works | Low, medium | No code, words or secrets are held; rows are locked to their owner inside the database; encrypted connections; short-lived tokens that turn over; the incident plan | Low |
| A secret slips through in a shape | Low, high | Fixed shapes, not free text; redaction tested on hostile examples; whole commands are off unless the person asks for them | Low |
| An employer reads an individual through a team plan | Medium, medium | Single answers only if the member switches it on; totals only from three active members; leaving the team takes the record along. What was handed over is shown with the member's name, because a team has to know it | Medium in very small teams |
| Forenod says yes to something harmful | Low, high | A list that is never handed over; narrow kinds; new things always ask; two mistakes in a week stop everything; one switch stops it for everybody | Medium. It says plainly that it is not a sandbox |
| The summary describes somebody wrongly, and agents act on it | Medium, low | Every line can be changed; it is given to agents as background, never as permission | Low |
| An agent decides something the person would not have | High at first, low | Only what can be undone, costs nothing and reaches nobody at once; where the guess is close the agent asks, or chooses by itself if it is small and says so; at most seven for them before the person looks; shown to them the same evening | Low |
| An agent puts its questions so that the answers earn it a permission | Low, high | What agents ask never counts towards handing over a kind of action. This is a test as well as a rule | Low |
| The portrait is read by somebody else, an employer for instance, as a judgement of character | Low, medium | Nobody else can open it, teams included. There are no types and no scores. The shared card shows only how many choices were called right | Low |
| A trait that stands in for something protected is inferred | Low, high | The scenes ask about everyday choices; the reasons are a list that can be read **[open: review the list with somebody who knows discrimination law]** | Low to medium |
| People stop thinking before they say yes | Medium, medium | Offers are few and never pre-ticked; the person is asked again about what was done without asking | Medium. To be watched in the pilot |
| Children use it | Low, medium | 18 and over, said where people sign in | Low |

## 8. Rights

See and take everything: one file, which can be checked without us. Correct, object, erase: on the settings page, without writing to anyone. Complaints: the support address, then the Information Commissioner's Office.

## 9. Who was asked

**[open]** Before the beta: five to ten future users about the summary and the offers, and a data protection lawyer.

## 10. Before the first outside user

- [ ] ICO fee, controller's name and address on the privacy page (`LEGAL_NAME`, `LEGAL_ADDRESS`)
- [ ] Hosting chosen, processor agreements signed, transfers checked
- [ ] People asked, risks above reviewed
- [ ] Türkiye: check the duties under KVKK before inviting people there
- [ ] Signed off by: ____________ Date: ____________ Next review: after the pilot

## 11. The desk

A desk is a different thing from the rest: somebody tells it their life in their own words. That is a great deal more, and much of it is what the law guards most.

**What is used.** What they told, in writing (a recording is turned into words and dropped); what was understood from it: people, places, plans, days, how they have been; calendar entries they ticked; summaries of meetings they ticked; a few numbers about sleep and place, which stay in the browser. From these, guesses about what is open in their life and how the months ahead might go.

**Special categories.** Health, belief, politics, love life and origin will come up, because people are telling their life. Nothing is read before they have said a yes of its own to exactly that: a box that is not ticked for them at sign-up, or a card over the desk for accounts older than the box. The day it was said is kept with the account. The server refuses to read or to listen without it, whatever the page does. It is taken back in Settings with one press; from then on nothing is read, and deleting what is there is one press below.

**Other people.** A life has others in it, who were not asked. What is said of them stays on that one desk, is not looked up, not told to them and not joined to another desk. The basis is legitimate interest. **[open: a lawyer has to say whether that carries what is told of somebody else's health or belief, and what follows for telling them (Article 14)]**

**While it is closed.** Two things leave the desk, each only after its own press and each ended where it was begun. A letter in the morning holds the names and hours of that day, and a day can say a lot: "dentist", "court". It is written up to two weeks ahead and taken back when the days change, when letters are ended and when the account is closed. The calendar address is long, signed and good for one person; whoever has it can read names, days and hours, so the page says to give it to nobody, and turning it off kills it.

**Bases.** Contract for the desk itself and what is paid; explicit consent for the special categories; consent for a listener outside the browser, for sleep, place, calendar and meetings; legitimate interest for other people and for keeping the service safe.

**Who sees it.** Anthropic reads what is told; Groq writes down speech, if they agreed; Supabase keeps the desk; Vercel runs the server; Resend sends the letters; Stripe sells the plan as merchant of record, for itself and not for us. All of them have standard terms with the UK Addendum; Vercel's cover only its Pro and Enterprise plans. **[open: agreements to be accepted in the controller's name; an EU and a Türkiye representative]**

| Risk | How likely, how bad | What stands against it | What is left |
|---|---|---|---|
| Somebody gets into a desk | Low, high | Password kept as a hash, sessions that end when it is changed, limits on tries, no desk reachable from another account | Medium: whoever runs the server could open it, and the privacy page says so |
| It writes something wrong about somebody as if it were so | Medium, medium | Whatever is not sure is asked with one press; anything can be corrected or deleted where it stands; the whole map is held against what was told | Low to medium |
| Somebody takes a guess about their future for a fact, or it harms them when they are not well | Medium, high | Shown as shares and worlds and never as what will happen; the hard ones stand behind a press of their own, with how people come out of them, and death and self-harm are not among them; no advice on health, money or law | Medium **[open: a clinician before volunteers]** |
| What was told of a friend reaches that friend | Low, high | One desk, one person; a company sees only what was told to it by a press of its own | Low |
| The yes is not a free one, because without it there is no desk | Medium, medium | Said in so many words, not ticked for them, taken back as easily, the example desk is open without it | Low to medium **[open: lawyer to confirm]** |

