# Running Forenod for other people

For whoever puts the site online and looks after it. Everything here is prepared; nothing has been done yet. No domain is bought, no account is opened, nothing is published.

The site, the API and the MCP server are one Node program (`apps/web`), and the parked village of ECHO is in it too. It needs a Postgres, a scheduler that calls one address every five minutes, and the keys below.

**This repository already feeds a live site.** echovirtualworld.com is built from its `main` branch. Whatever is pushed there replaces what people see, so set the keys below first. Without them the pages open, the game says that it is not open yet, and nobody can sign in.

## 1. Before anything else

- [ ] Buy the domain. The code assumes `forenod.com`, `api.forenod.com` for the program on people's computers, and `mcp.forenod.com` for other agents.
- [ ] Take the name `forenod` on npm and as a GitHub organisation. Both were free on 19 December 2026.
- [ ] ICO fee, and a lawyer for the two legal pages and [DPIA.md](DPIA.md). The pages say "draft" at the bottom, and nothing is sold for a desk on the live site, until `LEGAL_NAME` and `LEGAL_ADDRESS` are both set.
- [ ] Start the Stripe account early: its check of Managed Payments takes time.

## 2. Keys

Only the first five are needed to open the doors. Each of the others switches one thing on.

| Name | What it is | Without it |
|---|---|---|
| `APP_URL` | `https://forenod.com` | The site thinks it is on your own computer |
| `API_URL` | `https://api.forenod.com` | The program's address is the same as the site's |
| `DATABASE_URL` | Postgres in the UK or the EU. It may be the village's Supabase: Forenod keeps its tables in a schema of its own, `forenod` | Nothing that needs a record works |
| `SIGNING_KEY` | From `npm run key`. It signs grants and daily roots | The same |
| `CRON_SECRET` | Any long random text | No letters, no daily root, no clean-up |
| `RESEND_API_KEY`, `EMAIL_FROM` | Sign-in links and letters, sent as `Forenod <info@echovirtualworld.com>` unless `EMAIL_FROM` says otherwise: for now forenod.com has no mail of its own. The village has its own sender in `RESEND_FROM`, and uses the same key. The morning letters of the desk (C190) go with it too, laid down up to two weeks ahead and taken back when a day changes, so the key needs full access: with one that may only send, turning the letters on answers `postasiz`. The free plan carries 100 letters a day and 3,000 a month for everybody together: from about sixty people with letters on, the next plan is needed | Nobody can sign in by email, and no morning letter is offered |
| `FORENOD_SEND` | `1`: letters go out from your own computer too, which they otherwise never do | The letters wait at `/outbox` |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Selling | Nobody is charged; buying answers that it is not open |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | "Continue with GitHub" | The button is not shown |
| `TRANSPARENCY_REPO`, `TRANSPARENCY_TOKEN` | Publishes the daily root as a commit | Roots are still on `/transparency` |
| `POSTHOG_KEY`, `POSTHOG_HOST` | Product counts, no texts | Counts stay in the database |
| `ANTHROPIC_API_KEY`, `LLM_BASELINE=on` | The language-model guess beside ours in a pilot. Also needs the person's own setting | Off |
| `FORENOD_INVITE_ONLY` | `1`: a new account needs a code from you (section 8) | Anybody can make an account |
| `ADMIN_EMAILS` | Who may see `/app/health`, let people in, and gets the alarm letters | Nobody |
| `SUPPORT_EMAIL` | The address on the site | `info@echovirtualworld.com`, for now |
| `LEGAL_NAME`, `LEGAL_ADDRESS` | Who runs Forenod and where a letter reaches them, for the terms and the privacy page. Any address where documents can be served; never in this repository, which is public | The two pages say they are a draft, and a desk sells nothing on the live site |
| `MCP_URL` | `https://mcp.forenod.com/mcp`, the address in the plugin. Point that name at the same program | The site's address with `/mcp` |
| `FORENOD_HOLD` | `1` stops every automatic answer for everybody, in an emergency | Nothing is stopped |

Keep `SIGNING_KEY` in the host's secret store and one copy offline. Losing it means every connected computer must connect again. Letting it out means somebody could write grants; see [INCIDENTS.md](INCIDENTS.md).

## 3. Put it online

Any host that runs Node 22.18 or newer works.

```
npm ci
npm run build
HOST=0.0.0.0 npm start
```

Tables are made at the first start, in the schema `forenod`. The database user must be allowed to create a role, because each person's rows are read as `forenod_app`, which cannot see anybody else's.

On Supabase, take the address of the session pooler or of the transaction pooler (port 6543); both are handled. Do not add `forenod` to the schemas that Supabase's own API shows. This has run on a Postgres 16 on one computer, in both ways, and never on Supabase itself. If the connection fails over the certificate, download Supabase's and add `?sslrootcert=/path/to/it` to the address.

