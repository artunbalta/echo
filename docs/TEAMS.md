# Forenod for a whole team

For whoever looks after a team's computers. The short version is on the site at `/connect/team`.

Nobody has rolled Forenod out this way yet. The file below follows the Claude Code documentation as it was on 19 December 2026. Try it on one computer first.

## What you need

- A team on Forenod, and a seat for each person (`/app/team`).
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
