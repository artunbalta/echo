# When something goes wrong

Written before the beta, so that nobody has to think this up at night. One person is on duty. They decide, they write down every step with its time, and they do not work on anything else until it is closed.

## How bad is it

| | Means | First step within |
|---|---|---|
| **1** | Somebody else's data was seen or changed; Forenod allowed something nobody handed over; the signing key may be out | 15 minutes |
| **2** | Guesses are not sealed, people cannot sign in, money is taken wrongly | 1 hour |
| **3** | Letters late, one page broken, numbers look odd | the same day |

## Stop first, understand later

| Stop | How |
|---|---|
| All automatic answers, for everyone | Set `FORENOD_HOLD=1` and restart the server. Programs ask for new data within a minute of being used and then only watch. A computer that is offline stops by itself within a day. The site says so, and what people handed over is kept for when you take the setting away |
| One person's automatic answers | They press "Pause" on the site or run `forenod pause`. It works offline |
| A bad release of the program | `npm deprecate forenod@<version> "..."`, then release the one before under a new number |
| Connected apps | `update oauth_tokens set revoked_at = now() where revoked_at is null;` Everybody connects again |
| Web sessions | `delete from web_sessions;` |
| Computers | `update devices set revoked_at = now() where revoked_at is null;` People run `forenod login` again |

## The signing key got out

Somebody who has it could write grants. They would still need to stand between a computer and our server, and the program still refuses everything on the never list.

1. Stop all automatic answers, as above.
2. Make a new key and follow "A new signing key" in [RUNBOOK.md](RUNBOOK.md), without the two weeks.
3. Release a version of the program that trusts only the new key.
4. Leave the old public key in `OLD_PUBLIC_KEYS`, so old records can still be checked, and say on `/transparency` from which day it must no longer be trusted.

## Forenod allowed something it should not have

1. Ask the person to leave the computer as it is. Offer help with undoing it.
2. Look at the decision in their record, with their permission: kind, grant, situation.
3. Was the kind of action named wrongly? Add the command to `packages/taxonomy/test/adversarial.ts`, fix the naming, release.
4. Stop that kind of action for everybody until the fix is out.

## Somebody's data was seen

In the UK the Information Commissioner must hear within **72 hours** of us becoming aware, unless a risk to people is unlikely. People must hear without delay if the risk to them is high. Reporting: ico.org.uk, "Report a breach". For people in the EU or Türkiye, ask the lawyer which authority also has to hear.

Write down, even when nothing has to be reported: what happened and when, whose data and how many people, what it could do to them, what we did.

What we hold, so you can judge it quickly: email address, kinds of actions with their situation and the yes or no, game answers, lines people wrote in the game in their own words, what their agents asked them (title, situation and ways on, in the agent's words), the summary of how they decide, computer name, sign-in times. No code, no conversations, no card numbers.

## What to tell people

Within the first day, on `/status` and by email to whoever is affected. Plain and complete:

> On *day*, *what happened*. It affected *whom*. *What we know they could see or do.* We have *what we did*. You should *what they need to do, or "nothing"*. Next news by *time*. Write to *address* with any question.

Never "a small number of users" when the number is known, and never "no evidence that" when nobody has looked.

## Afterwards

Within a week, one page: what happened, why it was possible, how we noticed, what changes. Published if people were affected.

## Try it twice a year

Pause every grant on a copy of the database, change the signing key there, and restore a backup. Note how long each took.
