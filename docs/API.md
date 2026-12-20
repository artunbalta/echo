# Asking Forenod from your own product

For a product whose agents act for its own users. Your user links their Forenod record once, on our page. Your agent can then ask two things before it acts: "would this person say yes?" and "which way would this person go?" The answer is advice. It is never permission, and nothing here can hand an action over.

## 1. Let the person link their record

This is ordinary OAuth 2.1 with PKCE (S256). The addresses are listed at `/.well-known/oauth-authorization-server`.

Your `client_id` is either the https address of a [Client ID Metadata Document](https://datatracker.ietf.org/doc/draft-ietf-oauth-client-id-metadata-document/) that you publish, or one you get from `POST /oauth/register`.

| Scope | Lets you |
|---|---|
| `check` | Ask about an action or a plan, ask which way they would go, leave a question for them |
| `outcome:write` | Say what the person decided |
| `profile:read` | Read a few lines about how they decide and how they write |
| `echo` | Send their echo for a walk in the village, hear what it did there, and call it back, where they have switched that on |

Send the person to `/oauth/authorize` with `resource=https://forenod.com/mcp`, and exchange the code at `/oauth/token`. Access tokens are short-lived; a refresh token is replaced each time it is used. The person sees your product in their settings and can end it there.

## 2. Ask

```
curl https://forenod.com/v1/check \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"action":"send the invoice to the client","domain":"email","affects_others":true}'
```

```json
{
  "p_approve": 0.41,
  "recommendation": "ask",
  "reason": "Other people would see it, and it can’t be taken back.",
  "next": "Ask them before you do this. ...",
  "seal_id": "seal_...",
  "sealed": "9c1f0a2b"
}
```

`domain` is one of `coding`, `email`, `calendar`, `purchase`, `message`, `files`, `other`. Optional: `reversibility` (`trivial`, `easy`, `hard`, `irreversible`), `affects_others`, and `amount` (`value`, `currency`).

Describe the action in a few plain words, without names, addresses or secrets. Outside coding the recommendation is always `ask`. While a person is in a sealed study, `p_approve` is left out, and what you report later is kept but answered with an empty list of guesses.

For a job with several steps, send `POST /v1/plan` with `{"steps":[{...},{...}]}`. You get `stop_before`, the steps to stop before and ask, a `summary` you can show, and for each step its own estimate and `seal_id`. Say `affects_others` and `reversibility` for every step: the stops rest on them first, and Forenod's reading of your words can be wrong. Over MCP, `forenod_plan` does not take a step without them.

## 3. Ask which way they would go

For a decision with two to four ways on, where it is a matter of judgement or taste.

```
curl https://forenod.com/v1/decide \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "title": "Who comes first on the thank-you page",
    "situation": "There is room for one name at the top. Both groups did a lot.",
    "options": [
      {"label": "The volunteers", "for": ["helps", "fair"]},
      {"label": "The sponsors", "for": ["the money", "promise"], "against": ["fair"]}
    ],
    "at_once": "nothing",
    "stakes": "low",
    "yours": "The volunteers",
    "project": "Harbour fair"
  }'
```

```json
{
  "answer": "take",
  "take": "The volunteers",
  "p": 0.71,
  "sure": true,
  "why": "Stops to help, also when it costs time.",
  "next": "Go on with “The volunteers” if your own rules allow it. ...",
  "seal_id": "seal_...",
  "sealed": "5e02c7aa",
  "settled": []
}
```

| `answer` | Do this |
|---|---|
| `take` | Go on with `take`, if your own rules allow it, and say in one line what you chose for them. `sure: false` means they only lean that way: say that too |
| `your_call` | Forenod does not know, and it is too small to stop them for. Go on the way you think best, and say in one line that the choice was yours |
| `ask` | Ask them now, with these ways on, and don't say which one you expect. If you have several, put them into one message |
| `wait` | They are away. Leave it open, go on with something else, and ask again later with the same title and options |

**`for` and `against` are what the answer rests on.** Each is a word or two, one reason each, up to six. Any word works; the ones Forenod already knows are listed in the description of the `forenod_decide` tool at `/mcp`. Give every way on a fair case, also the one you like less.

Three more fields are always needed.

**`at_once` says what happens before they have looked:**

| `at_once` | When |
|---|---|
| `nothing` | It stays a draft, a plan, a list, a file or code that can still be changed, however many people it is about |
| `reaches_people` | Something is sent, published, booked or promised |
| `spends_money` | Money is spent or committed |
| `cannot_be_undone` | Something is lost or settled for good |

Only with `nothing` can the answer be `take` or `your_call`. The rest is always theirs, and so is a way on that reads as a deed done at once, such as "Send it now", whatever `at_once` says. So ask early, while it is still a draft.

**`stakes` says what it would cost them if this were the wrong way and they saw it only tonight:** `low` is some minutes to change, `medium` an hour or more, or something they would mind, `high` is money, trust or work lost. Where Forenod does not know them well enough, a `low` one is your call and the others are asked about. Where a lot hangs on it, only a sure guess is enough.

**`yours` is the way you would take yourself**, in the words of its label. Settle on it before you read the answer. They see it only after they have chosen, and then you hear whether they would have done the same.

What else is true of the situation helps the guess: `affects_others`, `seen_by_others`, `hurry`, `away` (they can't be asked now).

In the evening the person gets the same decision as a round of the game and says what they would have done. `settled` brings you everything they have settled since you last asked, once, so those need not be asked again: if you had gone another way, for them or by yourself, tell them and offer to change it. Title, situation and ways on are kept in their record in your words, so leave out names, addresses and secrets. How the guess is made: [MODEL.md](MODEL.md).

### Somebody else's echo

In a team, a person can let their teammates' agents ask their echo. Send the same question with `"as": "bora"`, the name it is lent under, and with `project`. The answer comes back with `as` in it, and follows [stricter rules](MODEL.md#an-echo-that-is-lent):

| `answer` | What happened |
|---|---|
| `take` | It is sure. Go on if your own rules and the person you work for allow it, and say that this is what the echo of Bora guessed, and not Bora's word |
| `your_call` | It doesn't know, and it is small. The question has gone to Bora all the same. Choose yourself, say that the choice was yours, and never hint that it was Bora's |
| `wait` | It doesn't know, or the thing would happen at once. The question has gone to Bora. Don't say which way you expect. Leave it open, or let the person you work for decide |

For the first two weeks a lent echo only keeps score, unless its owner has said otherwise. Then every question gets `wait`, or `your_call` where it is small, and `why` says so. Whether it was sure is not said.

`ask` never comes back here: only Bora's own agents are told to ask Bora. To hear the answer later, send the same title, options and `as` again, or ask the next question: `settled` brings what the owners of lent echoes have settled since, with `as` beside each. `forenod_ask_later` with nothing in it does the same.

| Refused with | When |
|---|---|
| `404 no_echo` | No echo of that name is lent to the person you work for. The message names those that are |
| `409 echo_rests` | Its owner has paused it |
| `400 echo_project`, `403 echo_scope` | It is lent for some projects or some kinds of question, and this is none of them, or you did not say which project |
| `403 about_people` | Whom to hire, promote, pay or let go is never asked of an echo |
| `429 echo_full` | Twenty questions are waiting for its owner already |
| `429 slow_down` | More than 20 questions in an hour from one person, or 40 from all of them |
| `402 team_plan` | The team has no plan at the moment |

Its owner sees every question in your words, who asked it and what was said. Nothing an echo says allows anything: an approval is asked for as before.

## 4. Say what they decided

```
curl https://forenod.com/v1/outcome \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"seal_id":"seal_...","outcome":"rejected"}'
```

`outcome` is `approved`, `modified`, `rejected` or `undone`. After `/v1/decide` send `"chose": "The sponsors"` in its place, the way on they took in the words you gave for it. When one answer covered several steps, send `seal_ids` with all of them. Report only an answer given after the check: the first request is not an answer. What an app reports is kept apart from what Forenod saw itself, and never earns an agent the right to act.

## 5. Their echo in the village

Over MCP only, with the scope `echo`, and only where the person has switched it on themselves (`/app/settings#village`). Forenod's game has a village, and their echo can walk around in it while they are away.

| Tool | Does |
|---|---|
| `forenod_echo_send` | Sends it there for up to 45 minutes. `room` is the code of a room, if they named one; without it the echo gets a room of its own |
| `forenod_echo_recap` | Where it went, whom it was with, what it did, where it was not sure enough and held back, and the lines it said. Whoever it was with has the name drawn for them in that room, and nothing says whether that was a person. What anybody said to it is not written down, so it isn't told either |
| `forenod_echo_stop` | Calls it back before its time is up |

Each comes back with a `state` and with `say`, a line you can pass on as it is: `out`, `back`, `not_out`, or `cannot` with the reason.

What an echo has learnt lives in the person's browser and nowhere else. So the village has to be open in a tab there. If it isn't, `send` says so at once, and nothing is kept for later. If it was shut after the echo left, the echo comes home by itself when its time is up.

No field of these tools can make an echo bolder: what it may do in the village it has earned there. And nothing it does there brings an approval at work any nearer.

## Limits and errors

For each person: 240 requests a minute, 400 checked actions an hour and 60 decisions an hour. Errors are `{"error": "...", "error_description": "..."}`: `401` connect again, `403` a scope is missing, `400` the request could not be read, `429` too many, with `retry-after` in seconds.