On Vercel, the project that serves ECHO today is already right: `vercel.json` at the top of this repository builds both halves. Pictures for shared links need the fonts in `apps/web/src/server/fonts`; if they come out blank, add that folder to `outputFileTracingIncludes`.

Vercel also keeps the clock. `vercel.json` calls `/v1/cron/tick` once a day and sends `CRON_SECRET` along by itself, so the name must be exactly that. Once a day is all the free plan allows, and a deployment that asks for more is refused. While somebody is on the site the clock also runs by itself. On a paid plan change the line to `"schedule": "*/5 * * * *"`, or let another scheduler make the call below. Vercel may deliver a call twice; that is fine, because every letter and every daily root is marked before it goes out. This has never been tried on Vercel.

Point `api.forenod.com` and `mcp.forenod.com` at the same program. Behind a proxy, pass on `x-forwarded-for`: limits per address depend on it.

On any other host, every five minutes:

```
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://forenod.com/v1/cron/tick
```

### The village

It is behind the one button of the front page, and it runs in the visitor's own browser: the network, the learning and the echo cost the server nothing but a file of 830 KB, sent once. What it needs to be open to strangers:

| Name | What it does | Without it |
|---|---|---|
| `ECHO_GATE=1` | The village opens in turns again: a stranger gets a look of thirty seconds and then the waitlist, and only a code in `ECHO_PASS` walks the whole village | Everybody walks the whole village (C137) |
| `ECHO_OPEN=1` | Everybody walks the whole village, whatever else is set | As above |
| `ECHO_PASS` | With `ECHO_GATE=1`: a list of codes, commas between, at least eight characters each. `forenod.com/in/<code>` lets its holder in. Taking a code out ends it for everybody who came by it | In turns, nobody gets in by a link; open, every link walks in |
| `ECHO_IDENTITY_SECRET` | Signs who walks. The same long random value here and in the room server | No rooms, and nothing is kept of anybody |
| `ANTHROPIC_API_KEY` | The villagers' words come from a model, about half a cent a line. Set a monthly limit on the key before you open the doors | They answer from what they know of their day |
| `NEXT_PUBLIC_REALTIME_URL` | Where the rooms are, `wss://...`. Read when the site is built | No rooms with friends. Everything else works |

**Rooms** need a server that never sleeps, since an echo may keep somebody's place for three quarters of an hour. `render.yaml` describes it under `echo-realtime`; set the secret above and `ECHO_WEB_URL` there. One instance only. This costs money every month and has not been set up.

**"Who's human?"** (`/human`, C140) needs a room server, its address in `NEXT_PUBLIC_REALTIME_URL`, and `ECHO_HUMAN_SECRET`: one long random value, the same here and in the room server. No database, no email, no model. With that key and without `ECHO_IDENTITY_SECRET` the game is open and the rest of the village stays as it is. Without a key and an address no page offers the game. What else there is to set:

| Name | Where | What it does | Without it |
|---|---|---|---|
| `ECHO_HUMAN_ROOMS` | Room server | Games it holds at a time. Two in three of them are for whoever has not paid, the rest wait for a pass. A game with four players costs about 1% of a processor, one with sixteen 2.5% | 12 |
| `ECHO_HUMAN_SALES=1` | Site | Passes are sold, with `STRIPE_SECRET_KEY` | The prices are there with "Write to us" beside them. The key alone sells nothing |
| `ECHO_HUMAN_PACE` | Room server, never in production | A share of every time in the game, so that a test takes seconds | 1 |

**Whether it is played**, and played again, is in the room server's log: `[human] ended players=4 again=1 pass=none` is a second game of four in the same room, free. Twelve games at once were held in 320 MB, so the smallest paid instance (512 MB) is enough to begin with.

`npm run human:pass -- evening 72` prints a link to a pass given for nothing: a first team, a school. It is signed with `ECHO_HUMAN_SECRET`, so give it the live site's to make one for the live site. A pass cannot be taken back, only run out; changing the key ends all of them and the games being played, and nothing else.

Before the sales are opened, once, in Stripe's test mode: buy an evening and a team with a test card, see that the page comes back with the pass and the till says the tax was worked out (the two tax codes are in `apps/api/src/human.ts`), end the team and see that its pass is over a day after its month.

**Its database** is the Supabase of ECHO, not Forenod's own tables. The migrations in `db/migrations` from 0033 on have not been run there.

**Try it as a stranger** before anybody else does: a private window on a phone, the mobile network, no account. Ten minutes of walking, then `O`.

## 4. Email

Verify the domain in Resend (SPF, DKIM, and DMARC at `p=none` to begin with). Then sign in on the live site with your own address. Every letter is also in the table `outbox` for 90 days, with the sign-in links taken out after use.

## 5. Stripe

Do all of it in a test account first.

```
STRIPE_SECRET_KEY=sk_test_... APP_URL=https://forenod.com npm run stripe:setup
```

