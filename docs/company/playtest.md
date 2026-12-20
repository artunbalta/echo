# Remote first-use playtest

This is a voluntary usability check for adults. Keep it separate from the preregistered research pilot. It does not establish identity, prediction validity or product retention.

## Run one session

1. Use [the live playtest](https://echovirtualworld.com/playtest) or serve a separate rehearsal over localhost. Use regular web assets on the same origin. The test has no dedicated database, API, login or operator secret. An already loaded page can play with its bundled code disconnected. A new visit still needs a web server and any uncached assets.
2. Invite an adult unfamiliar with the story. Tell them how you will handle their file, who can access it and when you will delete it. Give them a private way to decline or ask for deletion. Ask them to play unaided at their own pace. Leave the solution and the 90-second threshold out of your instructions.
3. The page requires adult confirmation and voluntary consent before it starts a new in-memory story. Past saves are ignored. Friend invitations explain their absence in the test. End playtest permits early feedback or immediate withdrawal. Finish playtest leads to optional feedback after the reveal.
4. The participant reviews a JSON report. An optional prediction summary and a separate export permission are off by default. If willing, they can copy or download the report and return it manually through the agreed channel. The page sends no reports. Clearing it does not retract files already shared.
5. Open [the review tool](field-review.html) locally and import the returned reports. Keep counts of invitations, declines and known withdrawals separately from submitted reports. A person who leaves without returning a file is missing from these data. Do not count nonrespondents as failed sessions.

## Participant invitation

> Would you try [a short story](https://echovirtualworld.com/playtest) on your phone or computer and tell me what felt clear or confusing? Allow about three minutes. This is optional, for adults aged 18 or older. You can leave at any point. Nothing is submitted automatically. You’ll see the exact report before deciding whether to send it back.

## What a file contains

- `schema` is `echo.playtest.1`. A random 24-character hex ID belongs to one run only. It helps reject duplicate files. It cannot detect a person playing twice.
- `seconds` starts at Start playtest before mounting the story and includes in-story loading. It stops on the first rendered reveal and rounds up to a whole second, minimum 1. Initial page load, consent, review and feedback are excluded. The timer uses the browser monotonic clock. Backgrounding, interrupted play and device suspension can affect the result. No reveal means `completed=false` and `seconds=null`.
- `assisted`, `comprehension` and `clarity` are optional self-reports. A null means skipped. Clarity ranges from 1 (very unclear) to 5 (very clear). The intended comprehension answer is `before`. Friction is a selection of closed categories. An empty list means skipped, `none` means explicitly no friction.
- `self`, `friend` and `meet` record reaching the self-prediction, invitation and reflection controls. These indicate interest. They cannot verify a completed invitation or an independently participating friend.
- Optional `score` is available on a completed model 2 story only. For three paired predictions, `gain` is the mean binary Brier loss of the baseline minus the personal model's mean loss, rounded to the nearest 0.05. Positive means the personal model had lower error. No raw choices or per-question losses are exported. With only a handful of possible paths the rounded number can still expose consistency across decisions. Do not treat the report as anonymous in a channel identifying its sender.

No field report contains a player identifier, name, contact details, free text, wall-clock date or invitation. A returned file is editable. HTTP hosting and the channel the participant uses to return it may still record connections or identify the sender.

