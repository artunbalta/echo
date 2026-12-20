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

## 4. Say what they decided

```
curl https://forenod.com/v1/outcome \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"seal_id":"seal_...","outcome":"rejected"}'
```

`outcome` is `approved`, `modified`, `rejected` or `undone`. After `/v1/decide` send `"chose": "The sponsors"` in its place, the way on they took in the words you gave for it. When one answer covered several steps, send `seal_ids` with all of them. Report only an answer given after the check: the first request is not an answer. What an app reports is kept apart from what Forenod saw itself, and never earns an agent the right to act.

## Limits and errors

For each person: 240 requests a minute, 400 checked actions an hour and 60 decisions an hour. Errors are `{"error": "...", "error_description": "..."}`: `401` connect again, `403` a scope is missing, `400` the request could not be read, `429` too many, with `retry-after` in seconds.