It makes the products, the seven prices, the customer pages and the webhook, and prints the webhook secret. A team changes its size on our own page and not on Stripe's, because only ours knows how many people are in it. What a team paid for its trial comes off its first month as a coupon that is made at that moment, so there is nothing to set up for it. Running it again changes nothing that is already right. It refuses a live key unless you add `-- --live`.

Then buy Pro with the card `4242 4242 4242 4242`, let a renewal fail with `4000 0000 0000 0341`, and cancel. The site should say Pro, then seven days of grace, then Free. In live mode, Managed Payments must be switched on in the Stripe account: Stripe is then the seller and handles tax and refunds.

This code has only run against the practice till and Stripe's published shapes, never against a real Stripe account.

### Pro and Ultra for a desk (C154)

One key and nothing else: `STRIPE_SECRET_KEY` on the site. No webhook, no database, no setup script; the two products, their prices and the page for cards and bills make themselves the first time somebody buys.

1. In a Stripe sandbox, switch on Managed Payments and take its `sk_test_…` key. It works only where the site is not in production (`npm run dev`).
2. Buy Pro with `4242 4242 4242 4242`, go over to Ultra, end it, and delete the account; look at each in Stripe. Done on 29 December 2026 (C188).
3. In the live account, switch on Managed Payments. On Vercel, for Production, set `LEGAL_NAME`, `LEGAL_ADDRESS` and the `sk_live_…` key, and deploy again. The buttons are there at once.
4. Write to those who asked to be told (`forenod_asked` on the account).

To stop selling, take the key away. Whoever pays keeps their plan as long as no key is there to ask with, and Stripe goes on taking their money: end the subscriptions in Stripe first.

## 6. Sign in with GitHub

Make an OAuth app with the callback `https://forenod.com/v1/auth/github/callback`. It asks for the email address only.

## 7. Release the program

See [RELEASE.md](RELEASE.md).

## 8. Letting people in

Set `FORENOD_INVITE_ONLY=1` before anybody hears of the site. From then on:

- Whoever has an account gets in as before. Anybody can play the game.
- A new account needs a code. One code makes one account.
- Once somebody's turn has come, they can also sign in with the address they put on the list and type no code. The same goes for people a team has invited, and for everybody at the company of a team that is here already.
- Everybody else gets a letter that says "not yet". The page doesn't say so, because it would then tell strangers who has an account.

Open the next group:

```
DATABASE_URL=... APP_URL=https://forenod.com RESEND_API_KEY=... npm run invite -- 50
```

or press "Let 50 in" at `/app/health` (it asks for a sign-in from the last 15 minutes). Codes go out in the order of the list, 50 first, then 200, then 500. The command asks before it writes to anybody. A letter that could not be sent is tried twice more.

`npm run invite` alone shows how each group is doing: who came, who really started, who pays. `npm run invite -- --by-hand 3` makes codes to give to friends.

To open the doors for good, take `FORENOD_INVITE_ONLY` away and start again.

## 9. Every week

- `https://forenod.com/status` and `/app/health` (signed in as an administrator). Watch rollbacks for every 500 automatic answers: the target is under one. Above it, the administrators get a letter.
- "What broke" on the same page. It counts errors of the server, of pages and of people's browsers by day: where, what kind, and the first line of our code. It never holds an error's own words, because they can contain somebody's file name or address. The same is in the table `faults` for 90 days. On a built site the line belongs to a built file, as in `15hj.js:1:4821` (line, then column): look for that file under `apps/web/.next`. The host's own log can hold more, since Next.js prints the whole error of a page there; keep that log short.
- The table `outbox`, for letters that were not sent.
- Yesterday's root on `/transparency`.

## 10. Backups and getting them back

Take the host's point-in-time backups and keep them 35 days: deleted accounts must be gone from backups by then. Try a restore before the first customer, into a second database:

```
DATABASE_URL=postgres://.../restored PORT=4757 APP_URL=http://localhost:4757 FORENOD_NO_CLOCK=1 SIGNING_KEY=... npm start
```

Open a record there and press "Check it". It should hold together up to the moment of the backup.

## 11. A new signing key

1. `npm run key`.
2. Put the old public half in `OLD_PUBLIC_KEYS`, the new secret in `SIGNING_KEY`, and start again. Old records still verify.
3. Computers built with `FORENOD_RELEASE_KEYS` only trust the keys in that build. Release a version that knows the new key **before** step 2, and give people two weeks.

## 12. Errors, and why there is no Sentry

The specification names Sentry. We count errors in our own table instead, because it is one company less that sees anything about the people here, and nothing to add to the privacy page. What is missing for it: grouping across releases, and alarms. If the table stops being enough, `apps/web/src/instrumentation.ts` (pages), `apps/web/src/lib/tell.ts` (browsers) and `onError` in `apps/api/src/app.ts` (the API) are the three places where an error passes.
